<?php
declare(strict_types=1);
require_once __DIR__.'/plan-catalog.php';
function insight_allowances_ready(PDO $db): bool {return (int)$db->query("SELECT value FROM jazzbook_meta WHERE name='schema'")->fetchColumn()>=4;}
function subscription_policy(PDO $db): array {
 if(!insight_allowances_ready($db))return ['ready'=>false,'revision'=>0,'freeDaily'=>0,'proDaily'=>-1,'unlimitedDaily'=>-1];
 $row=$db->query('SELECT * FROM jazzbook_subscriptions WHERE id=1')->fetch(PDO::FETCH_ASSOC);
 return ['ready'=>true,'revision'=>(int)$row['revision'],'freeDaily'=>(int)$row['free_daily'],'proDaily'=>(int)$row['pro_daily'],'unlimitedDaily'=>-1];
}
function save_subscription_policy(PDO $db,array $input,array $actor): array {
 if(!($actor['masterAdmin']??false))fail(403,'Master administrator access required.');
 if(!insight_allowances_ready($db))fail(503,'Import 004_insight_allowances.sql to enable daily Insights.');
 if(array_diff(array_keys($input),['revision','freeDaily','proDaily'])||!is_int($input['revision']??null)||$input['revision']<0)fail(422,'Invalid subscription settings.');
 foreach(['freeDaily','proDaily'] as $key)if(!is_int($input[$key]??null)||$input[$key]<-1||$input[$key]>10000)fail(422,'Invalid daily song limit.');
 $q=$db->prepare('UPDATE jazzbook_subscriptions SET free_daily=?,pro_daily=?,revision=revision+1,updated_by=? WHERE id=1 AND revision=?');$q->execute([$input['freeDaily'],$input['proDaily'],$actor['id'],$input['revision']]);
 if(!$q->rowCount())fail(409,'Subscription settings changed. Reload before saving again.');return subscription_policy($db);
}
function insight_entitlement(PDO $db,array $policy,string $tier): array {
 if(billing_schema_ready($db)){
  $plans=plan_catalog($db)['plans'];
  $plan=$tier==='lifetime_core'?lifetime_core_plan():$plans[$tier];
  return [$plan['daily'],$plan['level'],$plan['follow']??true];
 }
 $limit=match($tier){'premium'=>-1,'pro'=>$policy['proDaily'],default=>$policy['freeDaily']};
 return [$limit,null,null];
}

// Keep actual claim dates so weekly usage includes claims made earlier in the week.
function insight_window(string $tier): array {
 $today=new DateTimeImmutable('today',new DateTimeZone('UTC'));
 $weekly=$tier==='free';
 $start=$weekly?$today->modify('monday this week'):$today;
 $end=$start->modify($weekly?'+7 days':'+1 day');
 return [$today->format('Y-m-d'),$start->format('Y-m-d'),$end->getTimestamp()*1000,$weekly?'week':'day'];
}

function preview_insight_song(PDO $db,array $actor,string $songKey): array {
 $policy=subscription_policy($db);
 [$limit,$level,$follow]=insight_entitlement($db,$policy,$actor['plan']);
 [$day,$start,$expiresAt,$period]=insight_window($actor['plan']);
 // Preview keeps its own ledger for each tier and window.
 $ledger=&$_SESSION['preview_insights'][$actor['plan']];
 if(($ledger['start']??null)!==$start)$ledger=['start'=>$start,'keys'=>[]];
 $keys=&$ledger['keys'];
 $keys??=[];
 $allowed=$limit!==0&&($limit===-1||isset($keys[$songKey])||count($keys)<$limit);
 if($allowed&&$limit!==-1)$keys[$songKey]=true;
 $used=count($keys);
 return ['allowed'=>$allowed,'songKey'=>$songKey,'day'=>$day,
  'expiresAt'=>$expiresAt,'period'=>$period,'limit'=>$limit,'used'=>$used,
  'remaining'=>$limit===-1?null:max(0,$limit-$used),'ready'=>$policy['ready'],'level'=>$level,'follow'=>$follow];
}

function claim_insight_song(PDO $db,array $actor,array $input): array {
 if(array_keys($input)!==['songKey']||!is_string($input['songKey'])||!preg_match('/^[a-f0-9]{64}$/D',$input['songKey']))fail(422,'Invalid song identity.');
 if(isset($actor['previewAs']))return preview_insight_song($db,$actor,$input['songKey']);
 // Lock the account access row to serialize concurrent tabs/devices at the quota boundary.
 $db->beginTransaction();try{
 $q=$db->prepare('SELECT id,google_sub,email FROM jazzbook_users WHERE id=?');$q->execute([$actor['id']]);$identity=$q->fetch(PDO::FETCH_ASSOC);ensure_user_access($db,$identity);
 $q=$db->prepare('SELECT * FROM jazzbook_user_access WHERE user_id=? FOR UPDATE');$q->execute([$actor['id']]);$access=account_access($identity,$q->fetch(PDO::FETCH_ASSOC),config()??[]);
 if($access['status']!=='active')fail(403,'Account access is suspended.');
 $policy=subscription_policy($db);
 $tier=($access['masterAdmin']||$access['plan']==='unlimited')?'premium':$access['plan'];
 if(billing_schema_ready($db))$tier=account_plan_for_billing($access,(function_exists('effective_billing_record')?effective_billing_record($db,$access+['id'=>(int)$actor['id']]):account_billing_record($db,$access+['id'=>(int)$actor['id']])));
 [$limit,$level,$follow]=insight_entitlement($db,$policy,$tier);
 // Before schema 4, existing Pro access remains available; Free fails closed.
 [$day,$start,$expiresAt,$period]=insight_window($tier);$used=0;$already=false;
 if($policy['ready']){
 $q=$db->prepare('SELECT DISTINCT song_key FROM jazzbook_insight_songs WHERE user_id=? AND usage_day BETWEEN ? AND ?');$q->execute([$actor['id'],$start,$day]);$keys=$q->fetchAll(PDO::FETCH_COLUMN);$used=count($keys);$already=in_array($input['songKey'],$keys,true);
 if(!$already&&$limit!==0&&($limit===-1||$used<$limit)){
 // Unlimited accounts need no song ledger. Limited accounts count distinct songs only.
 if($limit!==-1){$q=$db->prepare('INSERT INTO jazzbook_insight_songs(user_id,usage_day,song_key) VALUES (?,?,?)');$q->execute([$actor['id'],$day,$input['songKey']]);$used++;}$already=true;
 }
 }else{$already=$limit===-1;}
 $db->commit();return ['allowed'=>$limit!==0&&$already,'songKey'=>$input['songKey'],'day'=>$day,'expiresAt'=>$expiresAt,'period'=>$period,'limit'=>$limit,'used'=>$used,'remaining'=>$limit===-1?null:max(0,$limit-$used),'ready'=>$policy['ready'],'level'=>$level,'follow'=>$follow];
 }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function subscription_route(string $action): void {
 if($action==='subscriptions'){
 if($_SERVER['REQUEST_METHOD']==='GET')answer(subscription_policy(database()));
 $actor=require_master_user();write_request('PUT');if(billing_schema_ready(database()))fail(409,'Manage the current plans in the Subscriptions tab.');answer(save_subscription_policy(database(),body(),$actor));
 }
 if($action==='insight-access'){$actor=require_user();write_request('POST');answer(claim_insight_song(database(),$actor,body()));}
}
