<?php

namespace App;

use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class Checkout
{
    public function sell(User $user, array $data): object
    {
        abort_unless($user->cashier(), 403);
        $branch = $user->branch_id;
        $hash = hash('sha256', json_encode([$user->id, $data], JSON_THROW_ON_ERROR));

        return DB::transaction(function () use ($user, $data, $branch, $hash) {
            $shift = DB::table('shifts')->where(['id' => $data['shift_id'], 'branch_id' => $branch, 'user_id' => $user->id])->lockForUpdate()->first();
            abort_unless($shift, 403, 'Shift tidak sesuai.');
            $existing = DB::table('sales')->where('uuid', $data['uuid'])->first();
            if ($existing) {
                abort_unless(hash_equals($existing->fingerprint, $hash), 409, 'ID transaksi telah dipakai.');

                return $existing;
            }
            abort_if($shift->closed_at, 409, 'Shift sudah ditutup.');
            $time = Carbon::parse($data['sold_at'])->setTimezone(config('app.timezone'));
            abort_if($time->lt(Carbon::parse($shift->opened_at)->subMinutes(5)) || $time->gt(now()->addMinutes(5)), 422, 'Periksa jam perangkat.');
            $rows = Inventory::lock($branch, array_column($data['items'], 'product_id'));
            $prices = DB::table('prices')->whereIn('id', array_column($data['items'], 'price_id'))->get()->keyBy('id');
            $lines = [];
            $total = $profit = 0;
            $review = false;
            foreach ($data['items'] as $item) {
                $id = $item['product_id'];
                $qty = $item['qty'];
                $row = $rows["$branch:$id"];
                $price = $prices->get($item['price_id']);
                abort_unless($price && $price->branch_product_id === $row->id, 422, 'Harga tidak sesuai katalog cabang.');
                $total += $qty * $price->price;
                $profit += $qty * ($price->price - $price->cost);
                $review = $review || $row->stock < $qty || ! $row->active;
                $lines[] = ['product_id' => $id, 'qty' => $qty, 'price' => $price->price, 'cost' => $price->cost];
            }
            abort_if($data['paid'] < $total || ($data['method'] === 'qris' && $data['paid'] !== $total), 422, 'Periksa nominal pembayaran.');
            $id = DB::table('sales')->insertGetId(['uuid' => $data['uuid'], 'shift_id' => $shift->id, 'branch_id' => $branch, 'fingerprint' => $hash, 'total' => $total, 'profit' => $profit, 'paid' => $data['paid'], 'method' => $data['method'], 'sold_at' => $time, 'needs_review' => $review]);
            foreach ($lines as $line) {
                DB::table('sale_items')->insert($line + ['sale_id' => $id]);
                Inventory::record($rows[$branch.':'.$line['product_id']], -$line['qty'], 'sale', $user->id, $data['uuid'], $id);
            }

            return DB::table('sales')->find($id);
        }, 5);
    }
}
