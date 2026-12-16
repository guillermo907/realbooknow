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

function render_chart(string $template,array $song): string {
    $name=trim(preg_replace('/\s*\(DGM\)/i','',$song['title']));
    $slug=$song['slug'];
    $version=str_contains($slug,'--')?' · '.substr($slug,-8):(preg_match('/-(\d+)$/D',$slug,$match)?' · '.$match[1]:'');
    $values=['JB_TITLE_TOKEN'=>$name.' Chord Chart'.$version.' | Jazzbook','JB_HEADING_TOKEN'=>$name,
        'JB_DESCRIPTION_TOKEN'=>'Practice '.$name.$version.' in '.$song['key'].' with a '.($song['style']??'jazz').' backing track. Read the chords, transpose and loop sections in Jazzbook.',
        'JB_SLUG_TOKEN'=>$slug,'JB_CHART_TOKEN'=>chart_text($song['chart'])];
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
    return implode('',$parts);
}

function song_response(array $songs,string $path,string $base=''): never {
    $root=dirname(__DIR__);
    header('Cache-Control: public, max-age=0, must-revalidate');
    if($path==='/sitemap.xml'){
        $xml=file_get_contents($root.'/sitemap.xml');
        preg_match('~<loc>(https://[^/]+)~',$xml,$m);
        $prefix=$m[1].$base.'/songs/';
        $xml=preg_replace('~<url>\s*<loc>'.preg_quote($prefix,'~').'[^<]+</loc>\s*</url>\s*~','',$xml);
        $lines='';
        foreach($songs as $song)$lines.='<url><loc>'.$prefix.$song['slug']."</loc></url>\n";
        header('Content-Type: application/xml; charset=utf-8');
        exit(str_replace('</urlset>',$lines.'</urlset>',$xml));
    }
    if(preg_match('~^/songs/([a-z0-9-]+)$~D',$path,$m)){
        foreach($songs as $song)if($song['slug']===$m[1]){
            header('Content-Type: text/html; charset=utf-8');
            exit(render_chart(file_get_contents($root.'/song-template/index.html'),$song));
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
