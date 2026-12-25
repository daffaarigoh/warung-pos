<?php

namespace App\Http;

use App\Checkout;
use App\Inventory;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class Store
{
    private function branch(Request $r): int
    {
        $data = $r->validate(['branch_id' => 'required|integer|exists:branches,id']);

        return $r->user()->branch((int) $data['branch_id']);
    }

    public static function products(int $branch, bool $cashier = false)
    {
        $latest = DB::table('prices')->selectRaw('branch_product_id,max(id) as latest')->groupBy('branch_product_id');

        return DB::table('branch_products as bp')->where('bp.branch_id', $branch)
            ->join('products as p', 'p.id', 'bp.product_id')->join('categories as c', 'c.id', 'p.category_id')
            ->joinSub($latest, 'v', 'v.branch_product_id', 'bp.id')->join('prices as pr', 'pr.id', 'v.latest')
            ->select('p.id', 'p.name', 'p.barcode', 'c.name as category', 'p.category_id', 'bp.stock', 'bp.minimum', 'bp.active', 'pr.price', 'pr.id as price_id')
            ->when($cashier, fn ($q) => $q->where('bp.active', 1), fn ($q) => $q->addSelect('pr.cost'))->orderBy('p.id')->get();
    }

    public function catalog(Request $r)
    {
        $branch = $this->branch($r);
        $user = $r->user();
        $shifts = DB::table('shifts as s')->join('users as u', 'u.id', 's.user_id')->where('s.branch_id', $branch)
            ->when($user->cashier(), fn ($q) => $q->where('s.user_id', $user->id))
            ->select('s.*', 'u.name')->selectSub(DB::table('sales')->selectRaw('coalesce(sum(total),0)')->whereColumn('shift_id', 's.id')->where('method', 'cash'), 'cash')
            ->orderByDesc('s.id')->limit(30)->get();

        return ['products' => self::products($branch, $user->cashier()), 'categories' => DB::table('categories')->get(), 'shifts' => $shifts];
    }

    public function history(Request $r)
    {
        $branch = $this->branch($r);
        $user = $r->user();

        return DB::table('sales as a')->join('shifts as s', 's.id', 'a.shift_id')->join('users as u', 'u.id', 's.user_id')
            ->where('a.branch_id', $branch)->when($user->cashier(), fn ($q) => $q->where('u.id', $user->id))
            ->select('a.id', 'a.uuid', 'a.total', 'a.method', 'a.sold_at', 'a.needs_review', 'u.name')
            ->orderByDesc('a.needs_review')->orderByDesc('a.sold_at')->orderByDesc('a.id')->limit(100)->get();
    }

    public function checkout(Request $r, Checkout $checkout)
    {
        abort_unless($r->user()->cashier(), 403);
        $d = $r->validate(['uuid' => 'required|uuid', 'shift_id' => 'required|integer', 'sold_at' => 'required|date', 'method' => 'required|in:cash,qris', 'paid' => 'required|integer|min:1|max:9999999999999', 'items' => 'required|array|list|min:1|max:100', 'items.*' => 'array:product_id,qty,price_id', 'items.*.product_id' => 'required|integer|distinct', 'items.*.qty' => 'required|integer|min:1|max:999', 'items.*.price_id' => 'required|integer']);
        $d['paid'] = (int) $d['paid'];
        $sale = $checkout->sell($r->user(), $d);

        return ['id' => $sale->id, 'review' => (bool) $sale->needs_review, 'change' => $sale->paid - $sale->total];
    }

    public function shift(Request $r, string $action)
    {
        $user = $r->user();
        abort_unless($user->cashier(), 403);
        $amount = $r->validate(['amount' => 'required|integer|between:0,9999999999999'])['amount'];

        return DB::transaction(function () use ($action, $user, $amount) {
            User::whereKey($user->id)->lockForUpdate()->first();
            $shift = DB::table('shifts')->where('user_id', $user->id)->whereNull('closed_at')->lockForUpdate()->first();
            if ($action === 'open') {
                abort_if($shift, 409, 'Shift masih terbuka.');

                return ['id' => DB::table('shifts')->insertGetId(['branch_id' => $user->branch_id, 'user_id' => $user->id, 'opening' => $amount, 'opened_at' => now()])];
            }
            abort_unless($shift, 409, 'Belum ada shift.');
            $difference = $amount - $shift->opening - DB::table('sales')->where(['shift_id' => $shift->id, 'method' => 'cash'])->sum('total');
            DB::table('shifts')->where('id', $shift->id)->update(['closing' => $amount, 'closed_at' => now(), 'difference' => $difference]);

            return ['difference' => $difference];
        });
    }

    public function movements(Request $r)
    {
        abort_if($r->user()->cashier(), 403);
        $branch = $this->branch($r);
        $r->validate(['product_id' => 'sometimes|integer']);

        return DB::table('stock_movements as m')->join('branch_products as b', 'b.id', 'm.branch_product_id')->join('products as p', 'p.id', 'b.product_id')->join('users as u', 'u.id', 'm.user_id')
            ->where('b.branch_id', $branch)->when($r->product_id, fn ($q) => $q->where('p.id', $r->product_id))
            ->select('m.*', 'p.name', 'u.name as actor')->orderByDesc('m.id')->limit(150)->get();
    }

    public function move(Request $r, Inventory $inventory)
    {
        abort_if($r->user()->cashier(), 403);
        $branch = $this->branch($r);
        $data = $r->validate(['type' => 'required|in:purchase,transfer,return,adjustment', 'product_id' => 'required|integer', 'qty' => ['required', 'integer', 'not_in:0', 'max:999999', $r->type === 'adjustment' ? 'min:-999999' : 'min:1'], 'destination' => 'required_if:type,transfer|nullable|integer|exists:branches,id|different:branch_id', 'note' => 'required|string|max:180']);
        $inventory->change($r->user()->id, ['branch_id' => $branch] + $data);

        return ['ok' => true];
    }

    public function product(Request $r)
    {
        abort_if($r->user()->cashier(), 403);
        $branch = $this->branch($r);
        $data = $r->validate(['name' => 'required|string|max:80', 'barcode' => 'required|alpha_dash:ascii|max:40', 'category_id' => 'required|integer|exists:categories,id', 'price' => 'required|integer|between:1,99999999', 'cost' => 'required|integer|between:0,99999999', 'minimum' => 'required|integer|between:0,999999', 'active' => 'required|boolean']);

        return DB::transaction(function () use ($data, $branch) {
            $p = DB::table('products')->where('barcode', $data['barcode'])->first();
            abort_if($p && ($p->name !== $data['name'] || $p->category_id != (int) $data['category_id']), 422, 'Barcode sudah terdaftar untuk produk lain.');
            $id = $p?->id ?? DB::table('products')->insertGetId(array_intersect_key($data, array_flip(['category_id', 'barcode', 'name'])));
            $keys = ['product_id' => $id, 'branch_id' => $branch];
            DB::table('branch_products')->updateOrInsert($keys, ['minimum' => $data['minimum'], 'active' => $data['active']]);
            DB::table('prices')->insert(['branch_product_id' => DB::table('branch_products')->where($keys)->value('id'), 'price' => $data['price'], 'cost' => $data['cost']]);

            return ['id' => $id];
        });
    }

    public function review(Request $r, int $id)
    {
        abort_if($r->user()->cashier(), 403);
        $sale = DB::table('sales')->find($id);
        abort_unless($sale, 404);
        $r->user()->branch($sale->branch_id);
        DB::table('sales')->where('id', $id)->update(['needs_review' => false]);

        return ['ok' => true];
    }

    public function users(Request $r)
    {
        abort_unless($r->user()->owner(), 403);

        return User::all();
    }

    public function saveUser(Request $r)
    {
        abort_unless($r->user()->owner(), 403);
        $d = $r->validate(['id' => 'nullable|integer|exists:users,id', 'name' => 'required|string|max:80', 'branch_id' => 'required|integer|exists:branches,id', 'role' => 'required|in:cashier,manager', 'password' => 'nullable|string|min:10|max:70|required_without:id', 'active' => 'required|boolean', 'email' => ['required', 'email', 'max:160', Rule::unique('users')->ignore($r->integer('id'))]]);
        $user = isset($d['id']) ? User::findOrFail($d['id']) : new User;
        abort_if($user->owner(), 403);
        if ($user->exists && DB::table('shifts')->where('user_id', $user->id)->whereNull('closed_at')->exists()) {
            abort(409, 'Tutup shift pengguna lebih dulu.');
        }
        unset($d['id']);
        if (! empty($d['password'])) {
            $d['password'] = Hash::make($d['password']);
        } else {
            unset($d['password']);
        }
        $user->forceFill($d)->save();

        return $user;
    }

    public function saveCategory(Request $r)
    {
        abort_if($r->user()->cashier(), 403);
        $d = $r->validate(['name' => 'required|string|max:40']);
        DB::table('categories')->insertOrIgnore($d);

        // An existing name gives its own id, so saving again after a failed product form still works.
        return ['id' => DB::table('categories')->where($d)->value('id')];
    }

    public function saveBranch(Request $r)
    {
        abort_unless($r->user()->owner(), 403);
        $d = $r->validate(['name' => 'required|string|max:70|unique:branches,name']);

        return ['id' => DB::table('branches')->insertGetId($d)];
    }
}
