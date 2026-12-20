<?php
// COPY outside the domain's public document root. Never put real secrets in public/.
return [
    'base_url' => 'https://jazzbook.example.com', // no trailing slash; /jazzbook allowed
    'db_dsn' => 'mysql:host=localhost;dbname=CPANEL_jazzbook;charset=utf8mb4',
    'db_user' => 'CPANEL_jazzbook_app',
    'db_password' => 'REPLACE_ME',
    'google_client_id' => 'REPLACE_ME.apps.googleusercontent.com',
    'google_client_secret' => 'REPLACE_ME',
    // Optional when several admins exist: only this owner can manage users and publish notebook styles.
    // With one configured admin, that identity is the master automatically.
    'master_admin_email' => null,
    'master_admin_subject' => null,
    'admin_emails' => ['you@gmail.com'], // verified Google email, never client input
    'admin_subjects' => [], // optional stable Google sub IDs; prefer after first login
    'stripe_secret_key' => '',
    'stripe_webhook_secret' => '',
    'stripe_checkout_enabled' => false,
    'stripe_test_user_ids' => [], // Optional additional Jazzbook member IDs (integers). Master admin can test by default.
    // Paddle Billing (merchant of record). Fill ONLY in the private server
    // config / environment, never in git or chat. Sandbox first: client
    // token test_..., API key pdl_sdbx_..., webhook secret from the
    // notification destination, price IDs pri_... from the catalogue.
    // Checkout stays closed until every value is present AND enabled=true.
    'paddle_environment' => 'sandbox', // 'sandbox' | 'live'
    'paddle_checkout_enabled' => false,
    'paddle_client_token' => '',
    'paddle_api_key' => '',
    'paddle_webhook_secret' => '',
    'paddle_price_pro_monthly' => '',
    'paddle_price_pro_yearly' => '',
    'paddle_price_unlimited_monthly' => '',
    'paddle_price_unlimited_yearly' => '',
    'paddle_price_lifetime_core' => '', // One-time USD 149 (PADDLE_PRICE_LIFETIME_CORE)
    'paddle_test_user_ids' => [], // Sandbox checkout: master admin + these member IDs.
    'session_seconds' => 604800,
    'allow_local_http' => false, // true ONLY for localhost development
];
