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
    'session_seconds' => 604800,
    'allow_local_http' => false, // true ONLY for localhost development
];
