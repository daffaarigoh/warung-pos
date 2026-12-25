<?php

return [
    'middleware' => ['web', 'auth', 'can:monitor-queue'],
    'environments' => ['*' => ['exports' => [
        'connection' => 'redis', 'queue' => ['default'], 'balance' => 'simple', 'maxProcesses' => 1, 'tries' => 3, 'timeout' => 60,
    ]]],
];
