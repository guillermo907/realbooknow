<?php
declare(strict_types=1);
// cPanel daily cron. This file belongs outside the public document root.
if(PHP_SAPI!=='cli'){http_response_code(404);exit;}
$options=getopt('',['bootstrap:']);$bootstrap=$options['bootstrap']??'';
if(!is_string($bootstrap)||!is_file($bootstrap)||basename($bootstrap)!=='bootstrap.php')throw new RuntimeException('Pass --bootstrap=/absolute/path/to/Jazzbook/api/bootstrap.php');
require $bootstrap;
$db=database();if(!user_management_ready($db))throw new RuntimeException('Import schema 003 first.');
// Session deletion cascades to its event records. No user/library deletion.
$usage=$db->exec('DELETE FROM jazzbook_usage_sessions WHERE started_at<UTC_TIMESTAMP()-INTERVAL 90 DAY');
$audit=$db->exec('DELETE FROM jazzbook_user_audit WHERE created_at<UTC_TIMESTAMP()-INTERVAL 365 DAY');
if((int)$db->query("SELECT value FROM jazzbook_meta WHERE name='schema'")->fetchColumn()>=4)$db->exec('DELETE FROM jazzbook_insight_songs WHERE usage_day<UTC_DATE()-INTERVAL 2 DAY');
echo json_encode(['prunedSessions'=>$usage,'prunedAudit'=>$audit],JSON_THROW_ON_ERROR).PHP_EOL;
