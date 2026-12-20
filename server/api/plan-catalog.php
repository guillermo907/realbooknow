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

function default_plan_descriptions(): array {
    return [
        'free'=>['en'=>'Play charts with the band at your own tempo.','es'=>'Toca las partituras con la banda a tu propio tempo.','fr'=>'Jouez les grilles avec le groupe à votre tempo.','de'=>'Spiele Akkorde mit der Band in deinem Tempo.','ja'=>'自分のテンポでバンドと一緒に演奏できます。'],
        'pro'=>['en'=>'Always current — every new feature as it ships.','es'=>'Siempre al día, con todas las funciones nuevas al publicarse.','fr'=>'Toujours à jour, avec chaque nouvelle fonction dès sa sortie.','de'=>'Immer aktuell, mit jeder neuen Funktion ab Veröffentlichung.','ja'=>'いつでも最新。新機能をリリース時から利用できます。'],
        'premium'=>['en'=>'Always current — every new feature as it ships.','es'=>'Siempre al día, con todas las funciones nuevas al publicarse.','fr'=>'Toujours à jour, avec chaque nouvelle fonction dès sa sortie.','de'=>'Immer aktuell, mit jeder neuen Funktion ab Veröffentlichung.','ja'=>'いつでも最新。新機能をリリース時から利用できます。'],
        'lifetime_core'=>['en'=>'Yours forever, as it is today. Includes core features and features available when you buy. Future new features require a Pro or Unlimited subscription.','es'=>'Tuyo para siempre, tal como es hoy. Incluye las funciones esenciales y las disponibles al comprar. Las funciones nuevas requieren una suscripción Pro o Unlimited.','fr'=>'À vous pour toujours, tel qu’il est aujourd’hui. Inclut les fonctions essentielles et celles disponibles à l’achat. Les nouvelles fonctions nécessitent un abonnement Pro ou Unlimited.','de'=>'Für immer deins, so wie es heute ist. Enthält die Grundfunktionen und die beim Kauf verfügbaren Funktionen. Neue Funktionen erfordern ein Pro- oder Unlimited-Abonnement.','ja'=>'今の機能をずっと使えます。購入時点の基本機能と利用可能な機能が含まれます。将来の新機能には Pro または Unlimited の契約が必要です。'],
    ];
}

function validate_plan_descriptions(mixed $input): array {
    $defaults=default_plan_descriptions();
    if (!is_array($input) || array_diff(array_keys($input),array_keys($defaults))) fail(422,'Invalid plan descriptions.');
    foreach ($defaults as $id=>$translations) {
        $entry=$input[$id]??[];
        if (!is_array($entry)||array_diff(array_keys($entry),array_keys($translations))) fail(422,'Invalid plan descriptions.');
        foreach ($translations as $locale=>$fallback) {
            if (array_key_exists($locale,$entry)) $defaults[$id][$locale]=trim(bounded_string($entry[$locale],1200,'plan description'));
        }
    }
    return $defaults;
}

function plan_catalog(PDO $db): array {
    if (!billing_schema_ready($db)) {
        return ['ready'=>false,'revision'=>0,'plans'=>default_plan_catalog(),'descriptions'=>default_plan_descriptions()];
    }

    $row = $db->query('SELECT revision,payload FROM jazzbook_plan_catalog WHERE id=1')->fetch(PDO::FETCH_ASSOC);
    if ($row) {
        $payload=json_decode($row['payload'],true,32,JSON_THROW_ON_ERROR);
        // The original catalogue stored the three plans directly.
        return ['ready'=>true,'revision'=>(int)$row['revision'],'plans'=>$payload['plans']??$payload,
            'descriptions'=>array_replace_recursive(default_plan_descriptions(),$payload['descriptions']??[])];
    }

    $legacy = subscription_policy($db);
    $freeDaily = $legacy['freeDaily']<0 ? 1 : $legacy['freeDaily'];
    $proDaily = max(intdiv($freeDaily+6,7),$legacy['proDaily']<0 ? 10 : $legacy['proDaily']);
    return ['ready'=>true,'revision'=>0,'plans'=>default_plan_catalog($freeDaily,$proDaily),'descriptions'=>default_plan_descriptions()];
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
    $descriptions=array_key_exists('descriptions',$input)?validate_plan_descriptions($input['descriptions']):plan_catalog($db)['descriptions'];
    $json = json_encode(['plans'=>$plans,'descriptions'=>$descriptions],JSON_THROW_ON_ERROR);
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
    if ($plan==='free' && !empty($billing['lifetime'])) $plan='lifetime_core';
    if (in_array($billing['status']??null,['active','trialing'],true) && (int)$billing['period_end']>time()) {
        if ($billing['tier']==='premium' || ($billing['tier']==='pro' && in_array($plan,['free','lifetime_core'],true))) return $billing['tier'];
    }
    return $plan;
}

function lifetime_core_plan(): array {
    return ['name'=>'Lifetime Core','price'=>null,'annualPrice'=>null,'oneTimePrice'=>14900,
        'currency'=>'USD','daily'=>10,'level'=>'advanced','follow'=>true,'features'=>[]];
}

// Every new gated feature supplies its UTC release timestamp. Plans with an
// active subscription have access to all releases. A lifetime-only account
// is limited to the purchase snapshot.
function account_feature_allowed(array $user, ?int $releasedAt): bool {
    if (($user['status']??null)!=='active') return false;
    if (($user['masterAdmin']??false)||in_array($user['plan']??null,['pro','premium','unlimited'],true)) return true;
    return ($user['plan']??null)==='lifetime_core' && $releasedAt!==null
        && $releasedAt>0 && $releasedAt<= (int)($user['lifetime']['featuresSnapshot']??0);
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
