<?php

namespace App;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class Inventory
{
    public static function lock(int $branch, array $products, ?int $destination = null)
    {
        $rows = DB::table('branch_products')->whereIn('branch_id', array_filter([$branch, $destination]))->whereIn('product_id', $products)->orderBy('id')->lockForUpdate()->get();
        abort_unless($rows->count() === count($products) * ($destination ? 2 : 1), 422, 'Produk tidak terdaftar di cabang.');

        return $rows->keyBy(fn ($p) => "$p->branch_id:$p->product_id");
    }

    public static function record(object $row, int $qty, string $type, int $actor, string $reference, ?int $sale = null, ?string $note = null): void
    {
        DB::table('stock_movements')->insert(['branch_product_id' => $row->id, 'type' => $type, 'qty' => $qty, 'user_id' => $actor, 'reference' => $reference, 'sale_id' => $sale, 'note' => $note]);
        DB::table('branch_products')->where('id', $row->id)->increment('stock', $qty);
    }

    public function change(int $actor, array $data): void
    {
        DB::transaction(function () use ($data, $actor) {
            $b = $data['branch_id'];
            $p = $data['product_id'];
            $type = $data['type'];
            $dest = $type === 'transfer' ? $data['destination'] : null;
            $rows = self::lock($b, [$p], $dest);
            $from = $rows["$b:$p"];
            $qty = $data['qty'];
            $ref = Str::uuid()->toString();
            if ($dest) {
                abort_if($from->stock < $qty, 422, 'Stok transfer tidak cukup.');
                self::record($rows["$dest:$p"], $qty, $type, $actor, $ref, null, $data['note'] ?? null);
                $qty = -$qty;
            }
            self::record($from, $qty, $type, $actor, $ref, null, $data['note'] ?? null);
        }, 5);
    }
}
