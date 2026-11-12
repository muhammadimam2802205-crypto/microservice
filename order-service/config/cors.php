<?php

/*
|--------------------------------------------------------------------------
| Cross-Origin Resource Sharing (CORS)
|--------------------------------------------------------------------------
|
| Frontend Vite memanggil order-service langsung dari browser tanpa API
| Gateway. Rute order tidak memakai prefix /api, sehingga path-nya
| didaftarkan secara eksplisit di sini.
|
| Origin yang diizinkan dapat dioverride lewat CORS_ALLOWED_ORIGINS
| (dipisahkan koma).
|
*/

$allowedOrigins = array_values(array_filter(array_map(
    'trim',
    explode(',', (string) env(
        'CORS_ALLOWED_ORIGINS',
        'http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173'
    ))
)));

return [
    'paths' => ['orders', 'orders/*'],

    'allowed_methods' => ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],

    'allowed_origins' => $allowedOrigins,

    // Port Vite bisa bergeser (5173 → 5174) bila port sebelumnya dipakai.
    // Untuk pengembangan lokal, izinkan semua port di localhost/127.0.0.1.
    'allowed_origins_patterns' => [
        '#^https?://(localhost|127\.0\.0\.1)(:\d+)?$#',
    ],

    'allowed_headers' => [
        'Accept',
        'Content-Type',
        'Origin',
        'X-Requested-With',
    ],

    'exposed_headers' => [],

    'max_age' => 3600,

    'supports_credentials' => false,
];
