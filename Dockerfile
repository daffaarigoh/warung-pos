FROM php:8.5-cli
RUN apt-get update && apt-get install -y --no-install-recommends unzip git \
 && docker-php-ext-install -j4 pdo_mysql pcntl bcmath
COPY --from=composer:2 /usr/bin/composer /usr/bin/composer
ENV COMPOSER_ALLOW_SUPERUSER=1
WORKDIR /app
