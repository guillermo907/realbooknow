<?php
declare(strict_types=1);

function song_slug(array $song): string {
    static $seed;
    $seed ??= is_file(dirname(__DIR__).'/data/song-slugs.json')
        ? json_decode(file_get_contents(dirname(__DIR__).'/data/song-slugs.json'),true,8,JSON_THROW_ON_ERROR) : [];
    if(isset($seed[$song['id']]))return $seed[$song['id']];
    if(preg_match('/^[a-z0-9-]+$/D',$song['slug']??''))return $song['slug'];
    $stem=trim(substr(preg_replace('/[^a-z0-9]+/','-',strtolower($song['title'])),0,100),'-');
    return ($stem?:'chart').'--'.substr(hash('sha256',$song['id']),0,16);
}

// High-demand standards listed first in the sitemap so a new domain spends
// its early crawl budget on pages people actually search for, instead of
// whatever sorts first alphabetically. Slugs verified against the live
// catalog 2026-12-23; unknown slugs are simply skipped.
const SITEMAP_TOP_SLUGS=[
    'blue-bossa','autumn-leaves','all-the-things-you-are','fly-me-to-the-moon','misty',
    'so-what','take-the-a-train','summertime','my-funny-valentine','girl-from-ipanema-the',
    'blue-in-green','take-five','caravan','night-and-day','all-of-me',
    'what-is-this-thing-called-love','body-and-soul','stella-by-starlight','there-will-never-be-another-you','have-you-met-miss-jones',
    'on-green-dolphin-street','satin-doll','in-a-sentimental-mood','round-midnight','dont-get-around-much-anymore',
    'four','in-your-own-sweet-way','my-romance','tenderly','how-high-the-moon',
    'just-friends','confirmation','joy-spring','evidence','cantaloupe-island',
    'moanin','im-a-fool-to-want-you','freddie-freeloader','equinox','502-blues',
    'a-night-in-tunisia','a-foggy-day','cherokee','i-got-rhythm','exactly-like-you',
    'if-i-were-a-bell','well-you-neednt','oleo','anthropology','donna-lee',
    'yardbird-suite','billies-bounce','blues-for-alice','au-privave','ornithology',
    'scrapple-from-the-apple','pent-up-house','groovin-high','salt-peanuts','hot-house',
    'shaw-nuff','ko-ko','con-alma','manteca','tin-tin-deo',
    'a-child-is-born','waltz-for-debby','my-favorite-things','impressions','footprints',
    'maiden-voyage','dolphin-dance','inner-urge','song-for-my-father','speak-no-evil',
    'witch-hunt','juju','infant-eyes','naima','central-park-west',
    'black-nile','passion-dance','unit-seven','sister-sadie','st-thomas',
    'you-stepped-out-of-a-dream','like-someone-in-love','it-could-happen-to-you','they-cant-take-that-away-from-me','my-shining-hour',
    'come-rain-or-come-shine','embraceable-you','love-for-sale','easy-to-love','i-get-a-kick-out-of-you',
    'but-not-for-me','a-fine-romance','long-ago-and-far-away','yesterdays','smoke-gets-in-your-eyes',
    'bewitched','blue-moon','lullaby-of-birdland','georgia-on-my-mind','alice-in-wonderland',
    'someday-my-prince-will-come','moonlight-in-vermont','autumn-in-new-york','april-in-paris','wave',
    'desafinado','once-i-loved','how-insensitive','one-note-samba','dindi',
];
// Seed charts carry no updated date; their pages last changed materially
// when the enriched harmonic content shipped. DB charts use their real
// jazzbook_global_charts.updated_at instead.
const SITEMAP_SEED_LASTMOD='2026-12-17';

// Alternate-chart variants get slugs like autumn-leaves-dgm-105--374fd06f…
// or lately--263ba551…. Return the clean stem, or null for a clean slug.
function variant_clean_slug(string $slug): ?string {
    if(preg_match('/^(.+?)-dgm-\d+--[0-9a-f]+$/D',$slug,$m))return $m[1];
    if(preg_match('/^(.+?)--[0-9a-f]+$/D',$slug,$m))return $m[1];
    if(preg_match('/^(.+?)-dgm-\d+$/D',$slug,$m))return $m[1];
    return null;
}

// A variant is a duplicate only when the clean version also exists; many
// hash slugs are the only copy of a song and must stay indexable.
function canonical_slug(array $song,array $slugSet): string {
    $clean=variant_clean_slug($song['slug']);
    return $clean!==null&&isset($slugSet[$clean])?$clean:$song['slug'];
}

function is_lab_original(array $song): bool {
    return ($song['composer']??'')==='JazzCoda Lab';
}

// Sitemap song order: top standards, then the rest alphabetically, Lab
// originals last; duplicates of a clean slug are left out entirely.
function sitemap_songs(array $songs): array {
    $slugSet=array_flip(array_column($songs,'slug'));
    $top=array_flip(SITEMAP_TOP_SLUGS);
    $listed=array_filter($songs,fn($song)=>canonical_slug($song,$slugSet)===$song['slug']);
    usort($listed,function($a,$b)use($top){
        $rankA=$top[$a['slug']]??null;$rankB=$top[$b['slug']]??null;
        if($rankA!==null||$rankB!==null)return ($rankA??PHP_INT_MAX)<=>($rankB??PHP_INT_MAX);
        $labA=is_lab_original($a);$labB=is_lab_original($b);
        if($labA!==$labB)return $labA<=>$labB;
        return strcmp($a['slug'],$b['slug']);
    });
    return array_values($listed);
}

function public_charts(?PDO $db): array {
    if($db){
        $songs=catalog_records($db);
        $hidden=site_row($db)['site']['hiddenCharts'];
        foreach($db->query('SELECT id,updated_at FROM jazzbook_global_charts') as $row){
            if(isset($songs[$row['id']]))$songs[$row['id']]['_updated']=$row['updated_at'];
        }
    }else{
        $seed=json_decode(file_get_contents(dirname(__DIR__).'/data/global-songs.json'),true,64,JSON_THROW_ON_ERROR);
        $songs=array_column($seed['songs'],null,'id');
        $hidden=site_seed()['hiddenCharts']??[];
    }
    foreach($hidden as $id)unset($songs[$id]);
    foreach($songs as &$song)$song['slug']=song_slug($song);
    return $songs;
}

function chart_text(string $raw): string {
    // Strip layout codes and annotations, retaining written repeats and alternate changes.
    $text=preg_replace(['/<[^>]*>/','/T(?:12|[2-9][248])|\*[ABCDVi]|N[0-3]|[SQYU]|[sl](?=[A-G])/','/[\[\]{}Z|]+/','/[\s,]+/'],[' ','',' | ',' '],$raw);
    return trim(strtr($text,['^'=>'maj','-'=>'m','h7'=>'m7b5','o7'=>'dim7',' x '=>' % ',' n '=>' N.C. ']),' |');
}

function chart_title_parts(string $title): array {
    $name=trim(preg_replace('/\s*\(DGM\)(?:\s+\d+\b)?/i','',$title,-1,$alternate));
    $name=preg_replace('/^(.+),\s+(The|An|A)$/i','$2 $1',$name);
    return [$name!==''?$name:$title,$alternate>0];
}

function composer_name(string $composer): string {
    // The catalog stores "Surname Firstname"; present it in reading order.
    $parts=preg_split('/\s+/',$composer);
    if(count($parts)===2&&!in_array($composer,['JazzCoda Lab'],true))return $parts[1].' '.$parts[0];
    return $composer;
}

function chart_key_name(string $key): string {
    if(preg_match('/^([A-G])([b#]?)(-?)$/D',$key,$parts)){
        return $parts[1].strtr($parts[2],['b'=>'♭','#'=>'♯']).($parts[3]==='-'?' minor':' major');
    }
    return $key;
}

function chart_context(array $song): string {
    return implode(' · ',array_filter([composer_name($song['composer']??''),chart_key_name($song['key']??''),$song['style']??'']));
}

// Crawlable harmonic content generated at build time by scripts/song-seo.mjs
// from the app's own harmonizer. Songs without an entry (e.g. published from
// the admin after the build) still get the intro paragraph.
function song_seo_html(array $song,string $base=''): string {
    [$name]=chart_title_parts($song['title']);
    $escape=fn(string $value)=>htmlspecialchars($value,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
    static $seo;
    $seo ??= is_file(dirname(__DIR__).'/data/song-seo.json')
        ? json_decode(file_get_contents(dirname(__DIR__).'/data/song-seo.json'),true) : [];
    $entry=is_array($seo)?($seo[$song['id']]??null):null;
    $composer=composer_name($song['composer']??'');
    $key=chart_key_name($song['key']??'');
    $intro=$name.($entry?' is a '.$entry['bars'].'-bar':' is a').' jazz chart'
        .($key!==''?' in '.$key:'').($composer!==''?' by '.$composer:'')
        .(($song['style']??'')!==''?', played as '.$song['style']:'').'. '
        .'Practice the changes with a piano, bass and drums backing track: transpose to any key, '
        .'set your own tempo, loop a section, and open Harmony Insights to see the scale, guide tones '
        .'and resolution for every chord while the band plays.';
    $html='<p>'.$escape($intro).'</p>';
    if($entry){
        if($entry['progressions']){
            $html.='<h2>'.$escape($name).' harmonic analysis</h2><ul>';
            foreach($entry['progressions'] as [$label,$from,$to]){
                $html.='<li>'.$escape($label).' — bars '.$from.($to>$from?'–'.$to:'').'</li>';
            }
            $html.='</ul>';
        }
        if($entry['shared']){
            $html.='<h2>Scales for '.$escape($name).'</h2>'
                .'<p>Shared-key maps keep one scale in mind across several chords:</p><ul>';
            foreach($entry['shared'] as [$label,$from,$to]){
                $html.='<li>Play '.$escape($label).' — bars '.$from.($to>$from?'–'.$to:'').'</li>';
            }
            $html.='</ul>';
        }
        if($entry['scales']){
            $html.='<p>Chord by chord: ';
            $html.=implode('; ',array_map(fn($pair)=>$escape($pair[0]).' → '.$escape($pair[1]),$entry['scales'])).'.</p>';
        }
        if($entry['related']){
            $html.='<h2>Related charts</h2><ul>';
            foreach($entry['related'] as [$slug,$title]){
                $html.='<li><a href="'.$escape($base.'/songs/'.$slug).'">'.$escape($title).' chords</a></li>';
            }
            $html.='</ul>';
        }
    }
    return $html;
}

function render_chart(string $template,array $song,string $base='',?string $canonicalSlug=null): string {
    [$name,$alternate]=chart_title_parts($song['title']);
    // JB_SLUG_TOKEN only feeds canonical/og/twitter URLs in the template, so
    // a duplicate variant points search engines at the clean chart while the
    // page itself stays live and playable.
    $slug=$canonicalSlug??$song['slug'];
    $context=chart_context($song);
    $edition=$alternate?' · Alternate chart':'';
    $values=['JB_TITLE_TOKEN'=>$name.' Chords & Backing Track'.$edition.' | JazzCoda','JB_HEADING_TOKEN'=>$name.$edition,
        'JB_DESCRIPTION_TOKEN'=>'Practice '.$name.' with a backing track. '.($context===''?'':$context.'. ').'View the chord progression, change the key and adjust the tempo.',
        'JB_CONTEXT_TOKEN'=>$context,'JB_SLUG_TOKEN'=>$slug,'JB_CHART_TOKEN'=>chart_text($song['chart'])];
    $html=$flight=[];
    foreach($values as $k=>$v){
        $html[$k]=htmlspecialchars($v,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
        // Next embeds serialized JSON inside a JavaScript string. Escape both layers.
        $encode=fn($x)=>substr(json_encode($x,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT|JSON_THROW_ON_ERROR),1,-1);
        $flight[$k]=$encode($encode($v));
    }
    $template=str_replace('JB_SLUG_TOKEN/','JB_SLUG_TOKEN',$template);
    $parts=preg_split('~(<script\b[^>]*>.*?</script>)~s',$template,-1,PREG_SPLIT_DELIM_CAPTURE);
    foreach($parts as $i=>$part)$parts[$i]=strtr($part,$i%2?$flight:$html);
    // Pre-built, field-escaped HTML; only outside <script> payloads.
    $seoHtml=song_seo_html($song,$base);
    foreach($parts as $i=>$part)$parts[$i]=str_replace('JB_SEO_HTML_TOKEN',$i%2?'':$seoHtml,$part);
    return implode('',$parts);
}

function song_response(array $songs,string $path,string $base=''): never {
    $root=dirname(__DIR__);
    header('Cache-Control: public, max-age=0, must-revalidate');
    $isDirectory=preg_match('~^/charts(?:/([1-9][0-9]{0,3}))?/?$~D',$path,$directory);
    if($isDirectory||$path==='/sitemap.xml'){
        $xml=file_get_contents($root.'/sitemap.xml');
        if($xml===false||!preg_match('~<loc>(https://[^/]+)~',$xml,$m))throw new RuntimeException('Missing sitemap origin');
        $origin=$m[1];
    }
    if($isDirectory){
        $page=(int)($directory[1]??1);
        $canonical=chart_directory_path($page);
        if($path!==$canonical){
            header('Location: '.$base.$canonical,true,301);
            exit;
        }
        header('Content-Type: text/html; charset=utf-8');
        render_chart_directory($songs,$page,$base,$origin);
        exit;
    }
    if($path==='/sitemap.xml'){
        $prefix=$origin.$base.'/songs/';
        $xml=preg_replace('~<url>\s*<loc>'.preg_quote($prefix,'~').'[^<]+</loc>\s*(?:<lastmod>[^<]*</lastmod>\s*)?</url>\s*~','',$xml);
        $lines='<url><loc>'.$origin.$base.chart_directory_path()."</loc></url>\n";
        foreach(sitemap_songs($songs) as $song){
            $updated=$song['_updated']??'';
            $lastmod=preg_match('/^\d{4}-\d{2}-\d{2}/D',$updated)?substr($updated,0,10):SITEMAP_SEED_LASTMOD;
            $lines.='<url><loc>'.$prefix.$song['slug'].'</loc><lastmod>'.$lastmod."</lastmod></url>\n";
        }
        header('Content-Type: application/xml; charset=utf-8');
        exit(str_replace('</urlset>',$lines.'</urlset>',$xml));
    }
    if(preg_match('~^/songs/([a-z0-9-]+)$~D',$path,$m)){
        $slugSet=array_flip(array_column($songs,'slug'));
        foreach($songs as $song)if($song['slug']===$m[1]){
            header('Content-Type: text/html; charset=utf-8');
            exit(render_chart(file_get_contents($root.'/song-template/index.html'),$song,$base,canonical_slug($song,$slugSet)));
        }
        http_response_code(404);readfile($root.'/404.html');exit;
    }
    $id=$_GET['song']??null;
    if(is_string($id)&&isset($songs[$id])){
        $query=$_GET;unset($query['song'],$query['title']);
        header('Location: '.$base.'/songs/'.$songs[$id]['slug'].($query?'?'.http_build_query($query):''),true,301);
        exit;
    }
    // Portable/private links still resolve in the original client.
    readfile($root.rtrim($path,'/').'/index.html');exit;
}
