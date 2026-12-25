<?php

namespace App\Http;

class ActiveUser
{
    public function handle($request, \Closure $next)
    {
        abort_unless($request->user()->active, 403, 'Akun tidak aktif.');

        return $next($request);
    }
}
