<?php
declare(strict_types=1);
function site_document(array $value=[]): array {if(!isset($value['appearance']))$value['appearance']=['accountTagStyle'=>'photo'];if(is_array($value['appearance']))$value['appearance']+=['roomGradient'=>['strength'=>60,'angle'=>135,'size'=>100],'defaultLanguage'=>'en','aboutUseThemeColors'=>false,'showAllPanelsToggle'=>false,'welcome'=>welcome_defaults(),'languageFlags'=>true,'settingsWallpaper'=>true,'settingsWallpaperOpacity'=>20,'notebook'=>['enabled'=>true,'menus'=>['search']]];return ['harmonyInsights'=>$value['harmonyInsights']??['fewerOptions'=>3,'moreOptions'=>5,'panelGradient'=>false],'playlists'=>$value['playlists']??[],'themes'=>$value['themes']??[],'content'=>$value['content']??[],'hiddenCharts'=>$value['hiddenCharts']??[],'appearance'=>$value['appearance']??['accountTagStyle'=>'photo']];}
function site_seed(): array {$file=dirname(__DIR__).'/data/site.json';return is_file($file)?json_decode(file_get_contents($file),true,64,JSON_THROW_ON_ERROR):[];}
function site_seed_version(): string {$file=dirname(__DIR__).'/data/site.json';return is_file($file)?filemtime($file).':'.filesize($file):'empty';}
function site_row(PDO $db,bool $lock=false): array {$row=$db->query('SELECT revision,payload FROM jazzbook_site WHERE id=1'.($lock?' FOR UPDATE':''))->fetch(PDO::FETCH_ASSOC);$saved=$row?json_decode($row['payload'],true,64,JSON_THROW_ON_ERROR):[];return ['revision'=>$row?(int)$row['revision']:0,'site'=>site_document(array_replace(site_seed(),$saved))];}
function catalog_records(PDO $db): array {$file=dirname(__DIR__).'/data/global-songs.json';$seed=is_file($file)?json_decode(file_get_contents($file),true,64,JSON_THROW_ON_ERROR):['songs'=>[]];$songs=[];foreach($seed['songs']??[] as $s)$songs[$s['id']]=$s;foreach($db->query('SELECT id,payload FROM jazzbook_global_charts') as $r)$songs[$r['id']]=json_decode($r['payload'],true,64,JSON_THROW_ON_ERROR);return $songs;}
function validate_site(array $input,array $catalog): array {
 foreach(array_keys($input) as $key)if(!in_array($key,['playlists','themes','content','hiddenCharts','appearance','harmonyInsights'],true))fail(422,'Unknown site setting.');$out=site_document($input);$out['harmonyInsights']=validate_harmony_recommendation_settings(array_key_exists('harmonyInsights',$input)?$input['harmonyInsights']:$out['harmonyInsights']);
 if(!is_array($out['appearance']))fail(422,'Invalid site appearance.');
 foreach(array_keys($out['appearance']) as $key)if(!in_array($key,['accountTagStyle','navbar','searchStyle','searchUseThemeColors','aboutUseThemeColors','playlistDisplay','playlistSign','defaultLanguage','languageFlags','languageFlagMode','settingsWallpaper','settingsWallpaperOpacity','notebook','roomGradient','showAllPanelsToggle','welcome'],true))fail(422,'Unknown appearance setting.');
 if(!is_bool($out['appearance']['aboutUseThemeColors']))fail(422,'Invalid About theme setting.');
 $showAllPanelsToggle=$out['appearance']['showAllPanelsToggle'];
 if(!is_bool($showAllPanelsToggle))fail(422,'Invalid all-panels toggle setting.');
 $language=array_key_exists('defaultLanguage',$out['appearance'])?$out['appearance']['defaultLanguage']:'en';if(!is_string($language)||!in_array($language,['en','es','fr','de','ja'],true))fail(422,'Invalid default language.');$tag=$out['appearance']['accountTagStyle']??'photo';if(!is_string($tag)||!in_array($tag,['photo','blocks','outline','vinyl'],true))fail(422,'Invalid account tag style.');$search=$out['appearance']['searchStyle']??'classic';if(!is_string($search)||!in_array($search,['classic','poster','staff','vinyl','scope','dots','spectrum'],true))fail(422,'Invalid search style.');$useThemeColors=$out['appearance']['searchUseThemeColors']??false;if(!is_bool($useThemeColors))fail(422,'Invalid search theme-color setting.');$languageFlags=array_key_exists('languageFlags',$out['appearance'])?$out['appearance']['languageFlags']:true;if(!is_bool($languageFlags))fail(422,'Invalid language flags setting.');$flagMode=array_key_exists('languageFlagMode',$out['appearance'])?$out['appearance']['languageFlagMode']:($languageFlags?'dynamic':'globe');if(!is_string($flagMode)||!in_array($flagMode,['always','dynamic','globe'],true))fail(422,'Invalid language icon mode.');$wallpaper=array_key_exists('settingsWallpaper',$out['appearance'])?$out['appearance']['settingsWallpaper']:true;if(!is_bool($wallpaper))fail(422,'Invalid settings wallpaper setting.');$wallpaperOpacity=array_key_exists('settingsWallpaperOpacity',$out['appearance'])?$out['appearance']['settingsWallpaperOpacity']:20;if(!is_int($wallpaperOpacity)||$wallpaperOpacity<0||$wallpaperOpacity>100)fail(422,'Invalid wallpaper opacity.');$notebook=validate_notebook($out['appearance']['notebook']??null);$out['appearance']=['welcome'=>validate_welcome($out['appearance']['welcome']),'roomGradient'=>validate_room_gradient($out['appearance']['roomGradient']??null),'notebook'=>$notebook,'showAllPanelsToggle'=>$showAllPanelsToggle,'defaultLanguage'=>$language,'settingsWallpaper'=>$wallpaper,'settingsWallpaperOpacity'=>$wallpaperOpacity,'languageFlags'=>$languageFlags,'languageFlagMode'=>$flagMode,'aboutUseThemeColors'=>$out['appearance']['aboutUseThemeColors'],'searchUseThemeColors'=>$useThemeColors,'accountTagStyle'=>$tag,'navbar'=>validate_navbar($out['appearance']['navbar']??[]),'searchStyle'=>$search];
 foreach(['playlists'=>1000,'themes'=>5,'hiddenCharts'=>20000] as $key=>$max)if(!is_array($out[$key])||count($out[$key])>$max)fail(422,'Invalid '.$key.'.');
 $hidden=[];foreach($out['hiddenCharts'] as $id){if(!is_string($id)||!isset($catalog[$id]))fail(422,'Unknown hidden chart.');$hidden[$id]=true;}$out['hiddenCharts']=array_keys($hidden);
 $ids=[];foreach($out['playlists'] as &$p){if(!is_array($p))fail(422,'Invalid public playlist.');$id=bounded_string($p['id']??null,100,'public playlist ID',true);if(!preg_match('/^public:[a-zA-Z0-9_-]+$/D',$id)||isset($ids[$id]))fail(422,'Duplicate or invalid public playlist ID.');$ids[$id]=true;$name=bounded_string($p['name']??null,200,'public playlist name',true);$description=bounded_string($p['description']??'',2000,'playlist description');if(!is_array($p['songIds']??null)||count($p['songIds'])>20000)fail(422,'Invalid public playlist songs.');$songs=[];foreach($p['songIds'] as $songId){if(!is_string($songId)||!isset($catalog[$songId]))fail(422,'Public playlists can contain global charts only.');if(!isset($hidden[$songId]))$songs[$songId]=true;}$p=['id'=>$id,'name'=>$name,'description'=>$description,'songIds'=>array_keys($songs),'scope'=>'public'];}unset($p);
 $ids=[];foreach($out['themes'] as &$t){if(!is_array($t)||!in_array($t['id']??'', ['stage','paper','neon','contrast','sepia'],true)||isset($ids[$t['id']]))fail(422,'Invalid stock theme.');$ids[$t['id']]=true;$clean=['id'=>$t['id'],'name'=>bounded_string($t['name']??null,80,'theme name',true),'tag'=>bounded_string($t['tag']??'',200,'theme description')];foreach(['bg','surface','accent','chord','section','highlight','text','muted'] as $k){if(!is_string($t[$k]??null)||!preg_match('/^#[0-9a-fA-F]{6}$/D',$t[$k]))fail(422,'Invalid theme color.');$clean[$k]=$t[$k];}$style=$t['backgroundStyle']??'solid';if(!is_string($style)||!in_array($style,['solid','gradient','vivid-gradient','texture'],true))fail(422,'Invalid default theme background.');$clean['backgroundStyle']=$style;$t=$clean;}unset($t);
 if(!is_array($out['content']))fail(422,'Invalid site content.');$content=[];foreach($out['content'] as $key=>$value){$bounds=['siteTitle'=>32,'tagline'=>200,'announcement'=>2000,'helpText'=>5000,'taglineEs'=>200,'announcementEs'=>2000,'helpTextEs'=>5000,'taglineFr'=>200,'announcementFr'=>2000,'helpTextFr'=>5000,'taglineDe'=>200,'announcementDe'=>2000,'helpTextDe'=>5000];if(!isset($bounds[$key]))fail(422,'Unknown content field.');$content[$key]=bounded_string($value,$bounds[$key],$key);}$out['content']=$content;return $out;
}
function public_site_response(PDO $db): never {$row=site_row($db);unset($row['site']['hiddenCharts']);$etag='"site-'.hash('sha256',$row['revision'].':'.site_seed_version()).'"';header('ETag: '.$etag);header('Cache-Control: public, max-age=0, must-revalidate');if(($_SERVER['HTTP_IF_NONE_MATCH']??'')===$etag){http_response_code(304);exit;}answer($row);}

function validate_navbar(mixed $input): array {
 if(!is_array($input))fail(422,'Invalid navbar settings.');
 $defaults=['floating'=>false,'height'=>48,'pattern'=>'none','patternOpacity'=>6,'applyToMixerHeaders'=>true,'customColors'=>false,'themeIntensity'=>'regular','background'=>'#192522','foreground'=>'#eeeae0','accent'=>'#64cba0'];
 foreach(array_keys($input) as $key)if(!array_key_exists($key,$defaults))fail(422,'Unknown navbar setting.');
 $v=array_replace($defaults,$input);
 foreach(['floating','applyToMixerHeaders','customColors'] as $key)if(!is_bool($v[$key]))fail(422,'Invalid navbar toggle.');
 foreach(['height'=>[44,76],'patternOpacity'=>[2,16]] as $key=>$range)if(!is_int($v[$key])||$v[$key]<$range[0]||$v[$key]>$range[1])fail(422,'Invalid navbar range.');
 if(!in_array($v['themeIntensity'],['regular','balanced','vivid'],true))fail(422,'Invalid navbar color intensity.');
 if(!is_string($v['pattern'])||!in_array($v['pattern'],['none','waves','dots','arcs'],true))fail(422,'Invalid navbar figure.');
 foreach(['background','foreground','accent'] as $key)if(!is_string($v[$key])||!preg_match('/^#[0-9a-fA-F]{6}$/D',$v[$key]))fail(422,'Invalid navbar color.');
 return $v;
}


function validate_notebook(mixed $value): array {
 if($value===null)return ['enabled'=>true,'menus'=>['search']];
 if(!is_array($value)||array_diff(array_keys($value),['enabled','menus']))fail(422,'Invalid notebook settings.');
 $enabled=array_key_exists('enabled',$value)?$value['enabled']:true;$menus=array_key_exists('menus',$value)?$value['menus']:['search'];
 $allowed=['search','settings','mixer','account','import','export','editor','admin','help','actions','organize'];
 if(!is_bool($enabled)||!is_array($menus)||!array_is_list($menus)||count($menus)>count($allowed))fail(422,'Invalid notebook settings.');
 foreach($menus as $menu)if(!is_string($menu)||!in_array($menu,$allowed,true))fail(422,'Invalid notebook menu.');
 return ['enabled'=>$enabled,'menus'=>array_values(array_filter($allowed,static fn($menu)=>in_array($menu,$menus,true)))];
}
function protect_notebook_settings(array $input,array $current,bool $master): array {
 $saved=validate_notebook($current['appearance']['notebook']??null);
 if(array_key_exists('appearance',$input)&&!is_array($input['appearance']))return $input;
 if(array_key_exists('notebook',$input['appearance']??[])){
  $next=validate_notebook($input['appearance']['notebook']);
  if(!$master&&$next!==$saved)fail(403,'Only the master administrator can change notebook styling.');
 }else{$input['appearance']['notebook']=$saved;}
 return $input;
}

// Public presentation only, never subscription access or musical ranking.
function validate_harmony_recommendation_settings(mixed $value): array {
 if(!is_array($value)||array_diff(array_keys($value),['fewerOptions','moreOptions','panelGradient','gradient']))fail(422,'Invalid Insights recommendation settings.');
 $out=array_replace(['fewerOptions'=>3,'moreOptions'=>5,'panelGradient'=>false],$value);
 foreach(['fewerOptions','moreOptions'] as $key)if(!is_int($out[$key])||$out[$key]<1||$out[$key]>20)fail(422,'Insights suggestion counts must be integers from 1 to 20.');
 if(array_key_exists('gradient',$out)){
  $gradient=$out['gradient'];
  if(!is_array($gradient)||count($gradient)!==2||!is_bool($gradient['useTheme']??null)
    ||!is_array($gradient['colors']??null)||!array_is_list($gradient['colors'])||count($gradient['colors'])!==3)
   fail(422,'Invalid Harmonizer gradient setting.');
  foreach($gradient['colors'] as $color)if(!is_string($color)||!preg_match('/^#[a-f0-9]{6}$/iD',$color))fail(422,'Invalid Harmonizer gradient setting.');
  $out['gradient']=['useTheme'=>$gradient['useTheme'],'colors'=>$gradient['colors']];
 }
 if(!is_bool($out['panelGradient']))fail(422,'Invalid Harmonizer gradient setting.');
 if($out['moreOptions']<$out['fewerOptions'])fail(422,'More options must show at least as many suggestions as Fewer options.');
 return $out;
}
function protect_harmony_recommendation_settings(array $input,array $current,bool $master): array {
 $saved=validate_harmony_recommendation_settings($current['harmonyInsights']??['fewerOptions'=>3,'moreOptions'=>5]);
 if(array_key_exists('harmonyInsights',$input)){
  $next=validate_harmony_recommendation_settings($input['harmonyInsights']);
  if(!isset($next['gradient'])&&isset($saved['gradient']))$next['gradient']=$saved['gradient'];
  if(!array_key_exists('panelGradient',$input['harmonyInsights']))$next['panelGradient']=$saved['panelGradient'];
  if(!$master&&$next!==$saved)fail(403,'Only the master administrator can change Insights settings.');
  $input['harmonyInsights']=$next;
 }else{$input['harmonyInsights']=$saved;}
 return $input;
}

function validate_room_gradient(mixed $value): array {
 $defaults=['strength'=>60,'angle'=>135,'size'=>100];
 if($value===null)return $defaults;
 if(!is_array($value)||array_diff(array_keys($value),array_keys($defaults)))fail(422,'Invalid background gradient settings.');
 $out=array_replace($defaults,$value);
 foreach(['strength'=>[0,100],'angle'=>[0,360],'size'=>[50,200]] as $key=>$range)if(!is_int($out[$key])||$out[$key]<$range[0]||$out[$key]>$range[1])fail(422,'Invalid background gradient value.');
 return $out;
}
function protect_room_gradient_settings(array $input,array $current,bool $master): array {
 $saved=validate_room_gradient($current['appearance']['roomGradient']??null);
 if(array_key_exists('appearance',$input)&&!is_array($input['appearance']))return $input;
 if(array_key_exists('roomGradient',$input['appearance']??[])){
  $next=validate_room_gradient($input['appearance']['roomGradient']);
  if(!$master&&$next!==$saved)fail(403,'Only the master administrator can change the background gradient.');
 }else{$input['appearance']['roomGradient']=$saved;}
 return $input;
}

function welcome_defaults(): array {
 return ['enabled'=>true,'frequency'=>'once','audience'=>'guests','entry'=>'home'];
}
function validate_welcome($raw): array {
 $defaults=welcome_defaults();
 if(!is_array($raw)||array_diff_key($raw,$defaults))fail(422,'Invalid welcome settings.');
 $v=$raw+$defaults;
 if(!is_bool($v['enabled'])||!in_array($v['frequency'],['once','session','always'],true)
   ||!in_array($v['audience'],['guests','members','all'],true)
   ||!in_array($v['entry'],['home','songs','both'],true))fail(422,'Invalid welcome settings.');
 return array_replace($defaults,$v);
}
function protect_welcome(array $input,array $current,bool $master): array {
 if(array_key_exists('appearance',$input)&&!is_array($input['appearance']))return $input;
 $saved=validate_welcome($current['appearance']['welcome']??welcome_defaults());
 $next=array_key_exists('welcome',$input['appearance']??[])?validate_welcome($input['appearance']['welcome']):$saved;
 if(!$master&&$next!==$saved)fail(403,'Only the master administrator can change welcome settings.');
 $input['appearance']['welcome']=$next;
 return $input;
}
function protect_all_panels_toggle(array $input,array $current,bool $master): array {
 if(array_key_exists('appearance',$input)&&!is_array($input['appearance']))return $input;
 $saved=$current['appearance']['showAllPanelsToggle']??false;
 if(!array_key_exists('showAllPanelsToggle',$input['appearance']??[])){
  $input['appearance']['showAllPanelsToggle']=$saved;
 }elseif(!$master&&$input['appearance']['showAllPanelsToggle']!==$saved){
  fail(403,'Only the master administrator can change the all-panels toggle.');
 }
 return $input;
}

function protect_navbar_intensity(array $input,array $current,bool $master): array {
 if(array_key_exists('appearance',$input)&&!is_array($input['appearance']))return $input;
 $saved=validate_navbar($current['appearance']['navbar']??[]);
 $next=$input['appearance']['navbar']??[];
 if(!is_array($next))fail(422,'Invalid navbar settings.');
 $next+=['themeIntensity'=>$saved['themeIntensity'],'customColors'=>$saved['customColors']];
 if(!$master&&($next['themeIntensity']!==$saved['themeIntensity']||
    ($saved['themeIntensity']!=='regular'&&$next['customColors']!==$saved['customColors'])))
  fail(403,'Only the master administrator can change the navbar color intensity.');
 $input['appearance']['navbar']=$next;
 return $input;
}

function protect_about_theme(array $input,array $current,bool $master): array {
 if(array_key_exists('appearance',$input)&&!is_array($input['appearance']))return $input;
 $saved=$current['appearance']['aboutUseThemeColors']??false;
 if(!array_key_exists('aboutUseThemeColors',$input['appearance']??[])){
  $input['appearance']['aboutUseThemeColors']=$saved;
 }elseif(!$master&&$input['appearance']['aboutUseThemeColors']!==$saved){
  fail(403,'Only the master administrator can change the About theme.');
 }
 return $input;
}
