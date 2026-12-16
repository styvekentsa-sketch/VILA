<?php

return [
    // One-hour slots offered for physical visits.
    'visit_slots' => ['09:00 - 10:00', '10:00 - 11:00', '11:00 - 12:00', '14:00 - 15:00', '15:00 - 16:00', '16:00 - 17:00'],

    'max_nights' => 90,

    // An unpaid request keeps its dates reserved for this long.
    'hold_minutes' => 30,

    // Keep the total below "post_max_size" in php/uploads.ini.
    'media' => ['video_mb' => 60, 'photo_mb' => 8, 'max_photos' => 6],

    'payments' => [
        // V2: add a real driver (Campay, NotchPay...) in AppServiceProvider.
        'driver' => env('PAYMENT_DRIVER', 'simulated'),

        // Local 9-digit numbers accepted for each operator.
        'providers' => [
            'mtn_momo' => ['label' => 'MTN Mobile Money', 'prefix' => 'MTN', 'pattern' => '/^6(7\d|5[0-4]|8[0-4])\d{6}$/'],
            'orange_money' => ['label' => 'Orange Money', 'prefix' => 'ORA', 'pattern' => '/^6(9\d|5[5-9]|8[5-9]|40)\d{6}$/'],
        ],
    ],
];
