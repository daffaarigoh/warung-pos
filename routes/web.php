<?php

use App\Http\ActiveUser;
use App\Http\Reports;
use App\Http\Store;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Gate::define('monitor-queue', fn (User $user) => $user->active && $user->owner());

Route::get('/login', function () {
    return Auth::check() ? redirect('/') : Inertia::render('Login', ['demo' => app()->environment('local') ? env('DEMO_PASSWORD') : null]);
})->name('login');
Route::post('/login', function (Request $r) {
    $credentials = $r->validate(['email' => 'required|email|max:160', 'password' => 'required|string|max:128']);
    abort_unless(Auth::attempt($credentials + ['active' => 1]), 422, 'Email atau kata sandi tidak cocok.');
    $r->session()->regenerate();

    return ['ok' => true];
})->middleware('throttle:8,1');
Route::middleware('auth')->group(function () {
    Route::post('/logout', function (Request $r) {
        Auth::logout();
        $r->session()->invalidate();
        $r->session()->regenerateToken();

        return ['ok' => true];
    });
    Route::middleware(ActiveUser::class)->group(function () {
        Route::get('/', function (Request $r) {
            $u = $r->user();

            return Inertia::render('Store', ['user' => $u->only('id', 'name', 'role', 'branch_id'), 'branches' => DB::table('branches')->when($u->cashier(), fn ($q) => $q->where('id', $u->branch_id))->get()]);
        });
        Route::prefix('api')->group(function () {
            Route::get('catalog', [Store::class, 'catalog']);
            Route::get('stocks', [Store::class, 'catalog']);
            Route::get('sales', [Store::class, 'history']);
            Route::get('stock-movements', [Store::class, 'movements']);
            Route::post('sales', [Store::class, 'checkout']);
            Route::post('sales/sync', [Store::class, 'checkout']);
            Route::post('shifts/{action}', [Store::class, 'shift'])->whereIn('action', ['open', 'close']);
            Route::post('products', [Store::class, 'product']);
            Route::post('stock-movements', [Store::class, 'move']);
            Route::get('reports', [Reports::class, 'show']);
            Route::post('exports', [Reports::class, 'export']);
            Route::get('exports/{id}', [Reports::class, 'download'])->whereNumber('id');
            Route::get('users', [Store::class, 'users']);
            Route::post('users', [Store::class, 'saveUser']);
            Route::post('branches', [Store::class, 'saveBranch']);
            Route::post('sales/{id}/review', [Store::class, 'review'])->whereNumber('id');
        });
    });
});
