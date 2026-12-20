<?php
declare(strict_types=1);

function billing_enabled(): bool {
    $config = config()??[];
    return ($config['stripe_checkout_enabled']??false)===true
        && preg_match('/^(sk|rk)_(test|live)_\w+$/D',$config['stripe_secret_key']??'')
        && str_starts_with($config['stripe_webhook_secret']??'','whsec_');
}

function stripe_request(string $path, ?array $body = null, ?string $idempotency = null): array {
    $headers = ['Authorization: Bearer '.config()['stripe_secret_key'],'Stripe-Version: 2025-06-30.basil'];
    if ($idempotency) $headers[] = 'Idempotency-Key: '.$idempotency;
    $curl = curl_init('https://api.stripe.com/v1/'.$path);
    curl_setopt_array($curl,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_CONNECTTIMEOUT=>4,CURLOPT_TIMEOUT=>12,CURLOPT_HTTPHEADER=>$headers]);
    if ($body!==null) {
        curl_setopt($curl,CURLOPT_POST,true);
        curl_setopt($curl,CURLOPT_POSTFIELDS,http_build_query($body,'','&',PHP_QUERY_RFC3986));
    }
    $raw = curl_exec($curl);
    $status = curl_getinfo($curl,CURLINFO_HTTP_CODE);
    curl_close($curl);
    if (!is_string($raw)||$status<200||$status>=300) {
        throw new RuntimeException('Stripe returned HTTP '.$status.' for a billing request.');
    }
    return json_decode($raw,true,64,JSON_THROW_ON_ERROR);
}

function with_billing_lock(PDO $db,int $id,callable $operation): mixed {
    $name = 'jb_bill_'.substr(hash('sha256',base_url().'|'.$id.'|'.stripe_live_mode()),0,40);
    $q = $db->prepare('SELECT GET_LOCK(?,6)');
    $q->execute([$name]);
    if ((int)$q->fetchColumn()!==1) fail(503,'Billing is updating. Please retry.');
    try {
        return $operation();
    } finally {
        $db->prepare('SELECT RELEASE_LOCK(?)')->execute([$name]);
    }
}

function stripe_redirect(array $session,string $host): array {
    $url = $session['url']??'';
    $parts = parse_url($url);
    if (($parts['scheme']??null)!=='https'||($parts['host']??null)!==$host||isset($parts['user'])||isset($parts['pass'])||isset($parts['port'])) {
        throw new RuntimeException('Unexpected hosted billing URL.');
    }
    return ['url'=>$url];
}

function stripe_subscription_snapshot(array $subscriptions, int $userId): array {
    $snapshot = ['stripe_subscription'=>null,'tier'=>null,'status'=>null,'period_end'=>null,'monthly_price'=>null,'cancel_at_end'=>0];
    foreach ($subscriptions as $sub) {
        if (in_array($sub['status']??null,['canceled','incomplete_expired'],true)) continue;
        $tier = $sub['metadata']['jazzbook_tier']??null;
        if (($sub['metadata']['jazzbook_user']??null)!==(string)$userId || !in_array($tier,['pro','premium'],true)) {
            throw new RuntimeException('Unrecognized Stripe subscription on a JazzCoda customer.');
        }
        if ($snapshot['stripe_subscription']!==null) throw new RuntimeException('Multiple Stripe subscriptions on a JazzCoda customer.');
        $snapshot = [
            'stripe_subscription'=>$sub['id'],
            'tier'=>$tier,
            'status'=>$sub['status'],
            'period_end'=>$sub['items']['data'][0]['current_period_end']??$sub['current_period_end']??null,
            'monthly_price'=>$sub['items']['data'][0]['price']['unit_amount']??null,
            'cancel_at_end'=>(int)($sub['cancel_at_period_end']??false),
        ];
    }
    return $snapshot;
}

function sync_stripe_subscription(PDO $db,array $row): array {
    $userId = (int)$row['user_id'];
    $list = stripe_request('subscriptions?'.http_build_query(['customer'=>$row['stripe_customer'],'limit'=>20]));
    if ($list['has_more']??true) throw new RuntimeException('Unexpected Stripe subscription count.');
    $snapshot = stripe_subscription_snapshot($list['data'],$userId);
    $q = $db->prepare('UPDATE jazzbook_billing SET stripe_subscription=?,tier=?,status=?,period_end=?,monthly_price=?,cancel_at_end=? WHERE user_id=? AND live_mode=?');
    $q->execute([...array_values($snapshot),$userId,stripe_live_mode()]);
    return array_replace($row,$snapshot);
}

function store_checkout_intent(PDO $db,int $id,?array $intent): void {
    $db->prepare('UPDATE jazzbook_billing SET checkout_intent=? WHERE user_id=? AND live_mode=?')
        ->execute([$intent===null?null:json_encode($intent,JSON_THROW_ON_ERROR),$id,stripe_live_mode()]);
}

function stripe_checkout_session(PDO $db,int $id,array $intent): array {
    if (isset($intent['session'])) return stripe_request('checkout/sessions/'.rawurlencode($intent['session']));
    $session = stripe_request('checkout/sessions',$intent['body'],'jb-checkout-'.$intent['attempt']);
    $intent['session'] = $session['id'];
    store_checkout_intent($db,$id,$intent);
    return $session;
}

function stripe_price_for_plan(PDO $db,string $tier,array $plan,string $interval): string {
    $live = stripe_live_mode();
    $currency = strtolower($plan['currency']??'MXN');
    $amount = $interval==='year'?$plan['annualPrice']:$plan['price'];
    $key = hash('sha256',json_encode([base_url(),$tier,$plan['name'],$amount,$currency,$interval],JSON_THROW_ON_ERROR));
    $lookup = $db->prepare('SELECT stripe_price FROM jazzbook_stripe_prices WHERE live_mode=? AND quote_key=?');
    $lookup->execute([$live,$key]);
    $existing = $lookup->fetchColumn();
    if ($existing) return $existing;

    $price = stripe_request('prices',[
        'currency'=>$currency,'unit_amount'=>$amount,'recurring'=>['interval'=>$interval],
        'product_data'=>['name'=>'JazzCoda '.$plan['name']],
    ],'jb-price-'.$key);
    $db->prepare('INSERT IGNORE INTO jazzbook_stripe_prices(live_mode,quote_key,stripe_price) VALUES (?,?,?)')
        ->execute([$live,$key,$price['id']]);
    $lookup->execute([$live,$key]);
    return $lookup->fetchColumn();
}

function create_billing_checkout(PDO $db,array $user,array $input): array {
    // A tab left open during a mode change must never initiate a live checkout.
    if (($input['testMode']??null) !== (stripe_live_mode()===0)) fail(409,'Plans changed. Reload before checking out.');
    $test = stripe_test_access($user,config()??[]);
    if (!stripe_live_mode()&&!$test) fail(403,'Checkout unavailable');
    $tier = $input['tier']??null;
    $interval = $input['interval']??'month';
    if (!in_array($interval,['month','year'],true)) fail(422,'Invalid billing interval.');
    if (!in_array($tier,['pro','premium'],true)||!is_int($input['revision']??null)) fail(422,'Choose a paid plan.');
    $id = $user['id'];
    if (!($test&&$user['masterAdmin']) && (($user['manualPlan']??'free')==='unlimited'||$user['masterAdmin']||($user['manualPlan']??'free')===$tier)) {
        fail(409,'Your plan is already assigned by JazzCoda.');
    }
    return with_billing_lock($db,$id,function()use($db,$id,$input,$tier,$interval){
        $catalog = plan_catalog($db);
        $plan = $catalog['plans'][$tier];
        if ($input['revision']!==$catalog['revision']) fail(409,'Plans changed. Reload before checking out.');
        $currency = $input['currency']??($plan['currency']??'MXN');
        if (!in_array($currency,['USD','MXN'],true)) fail(422,'Invalid billing currency.');
        if ($currency!==($plan['currency']??'MXN')) {
            if ($currency!=='MXN') fail(409,'This plan is unavailable in the selected currency.');
            $plan['price'] = $plan['mxnPrice']??null;
            $plan['annualPrice'] = $plan['mxnAnnualPrice']??null;
            $plan['currency'] = 'MXN';
        }
        if (($plan[$interval==='year'?'annualPrice':'price']??null)===null) fail(409,'This plan is not open for new subscriptions.');
        $row = billing_record($db,$id);
        if (!$row) {
            $key = 'jb-customer-'.hash('sha256',base_url().'|'.$id);
            $customer = stripe_request('customers',['metadata'=>['jazzbook_user'=>(string)$id]],$key);
            $db->prepare('INSERT INTO jazzbook_billing(user_id,live_mode,stripe_customer) VALUES (?,?,?)')->execute([$id,stripe_live_mode(),$customer['id']]);
            $row = billing_record($db,$id);
        } else {
            $row = sync_stripe_subscription($db,$row);
        }
        if ($row['stripe_subscription']) fail(409,'Manage or cancel your existing subscription from Billing.');

        $pending = $row['checkout_intent']?json_decode($row['checkout_intent'],true,32,JSON_THROW_ON_ERROR):null;
        $pendingAge = $pending ? time()-$pending['created'] : null;
        if ($pending && !isset($pending['session']) && $pendingAge>=82800 && $pendingAge<90000) {
            fail(409,'A previous checkout is still being reconciled. Try again later.');
        }
        if ($pending && (isset($pending['session']) || $pendingAge<82800)) {
            $previous = stripe_checkout_session($db,$id,$pending);
            if ($previous['status']==='complete' && ($previous['subscription']??null)) {
                // A recently canceled subscription can leave a completed Checkout session behind.
                $sub = stripe_request('subscriptions/'.rawurlencode($previous['subscription']));
                if (!in_array($sub['status'],['canceled','incomplete_expired'],true)) fail(409,'Your subscription is being confirmed. Refresh Billing.');
            }
            if ($previous['status']==='open') {
                if ($pending['tier']===$tier && ($pending['interval']??'month')===$interval && ($pending['currency']??null)===$currency && $pending['revision']===$catalog['revision']) return stripe_redirect($previous,'checkout.stripe.com');
                stripe_request('checkout/sessions/'.rawurlencode($previous['id']).'/expire',[]);
            }
        }

        $return = base_url().'/plans/';
        $intent = [
            'attempt'=>bin2hex(random_bytes(16)), 'created'=>time(), 'revision'=>$catalog['revision'], 'tier'=>$tier, 'interval'=>$interval, 'currency'=>$currency,
            'body'=>[
                'mode'=>'subscription','customer'=>$row['stripe_customer'],'payment_method_types'=>['card'],
                'success_url'=>$return.'?checkout=complete','cancel_url'=>$return,
                'allow_promotion_codes'=>!empty($plan['promotionCodes'])?'true':'false',
                'adaptive_pricing'=>['enabled'=>'false'],
                'line_items'=>[['quantity'=>1,'price'=>stripe_price_for_plan($db,$tier,$plan,$interval)]],
                'subscription_data'=>['metadata'=>['jazzbook_user'=>(string)$id,'jazzbook_tier'=>$tier]],
            ],
        ];
        store_checkout_intent($db,$id,$intent);
        return stripe_redirect(stripe_checkout_session($db,$id,$intent),'checkout.stripe.com');
    });
}

function stripe_webhook_signature(string $raw,string $header,string $secret,int $now): bool {
    $time = null;
    $signatures = [];
    foreach (explode(',',$header) as $part) {
        [$key,$value] = array_pad(explode('=',trim($part),2),2,'');
        if ($key==='t'&&ctype_digit($value)) $time = $value;
        if ($key==='v1') $signatures[] = $value;
    }
    if ($time===null||abs($now-(int)$time)>300) return false;
    $expected = hash_hmac('sha256',$time.'.'.$raw,$secret);
    foreach ($signatures as $signature) if (hash_equals($expected,$signature)) return true;
    return false;
}

function stripe_webhook(PDO $db): never {
    if ($_SERVER['REQUEST_METHOD']!=='POST') fail(405,'Method not allowed.');
    $secret = config()['stripe_webhook_secret']??'';
    if ($secret===''||!billing_schema_ready($db)) fail(503,'Billing setup is incomplete.');
    $raw = file_get_contents('php://input',false,null,0,1048577);
    if (!is_string($raw)||strlen($raw)>1048576) fail(413,'Webhook is too large.');
    if (!stripe_webhook_signature($raw,$_SERVER['HTTP_STRIPE_SIGNATURE']??'',$secret,time())) fail(400,'Invalid webhook signature.');
    $event = json_decode($raw,true,64,JSON_THROW_ON_ERROR);
    if (($event['livemode']??null)!==(bool)stripe_live_mode()) fail(400,'Webhook mode mismatch.');
    $types = ['checkout.session.completed','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','invoice.paid','invoice.payment_failed'];
    if (!in_array($event['type']??null,$types,true)) answer(['ok'=>true]);
    $customer = $event['data']['object']['customer']??null;
    if (!is_string($customer)) answer(['ok'=>true]);
    $q = $db->prepare('SELECT user_id FROM jazzbook_billing WHERE stripe_customer=? AND live_mode=?');
    $q->execute([$customer,stripe_live_mode()]);
    $id = (int)$q->fetchColumn();
    if ($id) with_billing_lock($db,$id,fn()=>sync_stripe_subscription($db,billing_record($db,$id)));
    answer(['ok'=>true]);
}

function billing_route(string $action): void {
    if (!in_array($action,['plans','admin-plans','billing-status','billing-checkout','billing-portal','billing-refresh','paddle-config','paddle-portal'],true)) return;
    $db = database();
    if ($action==='plans') {
        if ($_SERVER['REQUEST_METHOD']!=='GET') fail(405,'Method not allowed.');
        $catalog = plan_catalog($db);
        $catalog['plans']['lifetime_core']=lifetime_core_plan();
        // Public catalog has no session. Sandbox access comes from billing-status.
        $paddle = function_exists('paddle_config') ? paddle_config() : null;
        if ($paddle && paddle_config_complete($paddle)) {
            answer($catalog+['provider'=>'paddle','checkoutEnabled'=>$catalog['ready']&&$paddle['environment']==='live'&&$paddle['checkout_enabled'],'lifetimeCheckoutEnabled'=>paddle_lifetime_ready($db)&&paddle_lifetime_price($paddle)!==null&&$paddle['environment']==='live'&&$paddle['checkout_enabled'],'testMode'=>$paddle['environment']==='sandbox','currency'=>'USD']);
        }
        answer($catalog+['checkoutEnabled'=>$catalog['ready']&&stripe_live_mode()&&billing_enabled(),'testMode'=>!stripe_live_mode(),'currency'=>'MXN']);
    }
    if ($action==='admin-plans') {
        require_master_user();
        if ($_SERVER['REQUEST_METHOD']==='GET') answer(plan_catalog($db));
        write_request('PUT');
        answer(save_plan_catalog($db,body()));
    }
    $user = user();
    if ($action==='paddle-config') {
        if ($_SERVER['REQUEST_METHOD']!=='GET') fail(405,'Method not allowed.');
        $settings = paddle_config();
        answer(paddle_public_config($user,$settings,paddle_lifetime_ready($db))+[
            'user'=>$user?['id'=>$user['id'],'email'=>$user['email'],'plan'=>$user['plan'],'status'=>$user['status'],'admin'=>$user['admin'],'masterAdmin'=>$user['masterAdmin'],'previewAs'=>$user['previewAs']??null,'lifetime'=>$user['lifetime']??null]:null,
            'signInRequired'=>true,
        ]);
    }
    if (!$user) fail(401,'Sign in with Google first.');
    if (isset($user['previewAs'])) {
        if ($action==='billing-status' && $_SERVER['REQUEST_METHOD']==='GET') {
            answer(['plan'=>$user['plan'],'hasCustomer'=>false,'subscription'=>null,'preview'=>true]);
        }
        fail(403,'Exit account preview to manage billing.');
    }
    if ($action==='billing-status') {
        if ($_SERVER['REQUEST_METHOD']!=='GET') fail(405,'Method not allowed.');
        $settings = paddle_config();
        if (paddle_config_complete($settings) || account_paddle_record($db,$user)!==null || account_lifetime_record($db,$user)!==null) {
            answer(paddle_status_response($db,$user));
        }
        $row = billing_schema_ready($db)?account_billing_record($db,$user):null;
        answer(billing_status_response($user,$row));
    }
    write_request('POST');
    $input = body(4096);
    session_write_close();
    if (!billing_schema_ready($db)) fail(503,'Billing setup is incomplete.');
    if ($action==='billing-checkout') {
        if ($user['status']!=='active') fail(403,'Account access is suspended.');
        if (paddle_config_complete(paddle_config())) fail(409,'Paddle checkout opens in the browser overlay.');
        if (!billing_enabled()) fail(503,'Checkout is not open yet.');
        answer(create_billing_checkout($db,$user,$input));
    }
    if ($action==='paddle-portal' || ($action==='billing-portal' && (account_paddle_record($db,$user)!==null || account_lifetime_record($db,$user)!==null))) {
        answer(paddle_portal_url($db,$user));
    }
    if ($action==='billing-refresh' && (paddle_config_complete(paddle_config()) || account_paddle_record($db,$user)!==null || account_lifetime_record($db,$user)!==null)) {
        // Paddle access is webhook-authoritative; refresh just re-reads it.
        answer(paddle_status_response($db,$user));
    }
    $row = account_billing_record($db,$user);
    if (!$row||empty(config()['stripe_secret_key'])) fail(409,'There is no Stripe billing account to manage.');
    if ($action==='billing-refresh') {
        $row = with_billing_lock($db,$user['id'],function()use($db,$user){
            $row = billing_record($db,$user['id']);
            // Checkout return polling is bounded, including across multiple tabs.
            $now = time();
            if ((int)$row['last_refresh'] <= $now-10) {
                $db->prepare('UPDATE jazzbook_billing SET last_refresh=? WHERE user_id=? AND live_mode=?')->execute([$now,$user['id'],stripe_live_mode()]);
                return sync_stripe_subscription($db,$row);
            }
            return $row;
        });
        answer(billing_status_response($user,$row));
    }
    answer(stripe_redirect(stripe_request('billing_portal/sessions',['customer'=>$row['stripe_customer'],'return_url'=>base_url().'/plans/?portal=return']),'billing.stripe.com'));
}

function billing_status_response(array $user,?array $row): array {
    $access = ['masterAdmin'=>$user['masterAdmin'],'plan'=>$user['manualPlan']??$user['plan']];
    return [
        'plan'=>account_plan_for_billing($access,$row),
        'testCheckoutEnabled'=>stripe_test_access($user,config()??[])&&billing_enabled(),
        'hasCustomer'=>$row!==null,
        'subscription'=>$row && $row['stripe_subscription']?[
            'tier'=>$row['tier'],'status'=>$row['status'],'periodEnd'=>(int)$row['period_end'],
            'cancelAtEnd'=>(bool)$row['cancel_at_end'],'monthlyPrice'=>$row['monthly_price']===null?null:(int)$row['monthly_price'],
        ]:null,
    ];
}
