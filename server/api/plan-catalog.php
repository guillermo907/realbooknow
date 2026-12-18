<?php
declare(strict_types=1);

function billing_schema_ready(PDO $db): bool {
    return (int)$db->query("SELECT value FROM jazzbook_meta WHERE name='schema'")->fetchColumn() >= 5;
}

function default_plan_catalog(int $freeDaily = 1, int $proDaily = 10): array {
    return [
        'free' => ['name'=>'Free','price'=>0,'daily'=>$freeDaily,'level'=>'beginner','follow'=>true,'features'=>[]],
        'pro' => ['name'=>'Pro','price'=>null,'daily'=>$proDaily,'level'=>'intermediate','follow'=>true,'features'=>[]],
        'premium' => ['name'=>'Premium','price'=>null,'daily'=>-1,'level'=>'advanced','follow'=>true,'features'=>[]],
    ];
}

function plan_catalog(PDO $db): array {
    if (!billing_schema_ready($db)) {
        return ['ready'=>false,'revision'=>0,'plans'=>default_plan_catalog()];
    }

    $row = $db->query('SELECT revision,payload FROM jazzbook_plan_catalog WHERE id=1')->fetch(PDO::FETCH_ASSOC);
    if ($row) {
        return ['ready'=>true,'revision'=>(int)$row['revision'],'plans'=>json_decode($row['payload'],true,32,JSON_THROW_ON_ERROR)];
    }

    $legacy = subscription_policy($db);
    $freeDaily = $legacy['freeDaily']<0 ? 1 : $legacy['freeDaily'];
    $proDaily = max(intdiv($freeDaily+6,7),$legacy['proDaily']<0 ? 10 : $legacy['proDaily']);
    return ['ready'=>true,'revision'=>0,'plans'=>default_plan_catalog($freeDaily,$proDaily)];
}

function validate_plan_catalog(mixed $plans): array {
    $tiers = ['free','pro','premium'];
    $levels = ['beginner','intermediate','advanced'];
    if (!is_array($plans) || count($plans)!==3 || array_diff($tiers,array_keys($plans))) {
        fail(422,'Exactly three plans are required.');
    }

    $validated = [];
    foreach ($tiers as $tier) {
        $item = $plans[$tier];
        if (!is_array($item)) fail(422,'Invalid plan.');
        $name = trim(bounded_string($item['name']??null,100,'plan name',true));
        $price = $item['price']??null;
        $annualPrice = $item['annualPrice']??null;
        $currency = $item['currency']??'MXN';
        $mxnPrice = $item['mxnPrice']??null;
        $mxnAnnualPrice = $item['mxnAnnualPrice']??null;
        foreach ([$mxnPrice,$mxnAnnualPrice] as $amount) {
            if ($amount!==null&&($tier==='free'||$currency!=='USD'||!is_int($amount)||$amount<1000||$amount>99999999)) {
                fail(422,'Invalid alternate MXN price.');
            }
        }
        $promotionCodes = $item['promotionCodes']??false;
        if (!in_array($currency,['MXN','USD'],true)||!is_bool($promotionCodes)) fail(422,'Invalid pricing settings.');
        $minimum = $currency==='USD'?50:1000;
        if ($annualPrice!==null&&($tier==='free'||!is_int($annualPrice)||$annualPrice<$minimum||$annualPrice>99999999)) fail(422,'Invalid annual price.');
        if ($tier==='free' ? $price!==0 : ($price!==null && (!is_int($price)||$price<$minimum||$price>99999999))) {
            fail(422,'Invalid monthly price.');
        }
        $daily = $item['daily']??null;
        if (!is_int($daily) || ($tier==='premium' ? $daily!==-1 : $daily<0||$daily>10000)) fail(422,'Invalid Insights song limit.');
        $level = $item['level']??null;
        if (!in_array($level,$levels,true)) fail(422,'Invalid Insights level.');
        $follow = $item['follow']??true;
        if (!is_bool($follow)) fail(422,'Invalid playback follow setting.');
        $features = $item['features']??null;
        if (!is_array($features)||!array_is_list($features)||count($features)>12) fail(422,'Enter up to 12 plan features.');
        $features = array_map(fn($line)=>trim(bounded_string($line,240,'plan feature',true)),$features);
        $validated[$tier] = compact('name','price','annualPrice','mxnPrice','mxnAnnualPrice','currency','promotionCodes','daily','level','follow','features');
    }
    // Compare the number of songs each tier can unlock over a full week.
    if (7 * $validated['pro']['daily'] < $validated['free']['daily']
        || array_search($validated['pro']['level'],$levels) < array_search($validated['free']['level'],$levels)
        || ($validated['free']['follow'] && !$validated['pro']['follow'])
        || ($validated['pro']['follow'] && !$validated['premium']['follow'])
        || array_search($validated['premium']['level'],$levels) < array_search($validated['pro']['level'],$levels)) {
        fail(422,'Higher plans must include at least the Insights access of lower plans.');
    }
    return $validated;
}

function save_plan_catalog(PDO $db, array $input): array {
    if (!billing_schema_ready($db)) fail(503,'Import 005_billing.sql to enable billing.');
    $revision = $input['revision']??null;
    if (!is_int($revision)||$revision<0) fail(422,'Invalid plan revision.');
    $plans = validate_plan_catalog($input['plans']??null);
    $json = json_encode($plans,JSON_THROW_ON_ERROR);
    if ($revision===0) {
        $q = $db->prepare('INSERT IGNORE INTO jazzbook_plan_catalog(id,revision,payload) VALUES (1,1,?)');
        $q->execute([$json]);
    } else {
        $q = $db->prepare('UPDATE jazzbook_plan_catalog SET revision=revision+1,payload=? WHERE id=1 AND revision=?');
        $q->execute([$json,$revision]);
    }
    if (!$q->rowCount()) fail(409,'Plans changed. Reload before saving again.');
    return plan_catalog($db);
}

function account_plan_for_billing(array $access, ?array $billing): string {
    $plan = $access['masterAdmin'] || $access['plan']==='unlimited' ? 'premium' : $access['plan'];
    if (in_array($billing['status']??null,['active','trialing'],true) && (int)$billing['period_end']>time()) {
        if ($billing['tier']==='premium' || ($billing['tier']==='pro' && $plan==='free')) return $billing['tier'];
    }
    return $plan;
}

function stripe_live_mode(): int {
    return preg_match('/^(sk|rk)_live_/',config()['stripe_secret_key']??'') ? 1 : 0;
}

function stripe_test_access(array $user, array $settings): bool {
    if (($user['status']??null)!=='active'||isset($user['previewAs'])
        || !preg_match('/^(sk|rk)_test_\w+$/D',$settings['stripe_secret_key']??'')) return false;
    $ids = $settings['stripe_test_user_ids']??[];
    return ($user['masterAdmin']??false)===true
        || (is_array($ids)&&is_int($user['id']??null)&&$user['id']>0&&in_array($user['id'],$ids,true));
}

// Raw Stripe rows remain available for webhook reconciliation. Only authorized
// testers may use a sandbox subscription for access or billing management.
function account_billing_record(PDO $db, array $user): ?array {
    if (!stripe_live_mode()&&!stripe_test_access($user,config()??[])) return null;
    return billing_record($db,(int)$user['id']);
}

function billing_record(PDO $db, int $userId): ?array {
    $q = $db->prepare('SELECT * FROM jazzbook_billing WHERE user_id=? AND live_mode=?');
    $q->execute([$userId,stripe_live_mode()]);
    return $q->fetch(PDO::FETCH_ASSOC) ?: null;
}
