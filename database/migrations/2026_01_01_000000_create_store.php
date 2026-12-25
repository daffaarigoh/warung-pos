<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('branches', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
        });
        Schema::create('users', function (Blueprint $t) {
            $t->id();
            $t->foreignId('branch_id')->nullable()->constrained();
            $t->string('role');
            $t->string('name');
            $t->string('email')->unique();
            $t->string('password');
            $t->boolean('active')->default(true);
            $t->rememberToken();
            $t->timestamps();
        });
        Schema::create('categories', function (Blueprint $t) {
            $t->id();
            $t->string('name')->unique();
        });
        Schema::create('products', function (Blueprint $t) {
            $t->id();
            $t->foreignId('category_id')->constrained();
            $t->string('name');
            $t->string('barcode')->unique();
        });
        Schema::create('branch_products', function (Blueprint $t) {
            $t->id();
            $t->foreignId('branch_id')->constrained();
            $t->foreignId('product_id')->constrained();
            $t->unique(['branch_id', 'product_id']);
            $t->integer('minimum')->default(10);
            $t->bigInteger('stock')->default(0);
            $t->boolean('active')->default(true);
        });
        Schema::create('prices', function (Blueprint $t) {
            $t->id();
            $t->foreignId('branch_product_id')->constrained();
            $t->unsignedBigInteger('price');
            $t->unsignedBigInteger('cost');
            $t->timestamp('created_at')->useCurrent();
        });
        Schema::create('shifts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->foreignId('branch_id')->constrained();
            $t->dateTime('opened_at');
            $t->dateTime('closed_at')->nullable();
            $t->bigInteger('opening');
            $t->bigInteger('closing')->nullable();
            $t->bigInteger('difference')->nullable();
        });
        Schema::create('sales', function (Blueprint $t) {
            $t->id();
            $t->uuid('uuid')->unique();
            $t->string('fingerprint', 64);
            $t->foreignId('shift_id')->constrained();
            $t->foreignId('branch_id')->constrained();
            $t->dateTime('sold_at')->index();
            $t->string('method');
            $t->bigInteger('paid');
            $t->bigInteger('total');
            $t->bigInteger('profit');
            $t->boolean('needs_review')->default(false);
            $t->timestamp('created_at')->useCurrent();
        });
        Schema::create('sale_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('sale_id')->constrained();
            $t->foreignId('product_id')->constrained();
            $t->unsignedInteger('qty');
            $t->bigInteger('price');
            $t->bigInteger('cost');
        });
        Schema::create('stock_movements', function (Blueprint $t) {
            $t->id();
            $t->foreignId('branch_product_id')->constrained();
            $t->foreignId('user_id')->constrained();
            $t->foreignId('sale_id')->nullable()->constrained();
            $t->uuid('reference')->index();
            $t->string('type');
            $t->integer('qty');
            $t->string('note')->nullable();
            $t->timestamp('created_at')->useCurrent();
        });
        Schema::create('exports', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->string('status')->default('pending');
            $t->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        foreach (['exports', 'stock_movements', 'sale_items', 'sales', 'shifts', 'prices', 'branch_products', 'products', 'categories', 'users', 'branches'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
