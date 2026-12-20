<?php
declare(strict_types=1);
// Real SQLite transactions with a deliberately small MySQL-syntax adapter.
// MySQL/MariaDB execution is a separate deployment check, not claimed here.
class ApiError extends RuntimeException {public function __construct(public int $status,string $message){parent::__construct($message);}}
class JsonResponse extends RuntimeException {public function __construct(public array $value){parent::__construct('response');}}
function fail(int $status,string $message): never {throw new ApiError($status,$message);}
function answer(array $value,int $status=200): never {throw new JsonResponse($value);}
function config(): array {return ['stripe_secret_key'=>'sk_test_fixture','stripe_test_user_ids'=>$GLOBALS['testMembers']??[],'master_admin_subject'=>'owner-sub','admin_emails'=>['moderator@example.com']];}
function bounded_string(mixed $v,int $max,string $name,bool $required=false): string {if(!is_string($v)||strlen($v)>$max||($required&&trim($v)===''))fail(422,'Invalid '.$name.'.');return $v;}
class TestDB extends PDO {
 public function __construct(){parent::__construct('sqlite::memory:');$this->setAttribute(PDO::ATTR_ERRMODE,PDO::ERRMODE_EXCEPTION);$this->exec('PRAGMA foreign_keys=ON');}
 public function query(string $query,?int $fetchMode=null,mixed ...$args): PDOStatement|false {
  if(str_starts_with($query,'SELECT UTC_DATE() usage_day'))$query="SELECT date('now') usage_day,CAST(strftime('%s',date('now','+1 day')) AS INTEGER) expires_at";
  return $fetchMode===null?parent::query($query):parent::query($query,$fetchMode,...$args);
 }
 public function prepare(string $query,array $options=[]): PDOStatement|false {
  $query=str_replace(' FOR UPDATE','',$query);
  $query=str_replace('INSERT IGNORE','INSERT OR IGNORE',$query);
  $query=str_replace('ON DUPLICATE KEY UPDATE email=VALUES(email),display_name=VALUES(display_name),last_login=CURRENT_TIMESTAMP','ON CONFLICT(google_sub) DO UPDATE SET email=excluded.email,display_name=excluded.display_name,last_login=CURRENT_TIMESTAMP',$query);
  $query=str_replace(['TIMESTAMPDIFF(SECOND,started_at,UTC_TIMESTAMP())','TIMESTAMPDIFF(SECOND,last_seen_at,UTC_TIMESTAMP())'],["(strftime('%s','now')-strftime('%s',started_at))","(strftime('%s','now')-strftime('%s',last_seen_at))"],$query);
  foreach([1,30,90,365] as $days)$query=str_replace('UTC_TIMESTAMP()-INTERVAL '.$days.' DAY',"datetime('now','-".$days." day')",$query);
  return parent::prepare(str_replace('UTC_TIMESTAMP()','CURRENT_TIMESTAMP',$query),$options);
 }
}
$db=new TestDB();function database(): PDO {return $GLOBALS['db'];}
$db->exec("CREATE TABLE jazzbook_meta(name TEXT PRIMARY KEY,value INTEGER);INSERT INTO jazzbook_meta VALUES('schema',3);
CREATE TABLE jazzbook_users(id INTEGER PRIMARY KEY AUTOINCREMENT,google_sub TEXT NOT NULL UNIQUE,email TEXT NOT NULL,display_name TEXT NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP,last_login TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE jazzbook_user_access(user_id INTEGER PRIMARY KEY REFERENCES jazzbook_users(id),status TEXT NOT NULL DEFAULT 'active',role TEXT NOT NULL DEFAULT 'member',plan TEXT NOT NULL DEFAULT 'free',analytics_consent INTEGER DEFAULT NULL,revision INTEGER DEFAULT 0,updated_by INTEGER,updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE jazzbook_usage_sessions(id TEXT PRIMARY KEY,user_id INTEGER REFERENCES jazzbook_users(id),started_at TEXT DEFAULT CURRENT_TIMESTAMP,last_seen_at TEXT DEFAULT CURRENT_TIMESTAMP,sequence_no INTEGER DEFAULT 0,active_seconds INTEGER DEFAULT 0,playback_seconds INTEGER DEFAULT 0,event_count INTEGER DEFAULT 0);
CREATE TABLE jazzbook_usage_events(id INTEGER PRIMARY KEY AUTOINCREMENT,event_key TEXT,session_id TEXT REFERENCES jazzbook_usage_sessions(id) ON DELETE CASCADE,user_id INTEGER REFERENCES jazzbook_users(id),kind TEXT,name TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,UNIQUE(user_id,event_key));
CREATE TABLE jazzbook_user_audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor_id INTEGER REFERENCES jazzbook_users(id),target_id INTEGER REFERENCES jazzbook_users(id),before_value TEXT,after_value TEXT,reason TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP);");
require __DIR__.'/../../server/api/master-admin.php';require __DIR__.'/../../server/api/users.php';require __DIR__.'/../../server/api/usage.php';
$currentId=null;
function user(): ?array {return $GLOBALS['currentId']?managed_user(database(),$GLOBALS['currentId']):null;}
function require_user(bool $admin=false): array {$u=user();if(!$u)fail(401,'Sign in with Google first.');if($u['status']!=='active')fail(403,'Account access is suspended.');if($admin&&!$u['admin'])fail(403,'Administrator required.');return $u;}
function write_request(string $method): void {if($_SERVER['REQUEST_METHOD']!==$method)fail(405,'Method rejected.');}
function body(): array {return $GLOBALS['input'];}
$checks=0;
function check(bool $condition,string $message): void {if(!$condition)throw new RuntimeException($message);$GLOBALS['checks']++;}
function rejects(callable $fn,int $status): void {try{$fn();throw new RuntimeException('Expected '.$status);}catch(ApiError $e){check($e->status===$status,'Wrong status '.$e->status.': '.$e->getMessage());}}
function response(callable $fn): array {try{$fn();throw new RuntimeException('No response');}catch(JsonResponse $r){return $r->value;}}
$owner=register_google_user($db,'owner-sub','owner@example.com','Owner');$moderator=register_google_user($db,'moderator-sub','moderator@example.com','Moderator');$member=register_google_user($db,'member-sub','member@example.com','Member');
check(register_google_user($db,'member-sub','new@example.com','Renamed')===$member,'Google subject must remain stable after email changes');
check((int)$db->query('SELECT COUNT(*) FROM jazzbook_users')->fetchColumn()===3,'Repeated login created another user');
check(managed_user($db,$member)['analyticsConsent']===null,'Usage must start unchosen');
$currentId=$member;$_SERVER['REQUEST_METHOD']='GET';$_GET=[];rejects(fn()=>user_management_route('admin-users'),403);
$currentId=null;rejects(fn()=>user_management_route('admin-users'),401);
$currentId=$moderator;check(user()['admin']===true,'Configured moderator lost initial role');rejects(fn()=>user_management_route('admin-users'),403);
$currentId=$owner;$actor=user();check($actor['masterAdmin']&&$actor['plan']==='pro','Owner privileges missing');
$change=['userId'=>$moderator,'revision'=>0,'status'=>'active','role'=>'member','plan'=>'pro','reason'=>'Manual test'];
$updated=update_user_access($db,$actor,$change);check(!$updated['admin']&&$updated['plan']==='pro','Role/plan change not effective');
$currentId=$moderator;check(!user()['admin'],'Existing session retained revoked administrator role');rejects(fn()=>require_user(true),403);
$currentId=$owner;rejects(fn()=>update_user_access($db,$actor,$change),409);check((int)$db->query('SELECT COUNT(*) FROM jazzbook_user_audit')->fetchColumn()===1,'Conflict wrote an audit/change');
rejects(fn()=>update_user_access($db,$actor,array_replace($change,['userId'=>$owner])),403);
rejects(fn()=>update_user_access($db,$actor,array_replace($change,['role'=>'master'])),422);
rejects(fn()=>update_user_access($db,$actor,array_replace($change,['email'=>'attacker@example.com'])),422);
$_GET=['q'=>"%' OR 1=1 --"];$list=response(fn()=>user_management_route('admin-users'));check($list['total']===0,'Search wildcard escaping failed');
$_GET=['page'=>'1'];$list=response(fn()=>user_management_route('admin-users'));check($list['total']===3&&count($list['users'])===3,'Registered users missing');
$_GET=['userId'=>(string)$moderator];$detail=response(fn()=>user_management_route('admin-users'));check(count($detail['audit'])===1,'Audit not exposed to owner');
$session='11111111-1111-4111-8111-111111111111';$event='22222222-2222-4222-8222-222222222222';
$batch=['sessionId'=>$session,'sequence'=>1,'activeSeconds'=>30,'playbackSeconds'=>15,'events'=>[['id'=>$event,'kind'=>'pro_impression','name'=>'account-pro']]];
$person=managed_user($db,$member);rejects(fn()=>ingest_usage($db,$person,$batch),403);check((int)$db->query('SELECT COUNT(*) FROM jazzbook_usage_sessions')->fetchColumn()===0,'Denied consent wrote a session');
$db->exec('UPDATE jazzbook_user_access SET analytics_consent=1 WHERE user_id='.$member);ingest_usage($db,$person,$batch);ingest_usage($db,$person,$batch);check((int)$db->query('SELECT COUNT(*) FROM jazzbook_usage_events')->fetchColumn()===1,'Retry duplicated an impression');
$next=array_replace($batch,['sequence'=>2,'activeSeconds'=>500,'playbackSeconds'=>500]);ingest_usage($db,$person,$next);$row=$db->query('SELECT * FROM jazzbook_usage_sessions')->fetch(PDO::FETCH_ASSOC);check((int)$row['active_seconds']<=36&&(int)$row['playback_seconds']<=36,'Client invented excessive usage time');
$other=managed_user($db,$moderator);$db->exec('UPDATE jazzbook_user_access SET analytics_consent=1 WHERE user_id='.$moderator);rejects(fn()=>ingest_usage($db,$other,array_replace($batch,['sequence'=>3])),403);
$bad=$batch;$bad['events'][0]['name']='contains private chart text';rejects(fn()=>ingest_usage($db,$person,$bad),422);
rejects(fn()=>ingest_usage($db,$person,$batch+['userId'=>$owner]),422);
$bad=$batch;$bad['events'][0]['kind']='feature';$bad['events'][0]['name']='arbitrary';rejects(fn()=>ingest_usage($db,$person,$bad),422);
$state=update_user_access($db,$actor,['userId'=>$member,'revision'=>0,'status'=>'suspended','role'=>'member','plan'=>'free','reason'=>'Suspend test']);$currentId=$member;rejects(fn()=>require_user(),403);register_google_user($db,'member-sub','new@example.com','Renamed');check(managed_user($db,$member)['status']==='suspended','Signing in must not remove suspension');rejects(fn()=>ingest_usage($db,$person,array_replace($batch,['sequence'=>3])),403);
$_SERVER['REQUEST_METHOD']='PUT';$GLOBALS['input']=['analyticsConsent'=>false];response(fn()=>user_management_route('privacy'));check(managed_user($db,$member)['analyticsConsent']===false,'Suspended users must be able to withdraw consent');$GLOBALS['input']=['analyticsConsent'=>true];rejects(fn()=>user_management_route('privacy'),403);
$currentId=$owner;update_user_access($db,$actor,['userId'=>$member,'revision'=>$state['accessRevision'],'status'=>'active','role'=>'member','plan'=>'free','reason'=>'Restore']);$currentId=$member;check(require_user()['status']==='active','Restoration failed');
$_SERVER['REQUEST_METHOD']='PUT';$GLOBALS['input']=['analyticsConsent'=>false];response(fn()=>user_management_route('privacy'));rejects(fn()=>ingest_usage($db,$person,array_replace($batch,['sequence'=>3])),403);
$currentId=$owner;$usage=usage_summary($db);check($usage['sessions']===1&&$usage['events'][0]['kind']==='pro_impression','Usage summary failed');
require __DIR__.'/../../server/api/subscriptions.php';
$db->exec("UPDATE jazzbook_meta SET value=4 WHERE name='schema';CREATE TABLE jazzbook_subscriptions(id INTEGER PRIMARY KEY,revision INTEGER DEFAULT 0,free_daily INTEGER DEFAULT 1,pro_daily INTEGER DEFAULT -1,updated_by INTEGER);INSERT INTO jazzbook_subscriptions(id) VALUES(1);CREATE TABLE jazzbook_insight_songs(user_id INTEGER,usage_day TEXT,song_key TEXT,created_at TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,usage_day,song_key));");
$keyA=['songKey'=>str_repeat('a',64)];$keyB=['songKey'=>str_repeat('b',64)];$person=managed_user($db,$member);
$grant=claim_insight_song($db,$person,$keyA);check($grant['allowed']&&$grant['used']===1&&$grant['remaining']===0,'Free first song unavailable');
check(claim_insight_song($db,$person,$keyA)['allowed'],'Reopening consumed another slot');check(!claim_insight_song($db,$person,$keyB)['allowed'],'Free second song exceeded quota');
check((int)$db->query('SELECT COUNT(*) FROM jazzbook_insight_songs')->fetchColumn()===1,'Duplicate grant rows');
check(claim_insight_song($db,$actor,$keyB)['allowed'],'Master should remain unlimited');
rejects(fn()=>save_subscription_policy($db,['revision'=>0,'freeDaily'=>2,'proDaily'=>10],$person),403);
$policy=save_subscription_policy($db,['revision'=>0,'freeDaily'=>2,'proDaily'=>10],$actor);check($policy['freeDaily']===2&&$policy['proDaily']===10,'Limits not saved');
rejects(fn()=>save_subscription_policy($db,['revision'=>0,'freeDaily'=>5,'proDaily'=>-1],$actor),409);
rejects(fn()=>save_subscription_policy($db,['revision'=>1,'freeDaily'=>-2,'proDaily'=>-1],$actor),422);
check(claim_insight_song($db,$person,$keyB)['allowed'],'Raised limit did not take effect');
$policy=save_subscription_policy($db,['revision'=>1,'freeDaily'=>0,'proDaily'=>10],$actor);check(!claim_insight_song($db,$person,$keyA)['allowed'],'Disabled tier retained access');
$policy=save_subscription_policy($db,['revision'=>2,'freeDaily'=>1,'proDaily'=>10],$actor);
[$today,$weekStart,$reset,$period]=insight_window('free');
check($grant['period']==='week'&&$grant['expiresAt']===$reset,'Free quota must reset at the UTC week boundary');
$db->exec("UPDATE jazzbook_insight_songs SET usage_day=date('now','-7 days')");
check(claim_insight_song($db,$person,$keyB)['allowed'],'UTC week rollover did not reset quota');
$db->exec("UPDATE jazzbook_user_access SET plan='pro' WHERE user_id=".$member);
for($i=0;$i<9;$i++)check(claim_insight_song($db,$person,['songKey'=>hash('sha256',(string)$i)])['allowed'],'Pro daily song missing');
check(!claim_insight_song($db,$person,['songKey'=>hash('sha256','eleventh')])['allowed'],'Pro limit exceeded');
$db->exec("UPDATE jazzbook_user_access SET plan='unlimited' WHERE user_id=".$member);check(claim_insight_song($db,$person,['songKey'=>hash('sha256','eleventh')])['allowed'],'Unlimited tier blocked');
$db->exec("UPDATE jazzbook_user_access SET status='suspended' WHERE user_id=".$member);rejects(fn()=>claim_insight_song($db,$person,$keyA),403);
rejects(fn()=>claim_insight_song($db,$actor,['songKey'=>'invalid']),422);
$db->exec("UPDATE jazzbook_meta SET value=5 WHERE name='schema';
 CREATE TABLE jazzbook_plan_catalog(id INTEGER PRIMARY KEY,revision INTEGER,payload TEXT);
 CREATE TABLE jazzbook_billing(user_id INTEGER,live_mode INTEGER,tier TEXT,status TEXT,period_end INTEGER,PRIMARY KEY(user_id,live_mode));");
$db->exec("UPDATE jazzbook_user_access SET status='active',plan='free' WHERE user_id=".$member);
$catalog=plan_catalog($db);
$catalog['plans']['pro']['price']=11900;
$catalog['plans']['premium']['price']=19900;
$catalog['plans']['free']['follow']=false;
$saved=save_plan_catalog($db,$catalog);
check($saved['revision']===1&&$saved['plans']['pro']['price']===11900,'Plan prices and limits did not round trip');
rejects(fn()=>save_plan_catalog($db,$catalog),409);
$saved['descriptions']['lifetime_core']['es']='Descripción publicada de Lifetime Core';
$saved['descriptions']['pro']['en']='Updated Pro description';
$updated=save_plan_catalog($db,$saved);
check($updated['descriptions']['lifetime_core']['es']==='Descripción publicada de Lifetime Core','Lifetime description was not saved');
check($updated['descriptions']['pro']['en']==='Updated Pro description'&&$updated['plans']['pro']['price']===11900,'Description edit changed plan price');
rejects(fn()=>save_plan_catalog($db,$saved),409);
$free=claim_insight_song($db,$person,$keyB);
check($free['allowed']&&$free['level']==='beginner'&&$free['follow']===false,'Free plan access was not enforced');
$db->prepare('INSERT INTO jazzbook_billing VALUES (?,0,?,?,?)')->execute([$member,'premium','active',time()+3600]);
check(!claim_insight_song($db,$person,$keyA)['allowed'],'An unauthorized test subscription granted Insights');
$testMembers=[$member];
$paid=claim_insight_song($db,$person,$keyA);
check($paid['allowed']&&$paid['limit']===-1&&$paid['level']==='advanced','Paid Premium did not activate');
$testMembers=[];
check(!claim_insight_song($db,$person,$keyA)['allowed'],'Revoking test access left Insights unlocked');
$testMembers=[$member];
$db->exec("UPDATE jazzbook_billing SET status='past_due'");
check(!claim_insight_song($db,$person,$keyA)['allowed'],'Past-due membership did not fall back to Free');
$_SESSION=[];
$preview=array_replace($actor,['previewAs'=>'free','plan'=>'free','masterAdmin'=>false]);
$previewFirst=claim_insight_song($db,$preview,$keyA);
check($previewFirst['allowed']&&$previewFirst['remaining']===0,'Free preview did not use its own quota');
check(!claim_insight_song($db,$preview,$keyB)['allowed'],'Preview exceeded the Free quota');
check(claim_insight_song($db,$actor,$keyB)['allowed'],'Preview changed the actual owner entitlement');
echo json_encode(['checks' =>$checks,'database'=>'SQLite with explicit MySQL dialect adapter'],JSON_THROW_ON_ERROR).PHP_EOL;
