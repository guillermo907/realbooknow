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

function public_charts(?PDO $db): array {
    if($db){
        $songs=catalog_records($db);
        $hidden=site_row($db)['site']['hiddenCharts'];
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

function render_chart(string $template,array $song,string $base=''): string {
    [$name,$alternate]=chart_title_parts($song['title']);
    $slug=$song['slug'];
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
        $xml=preg_replace('~<url>\s*<loc>'.preg_quote($prefix,'~').'[^<]+</loc>\s*</url>\s*~','',$xml);
        $lines='<url><loc>'.$origin.$base.chart_directory_path()."</loc></url>\n";
        foreach($songs as $song)$lines.='<url><loc>'.$prefix.$song['slug']."</loc></url>\n";
        header('Content-Type: application/xml; charset=utf-8');
        exit(str_replace('</urlset>',$lines.'</urlset>',$xml));
    }
    if(preg_match('~^/songs/([a-z0-9-]+)$~D',$path,$m)){
        foreach($songs as $song)if($song['slug']===$m[1]){
            header('Content-Type: text/html; charset=utf-8');
            exit(render_chart(file_get_contents($root.'/song-template/index.html'),$song,$base));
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
