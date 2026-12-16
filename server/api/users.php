<?php
declare(strict_types=1);

function user_management_ready(PDO $db): bool {
 static $ready;
 if($ready===null)$ready=(int)$db->query("SELECT value FROM jazzbook_meta WHERE name='schema'")->fetchColumn()>=3;
 return $ready;
}
function configured_admin(array $row,array $c): bool {
 return in_array($row['google_sub'],$c['admin_subjects']??[],true)||in_array(strtolower($row['email']),array_map('strtolower',$c['admin_emails']??[]),true);
}
function account_access(array $row,?array $access,array $c): array {
 $master=is_master_admin($row,$c);
 $status=$master?'active':($access['status']??'active');
 $role=$master?'admin':($access['role']??(configured_admin($row,$c)?'admin':'member'));
 return ['status'=>$status,'role'=>$role,'plan'=>$master?'pro':($access['plan']??'free'),
  'admin'=>$status==='active'&&$role==='admin','masterAdmin'=>$master,
  'analyticsConsent'=>isset($access['analytics_consent'])?(bool)$access['analytics_consent']:null,
  'accessRevision'=>(int)($access['revision']??0)];
}
function ensure_user_access(PDO $db,array $row): void {
 $q=$db->prepare('INSERT IGNORE INTO jazzbook_user_access(user_id,role) VALUES (?,?)');
 $q->execute([$row['id'],configured_admin($row,config()??[])?'admin':'member']);
}
function register_google_user(PDO $db,string $sub,string $email,string $name): int {
 // Stable subject, not mutable email, owns the account and library.
 $q=$db->prepare('INSERT INTO jazzbook_users (google_sub,email,display_name) VALUES (?,?,?) ON DUPLICATE KEY UPDATE email=VALUES(email),display_name=VALUES(display_name),last_login=CURRENT_TIMESTAMP');$q->execute([$sub,$email,$name]);
 $q=$db->prepare('SELECT id,google_sub,email FROM jazzbook_users WHERE google_sub=?');$q->execute([$sub]);$row=$q->fetch(PDO::FETCH_ASSOC);
 if(user_management_ready($db))ensure_user_access($db,$row);
 return (int)$row['id'];
}
function require_master_user(): array {
 $u=require_user();if(!($u['masterAdmin']??false))fail(403,'Master administrator access required.');
 if(!user_management_ready(database()))fail(503,'Import 003_users_usage.sql to enable user management.');
 return $u;
}
function managed_user(PDO $db,int $id): ?array {
 $q=$db->prepare('SELECT u.*,a.status,a.role,a.plan,a.analytics_consent,a.revision FROM jazzbook_users u LEFT JOIN jazzbook_user_access a ON a.user_id=u.id WHERE u.id=?');$q->execute([$id]);$r=$q->fetch(PDO::FETCH_ASSOC);if(!$r)return null;
 return ['id'=>(int)$r['id'],'name'=>$r['display_name'],'email'=>$r['email'],'createdAt'=>$r['created_at'],'lastLogin'=>$r['last_login']]+account_access($r,$r,config()??[]);
}
function positive_user_id(mixed $value): int {
 if(!is_int($value)||$value<1)fail(422,'Invalid user ID.');return $value;
}
function update_user_access(PDO $db,array $actor,array $input): array {
 if(!($actor['masterAdmin']??false)||($actor['status']??'active')!=='active')fail(403,'Master administrator access required.');
 if(array_diff(array_keys($input),['userId','revision','status','role','plan','reason']))fail(422,'Unknown user access field.');
 $id=positive_user_id($input['userId']??null);
 if(!is_int($input['revision']??null)||$input['revision']<0)fail(422,'Missing access revision.');
 foreach(['status'=>['active','suspended'],'role'=>['member','admin'],'plan'=>['free','pro','unlimited']] as $key=>$values)if(!is_string($input[$key]??null)||!in_array($input[$key],$values,true))fail(422,'Invalid user '.$key.'.');
 if($input['plan']==='unlimited'&&(int)$db->query("SELECT value FROM jazzbook_meta WHERE name='schema'")->fetchColumn()<4)fail(503,'Import 004_insight_allowances.sql to enable daily Insights.');
 $reason=bounded_string($input['reason']??'',500,'change reason');
 $db->beginTransaction();
 try{
  $q=$db->prepare('SELECT * FROM jazzbook_users WHERE id=?');$q->execute([$id]);$row=$q->fetch(PDO::FETCH_ASSOC);if(!$row)fail(404,'User not found.');
  if(is_master_admin($row,config()??[]))fail(403,'The master administrator account is protected.');
  ensure_user_access($db,$row);$q=$db->prepare('SELECT * FROM jazzbook_user_access WHERE user_id=? FOR UPDATE');$q->execute([$id]);$current=$q->fetch(PDO::FETCH_ASSOC);
  if((int)$current['revision']!==$input['revision'])fail(409,'User access changed. Reload before saving again.');
  $before=array_intersect_key($current,array_flip(['status','role','plan']));$after=array_intersect_key($input,array_flip(['status','role','plan']));
  if($before!=$after){
   $q=$db->prepare('UPDATE jazzbook_user_access SET status=?,role=?,plan=?,revision=revision+1,updated_by=? WHERE user_id=?');$q->execute([$after['status'],$after['role'],$after['plan'],$actor['id'],$id]);
   $q=$db->prepare('INSERT INTO jazzbook_user_audit(actor_id,target_id,before_value,after_value,reason) VALUES (?,?,?,?,?)');$q->execute([$actor['id'],$id,json_encode($before,JSON_THROW_ON_ERROR),json_encode($after,JSON_THROW_ON_ERROR),$reason]);
  }
  $db->commit();return managed_user($db,$id);
 }catch(Throwable $e){if($db->inTransaction())$db->rollBack();throw $e;}
}
function usage_summary(PDO $db,?int $userId=null): array {
 $where='started_at>=UTC_TIMESTAMP()-INTERVAL 30 DAY';$args=[];
 if($userId!==null){$where.=' AND user_id=?';$args[]=$userId;}
 $q=$db->prepare('SELECT COUNT(*) sessions,COUNT(DISTINCT user_id) measured_users,COALESCE(SUM(active_seconds),0) active_seconds,COALESCE(SUM(playback_seconds),0) playback_seconds,MAX(last_seen_at) last_seen FROM jazzbook_usage_sessions WHERE '.$where);$q->execute($args);$summary=$q->fetch(PDO::FETCH_ASSOC);
 $where='created_at>=UTC_TIMESTAMP()-INTERVAL 30 DAY';if($userId!==null)$where.=' AND user_id=?';
 $q=$db->prepare('SELECT kind,name,COUNT(*) count,COUNT(DISTINCT user_id) users FROM jazzbook_usage_events WHERE '.$where.' GROUP BY kind,name ORDER BY count DESC,kind,name LIMIT 100');$q->execute($args);$summary['events']=$q->fetchAll(PDO::FETCH_ASSOC);
 foreach(['sessions','measured_users','active_seconds','playback_seconds'] as $key)$summary[$key]=(int)$summary[$key];
 return $summary;
}
function user_management_route(string $action): void {
 if($action==='privacy'){
  $u=user();if(!$u)fail(401,'Sign in with Google first.');if(!user_management_ready(database()))fail(503,'Usage preferences are not available yet.');write_request('PUT');
  if(isset($u['previewAs']))fail(403,'Exit account preview to update usage preferences.');
  $input=body();
  if(array_keys($input)!==['analyticsConsent']||!is_bool($input['analyticsConsent']))fail(422,'Invalid usage preference.');
  if($u['status']!=='active'&&$input['analyticsConsent'])fail(403,'Account access is suspended.');
  $db=database();$q=$db->prepare('SELECT id,google_sub,email FROM jazzbook_users WHERE id=?');$q->execute([$u['id']]);ensure_user_access($db,$q->fetch(PDO::FETCH_ASSOC));
  $q=$db->prepare('UPDATE jazzbook_user_access SET analytics_consent=? WHERE user_id=?');$q->execute([$input['analyticsConsent']?1:0,$u['id']]);answer(['user'=>user()]);
 }
 if($action!=='admin-users')return;
 $actor=require_master_user();$db=database();
 if($_SERVER['REQUEST_METHOD']==='PUT'){write_request('PUT');answer(['user'=>update_user_access($db,$actor,body())]);}
 if($_SERVER['REQUEST_METHOD']!=='GET')fail(405,'Method not allowed.');
 if(isset($_GET['userId'])){
  $id=filter_var($_GET['userId'],FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);if($id===false)fail(422,'Invalid user ID.');$target=managed_user($db,$id);if(!$target)fail(404,'User not found.');
  $q=$db->prepare('SELECT a.id,a.actor_id,a.before_value,a.after_value,a.reason,a.created_at,u.display_name actor_name FROM jazzbook_user_audit a JOIN jazzbook_users u ON u.id=a.actor_id WHERE target_id=? ORDER BY a.id DESC LIMIT 20');$q->execute([$id]);answer(['user'=>$target,'usage'=>usage_summary($db,$id),'audit'=>$q->fetchAll(PDO::FETCH_ASSOC)]);
 }
 $search=bounded_string($_GET['q']??'',160,'user search');$status=$_GET['status']??'all';if(!in_array($status,['all','active','suspended'],true))fail(422,'Invalid status filter.');
 $page=filter_var($_GET['page']??'1',FILTER_VALIDATE_INT,['options'=>['min_range'=>1,'max_range'=>10000]]);if($page===false)fail(422,'Invalid page.');$limit=25;$where=[];$args=[];
 if($search!==''){$where[]="(u.email LIKE ? ESCAPE '!' OR u.display_name LIKE ? ESCAPE '!')";$term='%'.strtr($search,['!'=>'!!','%'=>'!%','_'=>'!_']).'%';$args[]=$term;$args[]=$term;}
 if($status!=='all'){$where[]="COALESCE(a.status,'active')=?";$args[]=$status;}
 $from=' FROM jazzbook_users u LEFT JOIN jazzbook_user_access a ON a.user_id=u.id'.($where?' WHERE '.implode(' AND ',$where):'');
 $q=$db->prepare('SELECT COUNT(*)'.$from);$q->execute($args);$total=(int)$q->fetchColumn();
 $q=$db->prepare('SELECT u.*,a.status,a.role,a.plan,a.analytics_consent,a.revision'.$from.' ORDER BY u.created_at DESC,u.id DESC LIMIT '.$limit.' OFFSET '.(($page-1)*$limit));$q->execute($args);$users=[];
 foreach($q as $row)$users[]=['id'=>(int)$row['id'],'name'=>$row['display_name'],'email'=>$row['email'],'createdAt'=>$row['created_at'],'lastLogin'=>$row['last_login']]+account_access($row,$row,config()??[]);
 $counts=$db->query("SELECT COUNT(*) registered,SUM(COALESCE(a.status,'active')='suspended') suspended,SUM(a.analytics_consent=1) opted_in FROM jazzbook_users u LEFT JOIN jazzbook_user_access a ON a.user_id=u.id")->fetch(PDO::FETCH_ASSOC);
 answer(['users'=>$users,'total'=>$total,'page'=>$page,'pageSize'=>$limit,'counts'=>$counts,'usage'=>usage_summary($db)]);
}
