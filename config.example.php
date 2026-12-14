<?php
/**
 * Optional PHP configuration file (alternative to .env / environment variables).
 * Copy this file to `config.php` (gitignored) and customize for your household.
 *
 * Environment variables always take precedence over values in config.php.
 */

return [
    'ARILAR_DEMO_MODE' => false,

    // Generate with: php -r "echo bin2hex(random_bytes(32)) . PHP_EOL;"
    'ARILAR_AUTH_SECRET' => '',

    'ARILAR_APP_DOMAIN' => 'caliskan-arilar.local',

    // Optional: Web Push (VAPID)
    'ARILAR_VAPID_PUBLIC_KEY' => '',
    'ARILAR_VAPID_PRIVATE_KEY_FILE' => '',
    'ARILAR_VAPID_SUBJECT' => 'mailto:admin@example.com',

    // Optional: TMDB movie search proxy
    'ARILAR_TMDB_API_KEY' => '',

    // Optional: Define household accounts directly (PIN => user profile)
    /*
    'users' => [
        'CHANGE_ME_PIN_1' => [
            'id' => 'member1',
            'name' => 'Deniz',
            'avatar' => '👨🏻‍💻',
            'role' => 'admin',
            'badge' => 'text-blue-400 bg-blue-500/10 border-blue-500/30',
        ],
        'CHANGE_ME_PIN_2' => [
            'id' => 'member2',
            'name' => 'Ece',
            'avatar' => '👩🏻‍💼',
            'role' => 'member',
            'badge' => 'text-rose-400 bg-rose-500/10 border-rose-500/30',
        ],
    ],
    */
];
