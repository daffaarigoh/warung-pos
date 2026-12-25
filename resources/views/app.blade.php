<!doctype html>
<html lang="id">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="csrf-token" content="{{ csrf_token() }}">
<meta name="theme-color" content="#d9291c">
<title>Warung POS</title>
<link rel="icon" href="/mark.svg">
<link rel="manifest" href="/manifest.webmanifest">
@viteReactRefresh
@vite('resources/js/app.tsx')
@inertiaHead
</head>
<body>@inertia</body>
</html>
