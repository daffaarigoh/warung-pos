<?php

namespace App\Http;

use App\Models\User;
use App\Qris;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;

/** The first opening of the store, and the settings its owner can change later. */
class Setup
{
    public const CATEGORIES = ['Minuman', 'Camilan', 'Sembako', 'Instan', 'Bumbu', 'Rumah tangga'];

    public static function done(): bool
    {
        return DB::table('store')->exists();
    }

    public function page()
    {
        return self::done() ? redirect('/login') : Inertia::render('Setup');
    }

    /** Works once: the store row has a fixed id, so a second request at the same moment fails. */
    public function create(Request $r)
    {
        abort_if(self::done(), 409, 'Toko ini sudah dibuka. Silakan masuk.');
        $d = $r->validate(['store' => 'required|string|max:70', 'branch' => 'required|string|max:70', 'name' => 'required|string|max:80', 'email' => 'required|email|max:160', 'password' => 'required|string|min:10|max:70']);
        try {
            $user = DB::transaction(function () use ($d) {
                DB::table('store')->insert(['id' => 1, 'name' => $d['store']]);
                DB::table('branches')->insert(['name' => $d['branch']]);
                DB::table('categories')->insert(array_map(fn ($name) => ['name' => $name], self::CATEGORIES));

                return User::forceCreate(['name' => $d['name'], 'email' => $d['email'], 'role' => 'owner', 'password' => Hash::make($d['password']), 'active' => true]);
            });
        } catch (UniqueConstraintViolationException) {
            abort(409, 'Toko ini sudah dibuka. Silakan masuk.');
        }
        Auth::login($user);
        $r->session()->regenerate();

        return ['ok' => true];
    }

    public function save(Request $r)
    {
        abort_unless($r->user()->owner(), 403);
        $d = $r->validate(['name' => 'required|string|max:70', 'qris' => 'nullable|string|max:512']);
        abort_if(! empty($d['qris']) && ! Qris::valid($d['qris']), 422, 'Kode ini bukan QRIS yang benar.');
        DB::table('store')->where('id', 1)->update(['name' => $d['name'], 'qris' => $d['qris'] ?? null]);

        return ['ok' => true];
    }

    /** Sessions on other devices end, because they remember the old password hash. */
    public function password(Request $r)
    {
        $d = $r->validate(['current' => 'required|string|max:128', 'password' => 'required|string|min:10|max:70|different:current']);
        abort_unless(Hash::check($d['current'], $r->user()->password), 422, 'Kata sandi sekarang salah.');
        $r->user()->forceFill(['password' => Hash::make($d['password'])])->save();

        return ['ok' => true];
    }
}
