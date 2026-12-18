<?php
declare(strict_types=1);
// The calculator's existing runtime.php remains the owner of shared credentials.
function jazzbook_config_values(array $values): array {
    if (isset($values['db_dsn'])) return $values; // Dedicated Jazzbook config still works.
    if (!array_key_exists('DB_USER',$values) || !array_key_exists('GOOGLE_CLIENT_ID',$values)) throw new RuntimeException('Unrecognized shared configuration.');
    $emails=$values['ADMIN_EMAILS']??'';
    $emails=is_array($emails)?$emails:explode(',',(string)$emails);
    $emails=array_values(array_filter(array_map(static fn($email)=>strtolower(trim((string)$email)),$emails),static fn($email)=>filter_var($email,FILTER_VALIDATE_EMAIL)!==false));
    $dbName=(string)(getenv('JAZZBOOK_DB_NAME')?:($values['JAZZBOOK_DB_NAME']??'guill313_jazzbook'));
    if (!preg_match('/^[a-zA-Z0-9_]+$/D',$dbName)) throw new RuntimeException('Invalid Jazzbook database name.');
    return [
        // APP_URL / DB_NAME belong to the calculator and must not redirect Jazzbook there.
        'base_url'=>getenv('JAZZBOOK_APP_URL')?:($values['JAZZBOOK_APP_URL']??'https://jazzbook.guillermolopez-music.com'),
        'db_dsn'=>'mysql:host='.($values['DB_HOST']??'localhost').';port='.(int)($values['DB_PORT']??3306).';dbname='.$dbName.';charset=utf8mb4',
        'db_user'=>$values['JAZZBOOK_DB_USER']??$values['DB_USER'],
        'db_password'=>$values['JAZZBOOK_DB_PASSWORD']??$values['DB_PASSWORD']??'',
        'google_client_id'=>$values['GOOGLE_CLIENT_ID'],
        'google_client_secret'=>$values['GOOGLE_CLIENT_SECRET']??'',
        'admin_emails'=>$emails,
        'admin_subjects'=>$values['JAZZBOOK_ADMIN_SUBJECTS']??[],
        'master_admin_email'=>$values['JAZZBOOK_MASTER_ADMIN_EMAIL']??null,
        'master_admin_subject'=>$values['JAZZBOOK_MASTER_ADMIN_SUBJECT']??null,
        'stripe_secret_key'=>getenv('JAZZBOOK_STRIPE_SECRET_KEY')?:($values['JAZZBOOK_STRIPE_SECRET_KEY']??''),
        'stripe_webhook_secret'=>getenv('JAZZBOOK_STRIPE_WEBHOOK_SECRET')?:($values['JAZZBOOK_STRIPE_WEBHOOK_SECRET']??''),
        'stripe_checkout_enabled'=>getenv('JAZZBOOK_STRIPE_CHECKOUT_ENABLED')==='1'||($values['JAZZBOOK_STRIPE_CHECKOUT_ENABLED']??false)===true,
        'stripe_test_user_ids'=>$values['JAZZBOOK_STRIPE_TEST_USER_IDS']??[],
        // Paddle values may live in the private runtime config under their
        // PADDLE_* names or as process environment variables (paddle.php
        // reads the environment first). Never commit real values.
        'paddle_environment'=>$values['PADDLE_ENVIRONMENT']??'sandbox',
        'paddle_checkout_enabled'=>($values['PADDLE_CHECKOUT_ENABLED']??false)===true,
        'paddle_client_token'=>$values['PADDLE_CLIENT_TOKEN']??'',
        'paddle_api_key'=>$values['PADDLE_API_KEY']??'',
        'paddle_webhook_secret'=>$values['PADDLE_WEBHOOK_SECRET']??'',
        'paddle_price_pro_monthly'=>$values['PADDLE_PRICE_PRO_MONTHLY']??'',
        'paddle_price_pro_yearly'=>$values['PADDLE_PRICE_PRO_YEARLY']??'',
        'paddle_price_unlimited_monthly'=>$values['PADDLE_PRICE_UNLIMITED_MONTHLY']??'',
        'paddle_price_unlimited_yearly'=>$values['PADDLE_PRICE_UNLIMITED_YEARLY']??'',
        'paddle_test_user_ids'=>$values['PADDLE_TEST_USER_IDS']??[],
        'session_seconds'=>604800,
        'allow_local_http'=>false,
    ];
}
function jazzbook_shared_config_path(array $roots): ?string {
    foreach(array_unique($roots) as $root){
        if(!is_string($root)||$root===''||basename($root)==='public_html')continue;
        $path=rtrim($root,'/').'/app/calculadora-insulina/backend/config/runtime.php';
        if(is_file($path))return $path;
    }
    return null;
}

// For cPanel installs in public_html/jazzbook, keep sandbox credentials outside
// the web root and independent of the shared site's database and OAuth settings.
function jazzbook_sandbox_config(array $config, string $webParent): array {
    if (basename($webParent)!=='public_html'||!empty($config['stripe_secret_key'])||!empty($config['stripe_webhook_secret'])) return $config;
    $file=dirname($webParent).'/jazzbook-stripe-test.json';
    if (!is_file($file)||is_link($file)||!is_readable($file)||(fileperms($file)&0077)!==0) return $config;
    $raw=file_get_contents($file,false,null,0,4096);
    $sandbox=is_string($raw)?json_decode($raw,true,4):null;
    if (!is_array($sandbox)||!is_string($sandbox['key']??null)||!is_string($sandbox['webhook']??null)
        || !preg_match('/^(sk|rk)_test_[a-zA-Z0-9]{16,}$/D',$sandbox['key'])
        || !preg_match('/^whsec_[a-zA-Z0-9]{16,}$/D',$sandbox['webhook'])) return $config;
    $config['stripe_secret_key']=$sandbox['key'];
    $config['stripe_webhook_secret']=$sandbox['webhook'];
    $config['stripe_checkout_enabled']=($sandbox['enabled']??false)===true;
    return $config;
}
