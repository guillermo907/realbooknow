<?php
declare(strict_types=1);
require __DIR__.'/api/bootstrap.php';
require __DIR__.'/api/site.php';
require __DIR__.'/api/song-pages.php';
require __DIR__.'/api/chart-directory.php';
$base=dirname($_SERVER['SCRIPT_NAME']);
if($base==='/')$base='';
$path=substr(parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH),strlen($base));
if(str_starts_with($path,'/songs/') && str_ends_with($path,'/'))$path=substr($path,0,-1);
if(!preg_match('~^/(?:songs/[a-z0-9-]+|charts(?:/[1-9][0-9]{0,3})?/?|sitemap\.xml|(?:en|es|fr|de|ja)/?)?$~D',$path)){http_response_code(404);exit;}
try{song_response(public_charts(config()?database():null),$path,$base);}
catch(Throwable $e){error_log('Song page unavailable: '.$e->getMessage());http_response_code(503);exit('Catalog unavailable');}
