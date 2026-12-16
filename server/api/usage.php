<?php
declare(strict_types=1);
const JAZZBOOK_USAGE_FEATURES=['chart_open','playback_start','insights_open','mixer_open','settings_open','editor_open','share_open','import_open','search_open'];
function usage_uuid(mixed $v): string {
 if(!is_string($v)||!preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/D',$v))fail(422,'Invalid usage identifier.');return $v;
}
function validate_usage(array $input): array {
 if(array_diff(array_keys($input),['sessionId','sequence','activeSeconds','playbackSeconds','events']))fail(422,'Unknown usage field.');
 $sessionId=usage_uuid($input['sessionId']??null);
 foreach(['sequence'=>[1,1000000],'activeSeconds'=>[0,86400],'playbackSeconds'=>[0,86400]] as $key=>$bounds)if(!is_int($input[$key]??null)||$input[$key]<$bounds[0]||$input[$key]>$bounds[1])fail(422,'Invalid usage counter.');
 if(!is_array($input['events']??null)||!array_is_list($input['events'])||count($input['events'])>20)fail(422,'Invalid usage events.');
 foreach($input['events'] as $event){
  if(!is_array($event)||array_diff(array_keys($event),['id','kind','name']))fail(422,'Invalid usage event.');usage_uuid($event['id']??null);
  if(!in_array($event['kind']??null,['feature','pro_impression','pro_click','pro_dismiss'],true)||!is_string($event['name']??null)||!preg_match('/^[a-z0-9_-]{1,64}$/D',$event['name']))fail(422,'Invalid usage event.');
  if($event['kind']==='feature'&&!in_array($event['name'],JAZZBOOK_USAGE_FEATURES,true))fail(422,'Unknown usage feature.');
 }
 return $input;
}
function ingest_usage(PDO $db,array $u,array $input): array {
 $input=validate_usage($input);$db->beginTransaction();
 try{
  // Consent and suspension are checked under the same lock used by access edits.
  $q=$db->prepare('SELECT status,analytics_consent FROM jazzbook_user_access WHERE user_id=? FOR UPDATE');$q->execute([$u['id']]);$access=$q->fetch(PDO::FETCH_ASSOC);
  if(!$access||(int)$access['analytics_consent']!==1||($access['status']!=='active'&&!$u['masterAdmin']))fail(403,'Usage collection is disabled for this account.');
  $q=$db->prepare('SELECT *,TIMESTAMPDIFF(SECOND,started_at,UTC_TIMESTAMP()) age,TIMESTAMPDIFF(SECOND,last_seen_at,UTC_TIMESTAMP()) elapsed FROM jazzbook_usage_sessions WHERE id=? FOR UPDATE');$q->execute([$input['sessionId']]);$session=$q->fetch(PDO::FETCH_ASSOC);
  if(!$session){
   $q=$db->prepare('SELECT COUNT(*) FROM jazzbook_usage_sessions WHERE user_id=? AND started_at>=UTC_TIMESTAMP()-INTERVAL 1 DAY');$q->execute([$u['id']]);if((int)$q->fetchColumn()>=100)fail(429,'Daily usage session limit reached.');
   $q=$db->prepare('INSERT INTO jazzbook_usage_sessions(id,user_id) VALUES (?,?)');$q->execute([$input['sessionId'],$u['id']]);
   $session=['user_id'=>$u['id'],'sequence_no'=>0,'active_seconds'=>0,'playback_seconds'=>0,'event_count'=>0,'age'=>0,'elapsed'=>0];
  }
  if((int)$session['user_id']!==$u['id'])fail(403,'Usage session does not belong to this account.');
  if($input['sequence']<=(int)$session['sequence_no']){$db->commit();return ['ok'=>true,'duplicate'=>true];}
  if((int)$session['age']>86400)fail(422,'Usage session expired. Reload the application.');
  $values=[];
  foreach(['activeSeconds'=>'active_seconds','playbackSeconds'=>'playback_seconds'] as $key=>$column){
   $old=(int)$session[$column];if($input[$key]<$old)fail(422,'Usage counters must be monotonic.');
   $values[]=min($input[$key],$old+max(0,(int)$session['elapsed'])+35,max(0,(int)$session['age'])+35);
  }
  if((int)$session['event_count']+count($input['events'])>1000)fail(429,'Usage event limit reached.');
  if($input['events']){
   $daily=$db->prepare('SELECT COUNT(*) FROM jazzbook_usage_events WHERE user_id=? AND created_at>=UTC_TIMESTAMP()-INTERVAL 1 DAY');$daily->execute([$u['id']]);
   if((int)$daily->fetchColumn()+count($input['events'])>2000)fail(429,'Daily usage event limit reached.');
  }
  $q=$db->prepare('INSERT IGNORE INTO jazzbook_usage_events(event_key,session_id,user_id,kind,name) VALUES (?,?,?,?,?)');$added=0;
  foreach($input['events'] as $event){$q->execute([$event['id'],$input['sessionId'],$u['id'],$event['kind'],$event['name']]);$added+=$q->rowCount();}
  $q=$db->prepare('UPDATE jazzbook_usage_sessions SET sequence_no=?,active_seconds=?,playback_seconds=?,event_count=event_count+?,last_seen_at=UTC_TIMESTAMP() WHERE id=?');$q->execute([$input['sequence'],$values[0],$values[1],$added,$input['sessionId']]);
  $db->commit();return ['ok'=>true];
 }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function usage_route(string $action): void {
 if($action!=='usage')return;
 $u=require_user();if(!user_management_ready(database()))fail(503,'Usage collection is not configured.');write_request('POST');
 if(isset($u['previewAs']))answer(['ok'=>true]);
 if((int)($_SERVER['CONTENT_LENGTH']??0)>16384)fail(413,'Usage batch exceeds 16 KB.');
 answer(ingest_usage(database(),$u,body(16384)));
}
