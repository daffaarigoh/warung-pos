<?php

use App\Checkout;
use App\Inventory;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Symfony\Component\HttpKernel\Exception\HttpException;
use Symfony\Component\Process\Process;

beforeEach(function () {
    foreach ([1, 2] as $id) {
        DB::table('branches')->insert(['name' => "Cabang $id"]);
        DB::table('users')->insert(['name' => "Kasir $id", 'role' => 'cashier', 'branch_id' => 1, 'password' => 'unusable', 'email' => "test$id@warung.test"]);
        DB::table('shifts')->insert(['user_id' => $id, 'branch_id' => 1, 'opened_at' => now(), 'opening' => 10000]);
    }
    DB::table('categories')->insert(['name' => 'Minuman']);
    DB::table('products')->insert(['category_id' => 1, 'name' => 'Teh', 'barcode' => '110']);
    foreach ([1, 2] as $id) {
        DB::table('branch_products')->insert(['branch_id' => $id, 'product_id' => 1]);
        DB::table('prices')->insert(['branch_product_id' => $id, 'price' => 3000, 'cost' => 1800]);
    }
    $this->user = User::findOrFail(1);
    Inventory::record(DB::table('branch_products')->find(1), 5, 'purchase', 1, Str::uuid());
    $this->data = ['uuid' => (string) Str::uuid(), 'shift_id' => 1, 'sold_at' => now()->toISOString(), 'method' => 'cash', 'paid' => 10000, 'items' => [['product_id' => 1, 'qty' => 3, 'price_id' => 1]]];
});

it('accepts three deliveries of a single device receipt only once', function () {
    for ($i = 0; $i < 3; $i++) {
        app(Checkout::class)->sell($this->user, $this->data);
    }
    expect(DB::table('sales')->count())->toBe(1)->and(DB::table('sale_items')->count())->toBe(1)->and(DB::table('branch_products')->find(1)->stock)->toBe(2);
});

it('serializes two separate cashier processes at the same inventory lock', function () {
    $workers = [];
    DB::beginTransaction();
    try {
        DB::table('branch_products')->where('id', 1)->lockForUpdate()->first();
        foreach ([1, 2] as $id) {
            $receipt = array_replace($this->data, ['uuid' => (string) Str::uuid(), 'shift_id' => $id]);
            $worker = new Process([PHP_BINARY, base_path('tests/cashier.php'), json_encode($receipt)], base_path(), ['DB_DATABASE' => 'warung_test', 'APP_ENV' => 'testing']);
            $worker->start();
            $workers[] = $worker;
        }
        foreach ($workers as $worker) {
            $worker->waitUntil(fn ($type, $output) => str_contains($output, 'ready'));
            expect($worker->isRunning())->toBeTrue($worker->getErrorOutput());
        }
    } finally {
        DB::commit();
    }
    foreach ($workers as $worker) {
        $worker->wait();
        expect($worker->getExitCode())->toBe(0, $worker->getErrorOutput().$worker->getOutput());
    }
    expect(DB::table('sales')->count())->toBe(2)->and(DB::table('sales')->where('needs_review', 1)->count())->toBe(1)->and(DB::table('branch_products')->find(1)->stock)->toBe(-1);
});

it('reconciles the movement ledger across two branches', function () {
    foreach ([['purchase', 20], ['transfer', 8], ['return', 1], ['adjustment', -2]] as [$type,$qty]) {
        app(Inventory::class)->change(1, ['branch_id' => 1, 'product_id' => 1, 'type' => $type, 'qty' => $qty, 'destination' => 2]);
    }
    app(Checkout::class)->sell($this->user, $this->data);
    foreach (DB::table('branch_products')->get() as $row) {
        expect((int) DB::table('stock_movements')->where('branch_product_id', $row->id)->sum('qty'))->toBe($row->stock);
    }
});

it('keeps the original unit price and cost when a device reconnects', function () {
    DB::table('prices')->insert(['branch_product_id' => 1, 'price' => 4000, 'cost' => 2200]);
    $sale = app(Checkout::class)->sell($this->user, $this->data);
    expect($sale->profit)->toBe(3600)->and($sale->total)->toBe(9000);
});

it('rolls back underpayment', function () {
    try {
        app(Checkout::class)->sell($this->user, array_replace($this->data, ['paid' => 1]));
    } catch (HttpException $e) {
        expect($e->getStatusCode())->toBe(422);
    }
    expect(DB::table('sales')->count())->toBe(0)->and(DB::table('branch_products')->find(1)->stock)->toBe(5);
});
