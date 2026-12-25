<?php

namespace Database\Seeders;

use App\Http\Setup;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** For development and tests only: fills an empty store with fictional sales. Does nothing without SAMPLE_PASSWORD. */
class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $password = (string) env('SAMPLE_PASSWORD');
        if ($password === '' || Setup::done()) {
            return;
        }
        if (strlen($password) < 10) {
            throw new \InvalidArgumentException('SAMPLE_PASSWORD needs at least 10 characters.');
        }
        DB::transaction(function () use ($password) {
            DB::table('store')->insert(['id' => 1, 'name' => 'Warung Bu Nara']);
            DB::table('branches')->insert([['name' => 'Melati Raya'], ['name' => 'Kemuning']]);
            $password = Hash::make($password);
            foreach ([['Nara Pramesti', 'owner', 'pemilik', null], ['Bagas Tirta', 'manager', 'kepala', 1], ['Dini Maharani', 'manager', 'kepala2', 2], ['Ayu Lestari', 'cashier', 'kasir', 1], ['Raka Bayu', 'cashier', 'kasir2', 2]] as [$name,$role,$email,$branch]) {
                DB::table('users')->insert(['name' => $name, 'role' => $role, 'email' => "$email@example.com", 'branch_id' => $branch, 'password' => $password]);
            }
            $catalog = [
                'Minuman' => ['Teh Melati 350 ml' => 4000, 'Air Mineral 600 ml' => 3500, 'Susu Cokelat 250 ml' => 7000, 'Kopi Susu 220 ml' => 6000, 'Sari Jeruk 300 ml' => 5500, 'Teh Lemon 350 ml' => 5000, 'Susu Stroberi 250 ml' => 7500, 'Air Kelapa 330 ml' => 8500, 'Kopi Hitam 200 ml' => 4500, 'Susu Kedelai 250 ml' => 5000],
                'Camilan' => ['Keripik Singkong' => 7500, 'Biskuit Kelapa' => 8500, 'Wafer Cokelat' => 5500, 'Kacang Panggang' => 8000, 'Keripik Pisang' => 9000, 'Roti Pandan' => 6000, 'Biskuit Susu' => 7500, 'Kue Kacang' => 11500, 'Permen Mint' => 2500, 'Kerupuk Udang' => 5000],
                'Sembako' => ['Beras Wangi 5 kg' => 79000, 'Gula Pasir 1 kg' => 18500, 'Minyak Goreng 1 L' => 19500, 'Tepung Terigu 1 kg' => 13500, 'Telur Ayam 1 kg' => 29000, 'Garam Laut 250 g' => 4500, 'Beras Merah 1 kg' => 25000, 'Tepung Beras 500 g' => 9500, 'Gula Aren 250 g' => 12500, 'Ketan Putih 1 kg' => 22000],
                'Instan' => ['Mi Goreng Original' => 3500, 'Mi Soto Ayam' => 3500, 'Mi Kari Pedas' => 4000, 'Bubur Ayam' => 6500, 'Sup Jagung' => 10500, 'Mi Goreng Rendang' => 4200, 'Bihun Goreng' => 5500, 'Mi Kuah Bakso' => 4000, 'Sereal Cokelat' => 9500, 'Oat Instan 200 g' => 16500],
                'Bumbu' => ['Kecap Manis 200 ml' => 11500, 'Saus Sambal 250 ml' => 12500, 'Lada Bubuk 50 g' => 7500, 'Kaldu Jamur 100 g' => 15000, 'Santan 65 ml' => 4000, 'Bumbu Rendang' => 6500, 'Saus Tomat 200 ml' => 10500, 'Ketumbar Bubuk' => 4000, 'Kunyit Bubuk' => 4500, 'Bumbu Nasi Goreng' => 3000],
                'Rumah tangga' => ['Sabun Mandi' => 5500, 'Sampo 100 ml' => 16000, 'Pasta Gigi 120 g' => 13500, 'Sabun Cuci Piring' => 11500, 'Detergen 500 g' => 15500, 'Tisu Wajah' => 12000, 'Sikat Gigi' => 9500, 'Pewangi Pakaian' => 14500, 'Pembersih Lantai' => 13500, 'Sabun Tangan' => 10500]];
            $price = [];
            $cost = [];
            $sold = [];
            $bp = [];
            foreach ($catalog as $category => $products) {
                $cat = DB::table('categories')->insertGetId(['name' => $category]);
                foreach ($products as $name => $value) {
                    $id = DB::table('products')->insertGetId(['category_id' => $cat, 'name' => $name, 'barcode' => '899100'.str_pad(count($price) + 1, 6, '0', STR_PAD_LEFT)]);
                    $price[$id] = $value;
                    $cost[$id] = intdiv($value * mt_rand(66, 84), 10000) * 100;
                    foreach ([1, 2] as $b) {
                        $key = DB::table('branch_products')->insertGetId(['branch_id' => $b, 'product_id' => $id]);
                        $bp[$b][$id] = $key;
                        DB::table('prices')->insert(['branch_product_id' => $key, 'price' => $value, 'cost' => $cost[$id]]);
                        $sold[$key] = 0;
                    }
                }
            }
            $lines = $receipts = $moves = $shifts = [];
            $sale = 0;
            $shift = 0;
            for ($i = 59; $i >= 0; $i--) {
                foreach ([1, 2] as $b) {
                    $shift++;
                    $day = today()->subDays($i);
                    $actor = 3 + $b;
                    $cash = 0;
                    $count = mt_rand(10, 24) + ($b === 1 ? 6 : 0);
                    for ($j = 0; $j < $count; $j++) {
                        $sale++;
                        $uuid = (string) Str::uuid();
                        $when = $day->copy()->addSeconds(mt_rand(0, $i ? 72000 : max(1, now()->secondsSinceMidnight() - 1)));
                        $total = $profit = 0;
                        $method = mt_rand(0, 3) ? 'cash' : 'qris';
                        $ids = array_unique([mt_rand(1, 60), mt_rand(1, 60), mt_rand(1, 8)]);
                        foreach ($ids as $id) {
                            $qty = mt_rand(1, 3);
                            $key = $bp[$b][$id];
                            $sold[$key] += $qty;
                            $total += $price[$id] * $qty;
                            $profit += ($price[$id] - $cost[$id]) * $qty;
                            $lines[] = ['sale_id' => $sale, 'product_id' => $id, 'qty' => $qty, 'price' => $price[$id], 'cost' => $cost[$id]];
                            $moves[] = ['branch_product_id' => $key, 'sale_id' => $sale, 'user_id' => $actor, 'type' => 'sale', 'reference' => $uuid, 'qty' => -$qty, 'created_at' => $when];
                        }
                        if ($method === 'cash') {
                            $cash += $total;
                        }
                        $receipts[] = ['id' => $sale, 'uuid' => $uuid, 'fingerprint' => hash('sha256', $uuid), 'shift_id' => $shift, 'branch_id' => $b, 'sold_at' => $when, 'created_at' => $when, 'method' => $method, 'paid' => $total, 'total' => $total, 'profit' => $profit];
                    }
                    $shifts[] = ['id' => $shift, 'branch_id' => $b, 'user_id' => $actor, 'opened_at' => $day, 'closed_at' => $i ? $day->copy()->addHours(21) : now(), 'opening' => 100000, 'closing' => 100000 + $cash, 'difference' => 0];
                }
            }
            foreach ($sold as $key => $qty) {
                $remain = $key % 17 === 0 ? mt_rand(2, 8) : mt_rand(26, 115);
                DB::table('branch_products')->where('id', $key)->update(['stock' => $remain]);
                DB::table('stock_movements')->insert(['branch_product_id' => $key, 'user_id' => 1, 'type' => 'purchase', 'qty' => $remain + $qty, 'reference' => Str::uuid(), 'created_at' => today()->subDays(60), 'note' => 'Persediaan awal']);
            }
            foreach (['shifts' => $shifts, 'sales' => $receipts, 'sale_items' => $lines, 'stock_movements' => $moves] as $table => $rows) {
                foreach (array_chunk($rows, 300) as $chunk) {
                    DB::table($table)->insert($chunk);
                }
            }
        });
    }
}
