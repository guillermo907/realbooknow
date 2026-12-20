<?php
declare(strict_types=1);

// Paddle Billing (merchant of record) integration, sandbox-first.
// No credentials or price IDs are hard-coded: checkout stays disabled until
// Guillermo creates the Paddle catalogue and puts the values in the private
// server config / environment (see docs/paddle-launch.md). A browser
// redirect never grants access; only a signature-verified webhook does.

function paddle_env_value(string $name): string {
    $value = getenv($name);
    return is_string($value) ? trim($value) : '';
}

function paddle_config(): array {
    $config = config() ?? [];
    $pick = static function (string $key, string $env) use ($config): string {
        $fromEnv = paddle_env_value($env);
        if ($fromEnv !== '') return $fromEnv;
        // Accept both lowercase paddle_* and uppercase PADDLE_* keys in the
        // private config, whichever branch produced it.
        $value = $config[$key] ?? $config[$env] ?? '';
        return is_string($value) ? trim($value) : '';
    };
    $environment = strtolower($pick('paddle_environment', 'PADDLE_ENVIRONMENT') ?: 'sandbox');
    if (!in_array($environment, ['sandbox', 'live'], true)) $environment = 'sandbox';
    $enabledValue = $config['paddle_checkout_enabled'] ?? $config['PADDLE_CHECKOUT_ENABLED'] ?? false;
    $enabled = in_array(strtolower(paddle_env_value('PADDLE_CHECKOUT_ENABLED')), ['1', 'true'], true)
        || $enabledValue === true || $enabledValue === 1
        || (is_string($enabledValue) && in_array(strtolower(trim($enabledValue)), ['1', 'true'], true));
    return [
        'environment' => $environment,
        'checkout_enabled' => $enabled,
        'client_token' => $pick('paddle_client_token', 'PADDLE_CLIENT_TOKEN'),
        'api_key' => $pick('paddle_api_key', 'PADDLE_API_KEY'),
        'webhook_secret' => $pick('paddle_webhook_secret', 'PADDLE_WEBHOOK_SECRET'),
        'prices' => [
            'pro' => [
                'month' => $pick('paddle_price_pro_monthly', 'PADDLE_PRICE_PRO_MONTHLY'),
                'year' => $pick('paddle_price_pro_yearly', 'PADDLE_PRICE_PRO_YEARLY'),
            ],
            // Internal tier ID for Unlimited is `premium` (existing plan system).
            'premium' => [
                'month' => $pick('paddle_price_unlimited_monthly', 'PADDLE_PRICE_UNLIMITED_MONTHLY'),
                'year' => $pick('paddle_price_unlimited_yearly', 'PADDLE_PRICE_UNLIMITED_YEARLY'),
            ],
            'lifetime_core' => ['once' => $pick('paddle_price_lifetime_core', 'PADDLE_PRICE_LIFETIME_CORE')],
        ],
        'test_user_ids' => is_array($config['paddle_test_user_ids'] ?? $config['PADDLE_TEST_USER_IDS'] ?? null) ? ($config['paddle_test_user_ids'] ?? $config['PADDLE_TEST_USER_IDS']) : [],
    ];
}

function paddle_config_complete(array $settings): bool {
    $sandbox = $settings['environment'] === 'sandbox';
    if (!preg_match($sandbox ? '/^test_[A-Za-z0-9_-]+$/D' : '/^live_[A-Za-z0-9_-]+$/D', $settings['client_token'])) return false;
    if (!preg_match($sandbox ? '/^pdl_sdbx_[A-Za-z0-9_-]+$/D' : '/^pdl_live_[A-Za-z0-9_-]+$/D', $settings['api_key'])) return false;
    if (!preg_match('/^(pdl_)?ntfset_[A-Za-z0-9_-]+$/D', $settings['webhook_secret'])) return false;
    foreach ($settings['prices'] as $tier => $intervals) {
        foreach ($intervals as $priceId) {
            // Existing subscription checkout remains available until the
            // optional one-time price is configured.
            if ($tier === 'lifetime_core' && $priceId === '') continue;
            if (!preg_match('/^pri_[a-z0-9]{26}$/D', $priceId)) return false;
        }
    }
    return true;
}

function paddle_lifetime_ready(PDO $db): bool {
    try {
        return (int)$db->query("SELECT value FROM jazzbook_meta WHERE name='schema'")->fetchColumn() >= 7;
    } catch (Throwable) {
        return false;
    }
}

function paddle_lifetime_price(array $settings): ?string {
    $price = $settings['prices']['lifetime_core']['once'] ?? '';
    return is_string($price) && preg_match('/^pri_[a-z0-9]{26}$/D', $price) ? $price : null;
}

function paddle_schema_ready(PDO $db): bool {
    try {
        return (int)$db->query("SELECT value FROM jazzbook_meta WHERE name='schema'")->fetchColumn() >= 6;
    } catch (Throwable) {
        return false;
    }
}

// Sandbox checkout is a private test: only the master admin (and explicitly
// configured member IDs) may open it, mirroring the legacy Stripe test gate.
function paddle_test_access(array $user, array $settings): bool {
    if (($user['status'] ?? null) !== 'active' || isset($user['previewAs'])) return false;
    if (($user['masterAdmin'] ?? false) === true) return true;
    $ids = $settings['test_user_ids'] ?? [];
    return is_int($user['id'] ?? null) && $user['id'] > 0 && in_array($user['id'], $ids, true);
}

function paddle_checkout_open(?array $user, array $settings): bool {
    if (!$settings['checkout_enabled'] || !paddle_config_complete($settings)) return false;
    if ($settings['environment'] === 'live') return true;
    return $user !== null && paddle_test_access($user, $settings);
}

// Safe for the browser: client-side token + price IDs only, never the API
// key or webhook secret.
function paddle_public_config(?array $user, array $settings, bool $lifetimeReady = false): array {
    $open = paddle_checkout_open($user, $settings);
    $prices = $settings['prices'];
    if (!$lifetimeReady || !paddle_lifetime_price($settings) || ($user && !paddle_lifetime_checkout_allowed($user))) unset($prices['lifetime_core']);
    return [
        'provider' => 'paddle',
        'enabled' => $open,
        'environment' => $settings['environment'],
        'clientToken' => $open ? $settings['client_token'] : null,
        'prices' => $open ? $prices : null,
    ];
}

function paddle_lifetime_checkout_allowed(array $user): bool {
    return ($user['status'] ?? null) === 'active' && !isset($user['previewAs'])
        && !($user['admin'] ?? false) && !($user['masterAdmin'] ?? false)
        && !in_array($user['plan'] ?? null, ['premium','unlimited','lifetime_core'], true)
        && empty($user['lifetime']);
}

function paddle_tier_for_price(string $priceId, array $settings): ?string {
    foreach ($settings['prices'] as $tier => $intervals) {
        if (in_array($priceId, $intervals, true)) return $tier;
    }
    return null;
}

function paddle_webhook_signature(string $raw, string $header, string $secret, int $now, int $tolerance = 300): bool {
    $time = null;
    $signatures = [];
    foreach (explode(';', $header) as $part) {
        [$key, $value] = array_pad(explode('=', trim($part), 2), 2, '');
        if ($key === 'ts' && ctype_digit($value)) $time = $value;
        if ($key === 'h1' && $value !== '') $signatures[] = $value;
    }
    if ($time === null || $signatures === [] || abs($now - (int)$time) > $tolerance) return false;
    $expected = hash_hmac('sha256', $time.':'.$raw, $secret);
    foreach ($signatures as $signature) if (hash_equals($expected, $signature)) return true;
    return false;
}

function paddle_timestamp(mixed $value): ?int {
    if (!is_string($value) || $value === '') return null;
    $time = strtotime($value);
    return $time === false ? null : $time;
}

function paddle_custom_user_id(array $data): ?int {
    $custom = $data['custom_data'] ?? null;
    if (!is_array($custom)) return null;
    $id = $custom['jazzcoda_user_id'] ?? $custom['userId'] ?? null;
    if (is_int($id) && $id > 0) return $id;
    if (is_string($id) && ctype_digit($id) && (int)$id > 0) return (int)$id;
    return null;
}

// Normalize a Paddle subscription (or a completed transaction that carries
// one) into the row shape the existing plan system already understands:
// tier pro|premium, status, period_end, cancel_at_end.
function paddle_subscription_snapshot(array $data, array $settings): ?array {
    $items = $data['items'] ?? [];
    $priceId = null;
    if (is_array($items)) {
        foreach ($items as $item) {
            $candidate = $item['price']['id'] ?? $item['price_id'] ?? null;
            if (is_string($candidate) && in_array(paddle_tier_for_price($candidate, $settings), ['pro','premium'], true)) {
                $priceId = $candidate;
                break;
            }
        }
    }
    if ($priceId === null) return null;
    $status = is_string($data['status'] ?? null) ? $data['status'] : 'active';
    $periodEnd = paddle_timestamp($data['current_billing_period']['ends_at'] ?? $data['billing_period']['ends_at'] ?? null);
    if ($status === 'canceled') {
        $periodEnd = paddle_timestamp($data['canceled_at'] ?? null) ?? $periodEnd;
    }
    $scheduled = $data['scheduled_change'] ?? null;
    return [
        'paddle_customer' => is_string($data['customer_id'] ?? null) ? $data['customer_id'] : null,
        'paddle_subscription' => is_string($data['subscription_id'] ?? $data['id'] ?? null)
            ? ($data['subscription_id'] ?? $data['id']) : null,
        'tier' => paddle_tier_for_price($priceId, $settings),
        'status' => $status,
        'period_end' => $periodEnd,
        'cancel_at_end' => is_array($scheduled) && ($scheduled['action'] ?? null) === 'cancel' ? 1 : 0,
    ];
}

function paddle_lifetime_record(PDO $db, int $userId, string $environment): ?array {
    if (!paddle_lifetime_ready($db)) return null;
    $q = $db->prepare('SELECT * FROM jazzbook_paddle_lifetime WHERE user_id=? AND environment=?');
    $q->execute([$userId, $environment]);
    return $q->fetch(PDO::FETCH_ASSOC) ?: null;
}

function account_lifetime_record(PDO $db, array $user): ?array {
    $settings = paddle_config();
    if ($settings['environment'] === 'sandbox' && !paddle_test_access($user, $settings)) return null;
    return paddle_lifetime_record($db, (int)$user['id'], $settings['environment']);
}

function lifetime_public_entitlement(?array $row): ?array {
    return $row ? ['plan'=>'lifetime_core','purchasedAt'=>(int)$row['purchased_at'],
        'featuresSnapshot'=>(int)$row['features_snapshot']] : null;
}

function paddle_billing_record(PDO $db, int $userId, string $environment): ?array {
    if (!paddle_schema_ready($db)) return null;
    $q = $db->prepare('SELECT * FROM jazzbook_paddle_billing WHERE user_id=? AND environment=?');
    $q->execute([$userId, $environment]);
    return $q->fetch(PDO::FETCH_ASSOC) ?: null;
}

// The billing row that may grant access for this user right now. Sandbox rows
// only count for authorized testers, so a test subscription can never leak
// into live access (and vice versa: rows are keyed by environment).
function account_paddle_record(PDO $db, array $user): ?array {
    $settings = paddle_config();
    if ($settings['environment'] === 'sandbox' && !paddle_test_access($user, $settings)) return null;
    return paddle_billing_record($db, (int)$user['id'], $settings['environment']);
}

// Paddle is the provider of record once configured; the legacy Stripe row
// only counts when there is no Paddle subscription for the account.
function effective_billing_record(PDO $db, array $user): ?array {
    $paddle = account_paddle_record($db, $user);
    $billing = $paddle ?? (function_exists('account_billing_record') ? account_billing_record($db, $user) : null);
    $lifetime = account_lifetime_record($db, $user);
    return $lifetime ? array_replace($billing ?? [], ['lifetime'=>$lifetime]) : $billing;
}

function paddle_grant_lifetime(PDO $db, array $data, array $settings, int $purchasedAt): string {
    if (!paddle_lifetime_ready($db)) throw new RuntimeException('Import 007_lifetime_core.sql before accepting lifetime purchases.');
    $transaction = $data['id'] ?? null;
    $userId = paddle_custom_user_id($data);
    if (!is_string($transaction) || $transaction === '' || !$userId) return 'unmatched';
    $exists = $db->prepare('SELECT COUNT(*) FROM jazzbook_users WHERE id=?');
    $exists->execute([$userId]);
    if (!(int)$exists->fetchColumn()) return 'unmatched';
    $sql = $db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite' ? 'INSERT OR IGNORE' : 'INSERT IGNORE';
    $q = $db->prepare($sql.' INTO jazzbook_paddle_lifetime(user_id,environment,paddle_transaction,paddle_customer,plan,purchased_at,features_snapshot) VALUES (?,?,?,?,?,?,?)');
    $q->execute([$userId,$settings['environment'],$transaction,$data['customer_id']??null,'lifetime_core',$purchasedAt,$purchasedAt]);
    return $q->rowCount() ? 'applied' : 'duplicate';
}

function paddle_upsert_billing(PDO $db, int $userId, string $environment, array $snapshot, int $occurredAt): void {
    $existing = paddle_billing_record($db, $userId, $environment);
    if ($existing && (int)($existing['last_event_at'] ?? 0) > $occurredAt) return; // out-of-order delivery
    $values = [
        $snapshot['paddle_customer'] ?? ($existing['paddle_customer'] ?? null),
        $snapshot['paddle_subscription'] ?? ($existing['paddle_subscription'] ?? null),
        $snapshot['tier'],
        $snapshot['status'],
        $snapshot['period_end'],
        $snapshot['cancel_at_end'],
        $occurredAt,
    ];
    if ($existing) {
        $db->prepare('UPDATE jazzbook_paddle_billing SET paddle_customer=?,paddle_subscription=?,tier=?,status=?,period_end=?,cancel_at_end=?,last_event_at=? WHERE user_id=? AND environment=?')
            ->execute([...$values, $userId, $environment]);
    } else {
        $db->prepare('INSERT INTO jazzbook_paddle_billing(paddle_customer,paddle_subscription,tier,status,period_end,cancel_at_end,last_event_at,user_id,environment) VALUES (?,?,?,?,?,?,?,?,?)')
            ->execute([...$values, $userId, $environment]);
    }
}

// Apply one verified webhook event. Returns a short outcome for logging/tests.
// $fetchSubscription lets transaction.completed reconcile against the API;
// tests inject a mock so no network or real keys are needed.
function paddle_apply_event(PDO $db, array $event, array $settings, ?callable $fetchSubscription = null): string {
    $type = $event['event_type'] ?? null;
    $handled = ['subscription.created', 'subscription.updated', 'subscription.canceled', 'transaction.completed'];
    if (!is_string($type) || !in_array($type, $handled, true)) return 'ignored';
    $data = $event['data'] ?? null;
    if (!is_array($data)) return 'ignored';

    $eventId = $event['event_id'] ?? null;
    if (is_string($eventId) && $eventId !== '') {
        $seen = $db->prepare('SELECT COUNT(*) FROM jazzbook_paddle_events WHERE event_id=?');
        $seen->execute([$eventId]);
        if ((int)$seen->fetchColumn() > 0) return 'duplicate';
    }

    $occurredAt = paddle_timestamp($event['occurred_at'] ?? null) ?? time();
    if ($type === 'transaction.completed' && empty($data['subscription_id'])) {
        $price = paddle_lifetime_price($settings);
        foreach ($data['items'] ?? [] as $item) {
            if ($price !== null && ($item['price']['id'] ?? $item['price_id'] ?? null) === $price) {
                if (($data['status'] ?? 'completed') !== 'completed') return 'ignored';
                return paddle_grant_lifetime($db,$data,$settings,$occurredAt);
            }
        }
        return 'ignored';
    }

    if ($type === 'transaction.completed' && is_string($data['subscription_id'] ?? null) && $fetchSubscription !== null) {
        $subscription = $fetchSubscription($data['subscription_id']);
        if (is_array($subscription)) {
            // Keep the checkout custom data if the subscription lacks it.
            $subscription['custom_data'] ??= $data['custom_data'] ?? null;
            $data = $subscription;
        }
    }
    if ($type === 'subscription.canceled' && !isset($data['status'])) $data['status'] = 'canceled';
    if ($type === 'transaction.completed' && !isset($data['status'])) $data['status'] = 'active';

    $snapshot = paddle_subscription_snapshot($data, $settings);
    if ($snapshot === null) return 'ignored';

    $userId = paddle_custom_user_id($data);
    if ($userId === null) {
        // Fall back to the account already linked to this Paddle customer.
        $q = $db->prepare('SELECT user_id FROM jazzbook_paddle_billing WHERE paddle_customer=? AND environment=?');
        $q->execute([$snapshot['paddle_customer'], $settings['environment']]);
        $found = $q->fetchColumn();
        $userId = $found === false ? null : (int)$found;
    }
    if ($userId === null) return 'unmatched';
    $exists = $db->prepare('SELECT COUNT(*) FROM jazzbook_users WHERE id=?');
    $exists->execute([$userId]);
    if ((int)$exists->fetchColumn() === 0) return 'unmatched';

    paddle_upsert_billing($db, $userId, $settings['environment'], $snapshot, $occurredAt);
    if (is_string($eventId) && $eventId !== '') {
        $insert = $db->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite'
            ? 'INSERT OR IGNORE INTO jazzbook_paddle_events(event_id,environment,event_type,occurred_at) VALUES (?,?,?,?)'
            : 'INSERT IGNORE INTO jazzbook_paddle_events(event_id,environment,event_type,occurred_at) VALUES (?,?,?,?)';
        $db->prepare($insert)->execute([$eventId, $settings['environment'], $type, $occurredAt]);
    }
    return 'applied';
}

function paddle_api_request(string $path, ?array $body = null): array {
    $settings = paddle_config();
    $base = $settings['environment'] === 'sandbox' ? 'https://sandbox-api.paddle.com/' : 'https://api.paddle.com/';
    $curl = curl_init($base.$path);
    $headers = ['Authorization: Bearer '.$settings['api_key'], 'Content-Type: application/json'];
    curl_setopt_array($curl, [CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 4, CURLOPT_TIMEOUT => 12, CURLOPT_HTTPHEADER => $headers]);
    if ($body !== null) {
        curl_setopt($curl, CURLOPT_POST, true);
        curl_setopt($curl, CURLOPT_POSTFIELDS, json_encode($body, JSON_THROW_ON_ERROR));
    }
    $raw = curl_exec($curl);
    $status = curl_getinfo($curl, CURLINFO_HTTP_CODE);
    curl_close($curl);
    if (!is_string($raw) || $status < 200 || $status >= 300) {
        throw new RuntimeException('Paddle returned HTTP '.$status.' for a billing request.');
    }
    $decoded = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
    return is_array($decoded['data'] ?? null) ? $decoded['data'] : $decoded;
}

function paddle_webhook(PDO $db): never {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') fail(405, 'Method not allowed.');
    $settings = paddle_config();
    if ($settings['webhook_secret'] === '' || !paddle_schema_ready($db)) fail(503, 'Billing setup is incomplete.');
    $raw = file_get_contents('php://input', false, null, 0, 1048577);
    if (!is_string($raw) || strlen($raw) > 1048576) fail(413, 'Webhook is too large.');
    if (!paddle_webhook_signature($raw, $_SERVER['HTTP_PADDLE_SIGNATURE'] ?? '', $settings['webhook_secret'], time())) {
        fail(400, 'Invalid webhook signature.');
    }
    $event = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
    $fetch = $settings['api_key'] !== ''
        ? static fn(string $id): ?array => paddle_api_request('subscriptions/'.rawurlencode($id))
        : null;
    paddle_apply_event($db, $event, $settings, $fetch);
    answer(['ok' => true]);
}

// Authenticated customer-portal link (cancel, payment method, invoices).
// The customer ID always comes from the signed-in account's own row, never
// from client input; portal URLs are single-use, so mint one per click.
function paddle_portal_url(PDO $db, array $user): array {
    $settings = paddle_config();
    $row = account_paddle_record($db, $user) ?? account_lifetime_record($db, $user);
    if (!$row || empty($row['paddle_customer']) || $settings['api_key'] === '') {
        fail(409, 'There is no Paddle billing account to manage.');
    }
    $body = !empty($row['paddle_subscription']) ? ['subscription_ids' => [$row['paddle_subscription']]] : [];
    $session = paddle_api_request('customers/'.rawurlencode($row['paddle_customer']).'/portal-sessions', $body);
    $url = $session['urls']['general']['overview'] ?? null;
    $parts = is_string($url) ? parse_url($url) : null;
    $host = strtolower($parts['host'] ?? '');
    if (($parts['scheme'] ?? null) !== 'https' || !($host === 'paddle.com' || str_ends_with($host, '.paddle.com'))
        || isset($parts['user']) || isset($parts['pass'])) {
        throw new RuntimeException('Unexpected Paddle portal URL.');
    }
    return ['url' => $url];
}

function paddle_status_response(PDO $db, array $user): array {
    $settings = paddle_config();
    $row = account_paddle_record($db, $user);
    $lifetime = account_lifetime_record($db, $user);
    $access = ['masterAdmin' => $user['masterAdmin'], 'plan' => $user['manualPlan'] ?? $user['plan']];
    return [
        'provider' => 'paddle',
        'plan' => account_plan_for_billing($access, effective_billing_record($db,$user)),
        'lifetime' => lifetime_public_entitlement($lifetime),
        'testCheckoutEnabled' => $settings['environment'] === 'sandbox' && paddle_checkout_open($user, $settings),
        'hasCustomer' => !empty($row['paddle_customer']) || !empty($lifetime['paddle_customer']),
        'subscription' => $row && $row['paddle_subscription'] ? [
            'tier' => $row['tier'], 'status' => $row['status'],
            'periodEnd' => $row['period_end'] === null ? null : (int)$row['period_end'],
            'cancelAtEnd' => (bool)$row['cancel_at_end'], 'monthlyPrice' => null,
        ] : null,
        'paddle' => paddle_public_config($user, $settings, paddle_lifetime_ready($db)),
    ];
}
