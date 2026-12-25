<?php

namespace Tests;

use Illuminate\Support\Facades\DB;

abstract class TestCase extends \Illuminate\Foundation\Testing\TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        if (DB::connection()->getDatabaseName() !== 'warung_test') {
            throw new \LogicException('Use warung_test');
        }
        $this->artisan('migrate:fresh', ['--force' => true]);
    }
}
