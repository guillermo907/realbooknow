<?php
declare(strict_types=1);
require __DIR__.'/bootstrap.php';
require __DIR__.'/site.php';
require __DIR__.'/song-pages.php';
require __DIR__.'/usage.php';
require __DIR__.'/subscriptions.php';
require __DIR__.'/billing.php';
require __DIR__.'/paddle.php';
header('X-Robots-Tag: noindex, nofollow');header('Cache-Control: no-store');header('X-Content-Type-Options: nosniff');header('Referrer-Policy: no-referrer');
$loginStage='initialization';
try {
 $action=$_GET['action']??'session';if(!is_string($action))fail(400,'Invalid action.');
 if(!config()){if($action==='session')answer(['available'=>false,'user'=>null]);fail(503,'Server setup is not complete.');}
 if($action==='site'){if($_SERVER['REQUEST_METHOD']!=='GET')fail(405,'Method not allowed.');public_site_response(database());}
 // Public catalog does not acquire a PHP session lock or send a session cookie.
 if($action==='catalog'){
  if($_SERVER['REQUEST_METHOD']!=='GET')fail(405,'Method not allowed.');$db=database();
  $site=site_row($db);$revision=(int)$db->query("SELECT value FROM jazzbook_meta WHERE name='catalog_revision'")->fetchColumn();$file=dirname(__DIR__).'/data/global-songs.json';
  $etag='"jazzbook-'.hash('sha256','slugs-v1:'.$revision.':'.$site['revision'].':'.site_seed_version().':'.(is_file($file)?filemtime($file).':'.filesize($file):'empty')).'"';header('ETag: '.$etag);header('Cache-Control: public, max-age=0, must-revalidate');
  if(($_SERVER['HTTP_IF_NONE_MATCH']??'')===$etag){http_response_code(304);exit;}
  $songs=public_charts($db);
  answer(['format'=>'jazzbook-global-catalog','version'=>1,'revision'=>$revision,'songs'=>array_values($songs)]);
 }
 if($action==='plans')billing_route($action);
 if($action==='stripe-webhook')stripe_webhook(database());
 if($action==='paddle-webhook')paddle_webhook(database());
 start_session();
 if($action==='health'){$version=database()->query("SELECT value FROM jazzbook_meta WHERE name='schema'")->fetchColumn();answer(['ready'=>true,'schema'=>(int)$version]);}
 if($action==='session'){if($_SERVER['REQUEST_METHOD']!=='GET')fail(405,'Method not allowed.');answer(['available'=>true,'user'=>user(),'csrf'=>$_SESSION['csrf']]);}
 if($action==='account-preview'){
  write_request('PUT');
  $owner=user(true);
  if(!($owner['masterAdmin']??false))fail(403,'Master administrator access required.');
  $input=body(1024);
  if(array_keys($input)!==['preview']||!in_array($input['preview'],['none','free','pro','premium','admin'],true))fail(422,'Invalid account preview.');
  if($input['preview']==='none')unset($_SESSION['account_preview']);
  else $_SESSION['account_preview']=$input['preview'];
  answer(['user'=>account_preview($owner,$_SESSION['account_preview']??null)]);
 }
 billing_route($action);subscription_route($action);user_management_route($action);usage_route($action);
 if($action==='admin-site'){
  $u=require_user(true);$db=database();if($_SERVER['REQUEST_METHOD']==='GET')answer(site_row($db));write_request('PUT');$data=body();if(!is_int($data['revision']??null)||!is_array($data['site']??null))fail(422,'Missing site revision or settings.');$db->beginTransaction();$current=site_row($db,true);if($data['revision']!==$current['revision']){$db->rollBack();fail(409,'Site settings changed. Reload before saving again.');}$master=$u['masterAdmin']??false;
  $value=protect_all_panels_toggle($data['site'],$current['site'],$master);
  $value=protect_about_theme($value,$current['site'],$master);
  $value=protect_welcome($value,$current['site'],$master);
  $value=protect_navbar_intensity($value,$current['site'],$master);
  $value=protect_room_gradient_settings($value,$current['site'],$master);
  $value=protect_notebook_settings($value,$current['site'],$master);
  $value=protect_harmony_recommendation_settings($value,$current['site'],$master);
  $value=validate_site($value,catalog_records($db));$q=$db->prepare('UPDATE jazzbook_site SET revision=revision+1,payload=?,updated_by=? WHERE id=1');$q->execute([json_encode($value,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$u['id']]);$db->commit();answer(['revision'=>$current['revision']+1,'site'=>$value]);
 }
 if($action==='admin-charts'){require_user(true);if($_SERVER['REQUEST_METHOD']!=='GET')fail(405,'Method not allowed.');$db=database();$site=site_row($db);answer(['songs'=>array_values(catalog_records($db)),'hiddenCharts'=>$site['site']['hiddenCharts']]);}
 if($action==='login'){
  if($_SERVER['REQUEST_METHOD']!=='GET')fail(405,'Method not allowed.');
  $_SESSION['oauth']=['state'=>bin2hex(random_bytes(32)),'verifier'=>bin2hex(random_bytes(32)),'expires'=>time()+600];$o=$_SESSION['oauth'];
  if(($_GET['return']??null)==='billing'){
   $_SESSION['oauth']['return']='billing';
   if(in_array($_GET['lang']??null,['en','es','fr','de','ja'],true))$_SESSION['oauth']['lang']=$_GET['lang'];
  }
  $query=['client_id'=>config()['google_client_id'],'redirect_uri'=>base_url().'/api/index.php?action=callback','response_type'=>'code','scope'=>'openid email profile','state'=>$o['state'],'prompt'=>'select_account','code_challenge'=>rtrim(strtr(base64_encode(hash('sha256',$o['verifier'],true)),'+/','-_'),'='),'code_challenge_method'=>'S256'];
  header('Location: https://accounts.google.com/o/oauth2/v2/auth?'.http_build_query($query),true,302);exit;
 }
 if($action==='callback'){
  $o=$_SESSION['oauth']??null;unset($_SESSION['oauth']);if(!$o||$o['expires']<time()||!is_string($_GET['state']??null)||!hash_equals($o['state'],$_GET['state']))fail(400,'Invalid or expired sign-in state. Start sign-in again.');
  if(isset($_GET['error'])){header('Location: '.base_url().'/?auth=cancelled',true,303);exit;}
  $code=bounded_string($_GET['code']??null,4096,'authorization code',true);
  $loginStage='google-token';
  $tokens=google_json('https://oauth2.googleapis.com/token',['client_id'=>config()['google_client_id'],'client_secret'=>config()['google_client_secret'],'code'=>$code,'code_verifier'=>$o['verifier'],'grant_type'=>'authorization_code','redirect_uri'=>base_url().'/api/index.php?action=callback']);
  if(!is_string($tokens['access_token']??null)||$tokens['access_token']==='')throw new RuntimeException('Google returned no access token.');
  $loginStage='google-profile';
  $identity=google_json('https://openidconnect.googleapis.com/v1/userinfo',null,$tokens['access_token']);
  if(($identity['email_verified']??false)!==true)fail(403,'A verified Google email is required.');
  $sub=bounded_string($identity['sub']??null,255,'Google identity',true);$email=bounded_string($identity['email']??null,320,'email',true);$name=bounded_string($identity['name']??'',200,'name');
  $loginStage='account-database';
  $db=database();$id=register_google_user($db,$sub,$email,$name);session_regenerate_id(true);$_SESSION=['user_id'=>$id,'google_picture'=>google_picture($identity['picture']??''),'csrf'=>bin2hex(random_bytes(32)),'expires'=>time()+(config()['session_seconds']??604800)];
  header('Location: '.base_url().(($o['return']??null)==='billing'?'/plans/?lang='.($o['lang']??'en'):'/'),true,303);exit;
 }
 if($action==='logout'){write_request('POST');$_SESSION=[];$cookie=session_get_cookie_params();unset($cookie['lifetime']);setcookie(session_name(),'',array_merge($cookie,['expires'=>time()-3600]));session_destroy();answer(['ok'=>true]);}
 if($action==='library'){
  $u=require_user();$db=database();
  if($_SERVER['REQUEST_METHOD']==='GET'){$q=$db->prepare('SELECT revision,payload,updated_at FROM jazzbook_libraries WHERE user_id=?');$q->execute([$u['id']]);$row=$q->fetch(PDO::FETCH_ASSOC);answer(['revision'=>$row?(int)$row['revision']:0,'library'=>$row?json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR):null,'updatedAt'=>$row['updated_at']??null]);}
  write_request('PUT');$data=body();if(!is_int($data['revision']??null)||$data['revision']<0)fail(422,'Missing library revision.');$library=library_record($data['library']??[]);$json=json_encode($library,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR);
  $db->beginTransaction();$q=$db->prepare("INSERT IGNORE INTO jazzbook_libraries(user_id,revision,payload) VALUES (?,0,'null')");$q->execute([$u['id']]);$q=$db->prepare('SELECT revision FROM jazzbook_libraries WHERE user_id=? FOR UPDATE');$q->execute([$u['id']]);$version=(int)$q->fetchColumn();
  if($version!==$data['revision']){$db->rollBack();fail(409,'Another device saved a newer library. Your local copy is safe.');}
  $q=$db->prepare('UPDATE jazzbook_libraries SET revision=revision+1,payload=? WHERE user_id=?');$q->execute([$json,$u['id']]);$db->commit();answer(['revision'=>$version+1]);
 }
 if($action==='publish'){
  write_request('POST');$u=require_user(true);$data=body();$batch=$data['songs']??null;if(!is_array($batch)||count($batch)<1||count($batch)>100)fail(422,'Publish between 1 and 100 charts at a time.');$rows=[];
  foreach($batch as $song){if(!is_array($song))fail(422,'Invalid chart.');$record=chart_record($song);$id=$song['id']??('global:'.substr(hash('sha256',json_encode([$record['title'],$record['composer'],$record['chart']],JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR)),0,32));if(!is_string($id)||!preg_match('/^[a-zA-Z0-9:_-]{1,160}$/D',$id))fail(422,'Invalid global chart ID.');$record['id']=$id;$rows[]=$record;}
  $db=database();$db->beginTransaction();$db->query("SELECT value FROM jazzbook_meta WHERE name='catalog_revision' FOR UPDATE")->fetchColumn();$seedFile=dirname(__DIR__).'/data/global-songs.json';$seed=is_file($seedFile)?json_decode(file_get_contents($seedFile),true,64,JSON_THROW_ON_ERROR):['songs'=>[]];$ids=[];foreach($seed['songs']??[] as $s)$ids[$s['id']]=true;foreach($db->query('SELECT id FROM jazzbook_global_charts') as $s)$ids[$s['id']]=true;foreach($rows as $s)$ids[$s['id']]=true;if(count($ids)>20000){$db->rollBack();fail(422,'The shared catalog is limited to 20,000 charts.');}$q=$db->prepare('INSERT INTO jazzbook_global_charts(id,payload,updated_by) VALUES (?,?,?) ON DUPLICATE KEY UPDATE payload=VALUES(payload),updated_by=VALUES(updated_by),updated_at=CURRENT_TIMESTAMP');$previous=catalog_records($db);
  foreach($rows as $record){
   $record['slug']=song_slug($previous[$record['id']]??$record);
   $q->execute([$record['id'],json_encode($record,JSON_UNESCAPED_UNICODE|JSON_THROW_ON_ERROR),$u['id']]);
  }$db->exec("UPDATE jazzbook_meta SET value=value+1 WHERE name='catalog_revision'");$db->commit();answer(['published'=>count($rows),'ids'=>array_column($rows,'id')]);
 }
 fail(404,'Unknown API action.');
} catch (Throwable $e) {
 if(isset($db)&&$db->inTransaction())$db->rollBack();
 $reference=bin2hex(random_bytes(6));
 error_log('JazzCoda API ['.$reference.'] stage='.$loginStage.' type='.get_class($e).' code='.$e->getCode().' '.$e->getMessage());
 if(($action??'')==='callback'){
  http_response_code(503);header('Content-Type: text/html; charset=utf-8');
  header("Content-Security-Policy: default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'");
  $back='./index.php?action=login';
  echo '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>JazzCoda sign-in</title><style>body{margin:0;background:#182321;color:#eee9df;font:17px/1.6 system-ui;display:grid;min-height:100dvh;place-items:center}main{max-width:32rem;padding:32px}a{color:#79d4aa}small{opacity:.7}</style><main><h1>Sign-in could not finish</h1><p>Your charts and device library are safe. The account server could not complete this sign-in.</p><p><a href="'.$back.'">Try Google sign-in again</a> · <a href="../">Back to JazzCoda</a></p><small>Support reference: '.$reference.'</small></main></html>';exit;
 }
 fail(503,'The account service is temporarily unavailable. Your device copy is safe. Reference: '.$reference);
}
