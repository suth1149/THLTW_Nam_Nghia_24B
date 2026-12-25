<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'momo' => [
        'partner_code' => env('MOMO_PARTNER_CODE'),
        'access_key' => env('MOMO_ACCESS_KEY'),
        'secret_key' => env('MOMO_SECRET_KEY'),
        'endpoint' => env('MOMO_ENDPOINT', 'https://test-payment.momo.vn/v2/gateway/api/create'),
        'query_endpoint' => env('MOMO_QUERY_ENDPOINT', 'https://test-payment.momo.vn/v2/gateway/api/query'),
        'redirect_url' => env('MOMO_REDIRECT_URL'),
        'ipn_url' => env('MOMO_IPN_URL'),
        'request_type' => env('MOMO_REQUEST_TYPE', 'captureWallet'),
        'auto_capture' => filter_var(env('MOMO_AUTO_CAPTURE', true), FILTER_VALIDATE_BOOL),
        'payment_window_minutes' => (int) env('MOMO_PAYMENT_WINDOW_MINUTES', 15),
        'stock_hold_minutes' => (int) env('MOMO_STOCK_HOLD_MINUTES', 30),
        'reconciliation_base_delay_seconds' => (int) env('MOMO_RECONCILIATION_BASE_DELAY_SECONDS', 60),
        'reconciliation_max_delay_seconds' => (int) env('MOMO_RECONCILIATION_MAX_DELAY_SECONDS', 900),
        'reconciliation_max_attempts' => (int) env('MOMO_RECONCILIATION_MAX_ATTEMPTS', 12),
        'reconciliation_max_age_hours' => (int) env('MOMO_RECONCILIATION_MAX_AGE_HOURS', 24),
    ],

];
