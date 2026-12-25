<?php

use App\Checkout;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../vendor/autoload.php';
$app = require __DIR__.'/../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();
if (DB::connection()->getDatabaseName() !== 'warung_test') {
    exit(2);
}
$data = json_decode($argv[1], true, flags: JSON_THROW_ON_ERROR);
$user = User::findOrFail($data['shift_id']);
echo "ready\n";
flush();
app(Checkout::class)->sell($user, $data);
