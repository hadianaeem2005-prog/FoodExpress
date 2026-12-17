<?php

declare(strict_types=1);

/**
 * Copy this file to config/secrets.php and replace placeholders with real values.
 * Keep config/secrets.php out of Git (.gitignore excludes it).
 */
return [
    // Database settings
    'db_host' => '127.0.0.1',
    'db_port' => '3306',
    'db_name' => 'food_express_db',
    'db_user' => 'root',
    'db_pass' => '',

    // Gmail SMTP settings for PHPMailer (InfinityFree requires port 587 + STARTTLS)
    'smtp_host' => 'smtp.gmail.com',
    'smtp_port' => 587,
    'smtp_username' => 'YOUR_GMAIL_ADDRESS@gmail.com',
    'smtp_app_password' => 'YOUR_16_CHAR_GMAIL_APP_PASSWORD',
    'smtp_from_name' => 'FoodExpress',

    // Google OAuth 2.0 Client ID (from Google Cloud Console)
    'google_client_id' => 'YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com',

    // Allowed frontend origins for CORS + session cookies
    'allowed_origins' => [
        'https://foodexpressapp.rf.gd',
        'http://foodexpressapp.rf.gd',
        'http://localhost:5173',
        'http://127.0.0.1:5173',
    ],
];
