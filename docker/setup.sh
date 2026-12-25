#!/bin/sh
set -eu
mkdir -p bootstrap/cache storage/app/private storage/framework/cache/data storage/framework/sessions storage/framework/views storage/logs
if [ ! -s .env ]; then
    php -r 'file_put_contents(".env",str_replace(["APP_KEY=", "DB_PASSWORD="],["APP_KEY=base64:".base64_encode(random_bytes(32)), "DB_PASSWORD=".bin2hex(random_bytes(18))],file_get_contents(".env.example")));'
fi
composer install --prefer-dist --no-interaction --no-progress
php artisan package:discover
