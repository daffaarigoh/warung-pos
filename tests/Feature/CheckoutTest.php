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

it('returns the original HTTP receipt after closing and rejects changed payloads', function () {
    $this->actingAs($this->user);
    $first = $this->postJson('/api/sales/sync', $this->data)->assertOk()->assertJsonPath('change', 1000);
    $this->postJson('/api/shifts/close', ['amount' => 19000])->assertOk()->assertJsonPath('difference', 0);
    $this->postJson('/api/sales/sync', $this->data)->assertExactJson($first->json());
    $this->postJson('/api/sales/sync', array_replace($this->data, ['paid' => 11000]))->assertConflict();
    $this->postJson('/api/sales/sync', array_replace($this->data, ['uuid' => (string) Str::uuid()]))->assertConflict();
    expect(DB::table('sales')->count())->toBe(1);
});

it('requires an authorized price and a shift belonging to the cashier', function () {
    $this->actingAs($this->user);
    $this->postJson('/api/sales', array_replace($this->data, ['shift_id' => 2]))->assertForbidden();
    $this->data['items'][0]['price_id'] = 2;
    $this->postJson('/api/sales', $this->data)->assertUnprocessable();
    $this->getJson('/api/catalog?branch_id=1')->assertJsonMissingPath('products.0.cost');
    expect(DB::table('sales')->count())->toBe(0);
});

it('enforces branch scope and records both sides of a transfer or neither', function () {
    $user = User::forceCreate(['name' => 'Kepala', 'email' => 'manager@example.test', 'role' => 'manager', 'branch_id' => 1, 'password' => 'unused', 'active' => true]);
    $this->actingAs($user);
    $data = ['type' => 'transfer', 'branch_id' => 1, 'destination' => 2, 'product_id' => 1, 'qty' => 4, 'note' => 'TR1'];
    $this->postJson('/api/stock-movements', $data)->assertOk();
    $this->postJson('/api/stock-movements', $data)->assertUnprocessable();
    $this->postJson('/api/stock-movements', array_replace($data, ['branch_id' => 2, 'destination' => 1]))->assertForbidden();
    $moves = DB::table('stock_movements')->where('type', 'transfer')->get();
    expect($moves)->toHaveCount(2)->and($moves->sum('qty'))->toBe(0)
        ->and($moves->pluck('reference')->unique())->toHaveCount(1)
        ->and(DB::table('branch_products')->orderBy('id')->pluck('stock')->all())->toBe([1, 4]);
});
