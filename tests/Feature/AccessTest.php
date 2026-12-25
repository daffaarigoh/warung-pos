<?php

use App\Models\User;
use Illuminate\Support\Facades\DB;

it('blocks cashiers from reports exports management and other branches', function () {
    DB::table('branches')->insert([['name' => 'A'], ['name' => 'B']]);
    $user = User::forceCreate(['name' => 'Kasir', 'email' => 'a@example.test', 'role' => 'cashier', 'branch_id' => 1, 'password' => 'unused', 'active' => true]);
    $this->actingAs($user);
    foreach (['reports', 'sales?branch_id=2', 'catalog?branch_id=2', 'stocks?branch_id=2', 'users', 'stock-movements?branch_id=1', 'exports/1'] as $endpoint) {
        $this->getJson('/api/'.$endpoint)->assertForbidden();
    }
    foreach (['exports', 'products', 'stock-movements', 'users', 'branches', 'categories', 'store'] as $endpoint) {
        $this->postJson('/api/'.$endpoint)->assertForbidden();
    }
    $this->getJson('/api/catalog?branch_id=1')->assertOk();
});
