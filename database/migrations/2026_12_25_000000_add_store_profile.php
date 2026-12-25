<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Exactly one row, with id 1. Adding it is what finishes the first setup.
        Schema::create('store', function (Blueprint $t) {
            $t->unsignedTinyInteger('id')->primary();
            $t->string('name');
            $t->string('qris', 512)->nullable();
        });
        if (DB::table('users')->exists()) {
            DB::table('store')->insert(['id' => 1, 'name' => 'Warung']);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('store');
    }
};
