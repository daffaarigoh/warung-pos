<?php
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Validation\ValidationException;

return Application::configure(basePath:dirname(__DIR__))
  ->withRouting(web:__DIR__.'/../routes/web.php',health:'/up')
  ->withMiddleware(function(Middleware $middleware){
    $middleware->web(append:[App\Http\InertiaRequests::class]);
  })
  ->withExceptions(function(Exceptions $exceptions){
    $exceptions->render(function(ValidationException $e,Illuminate\Http\Request $request){
      if ($request->expectsJson()) return response()->json(['message'=>collect($e->errors())->flatten()->first()],422);
    });
  })->create();
