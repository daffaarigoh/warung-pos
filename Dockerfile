# FrankenPHP serves many requests at once, unlike the development server in "php artisan serve".
FROM dunglas/frankenphp:1-php8.5
RUN apt-get update && apt-get install -y --no-install-recommends unzip git && rm -rf /var/lib/apt/lists/* \
 && install-php-extensions pdo_mysql pcntl bcmath
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
ENV COMPOSER_ALLOW_SUPERUSER=1
WORKDIR /app
