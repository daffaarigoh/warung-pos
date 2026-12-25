<?php

use App\Models\User;
use App\Qris;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

const OPENING = ['store' => 'Warung Tes', 'branch' => 'Pusat', 'name' => 'Nara', 'email' => 'nara@example.com', 'password' => 'sandi-untuk-tes'];

it('opens an empty store exactly once', function () {
    $this->get('/login')->assertRedirect('/mulai');
    $this->get('/mulai')->assertOk();
    $this->postJson('/mulai', ['password' => 'pendek'] + OPENING)->assertUnprocessable();
    $this->postJson('/mulai', OPENING)->assertOk();
    $this->assertAuthenticated();
    expect(DB::table('categories')->count())->toBe(6)->and(User::sole()->owner())->toBeTrue();

    $this->postJson('/mulai', ['email' => 'lain@example.com'] + OPENING)->assertConflict();
    $this->get('/mulai')->assertRedirect('/login');
    expect(User::count())->toBe(1);
});

it('lets the database refuse a second opening', function () {
    DB::table('store')->insert(['id' => 1, 'name' => 'Pertama']);
    DB::table('store')->insert(['id' => 1, 'name' => 'Kedua']);
})->throws(UniqueConstraintViolationException::class);

it('changes a password and ends other sessions', function () {
    $this->postJson('/mulai', OPENING)->assertOk();
    $this->get('/')->assertOk();
    $this->postJson('/api/password', ['current' => 'salah-sekali', 'password' => 'sandi-yang-baru'])->assertUnprocessable();
    $this->postJson('/api/password', ['current' => OPENING['password'], 'password' => 'sandi-yang-baru'])->assertOk();
    $this->getJson('/api/users')->assertOk();

    // What a stolen or forgotten session on another device runs into.
    User::sole()->forceFill(['password' => Hash::make('diganti-di-tempat-lain')])->save();
    auth()->forgetGuards();
    $this->getJson('/api/users')->assertUnauthorized();
});

it('accepts only a real QRIS code', function () {
    $this->postJson('/mulai', OPENING)->assertOk();
    $text = '00020101021126610014COM.EXAMPLE.WWW01189360000000000000000215ID00000000000000303UMI51440014ID.CO.QRIS.WWW0215ID00000000000000303UMI5204541153033605802ID5910WARUNG TES6007BANDUNG61054011162070703A016304';
    $text .= Qris::checksum($text);
    expect(Qris::checksum('123456789'))->toBe('29B1');
    $this->postJson('/api/store', ['name' => 'Warung Tes', 'qris' => substr($text, 0, -4).'0000'])->assertUnprocessable();
    $this->postJson('/api/store', ['name' => 'Warung Tes', 'qris' => $text])->assertOk();
    expect(DB::table('store')->value('qris'))->toBe($text);
});
