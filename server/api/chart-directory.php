<?php
declare(strict_types=1);

function chart_directory_path(int $page=1): string {
    return '/charts/'.($page===1?'':$page.'/');
}

function render_chart_directory(array $songs,int $page,string $base,string $origin): void {
    $pageSize=100;
    $total=count($songs);
    $pages=max(1,(int)ceil($total/$pageSize));
    if($page>$pages){
        http_response_code(404);
        readfile(dirname(__DIR__).'/404.html');
        return;
    }
    $names=array_map(function($song){
        [$name,$alternate]=chart_title_parts($song['title']);
        return $name.($alternate?' · Alternate chart':'');
    },$songs);
    uasort($songs,fn($a,$b)=>strnatcasecmp($names[$a['id']],$names[$b['id']])?:strcmp($a['slug'],$b['slug']));
    $start=($page-1)*$pageSize;
    $url=fn(int $n)=>$base.chart_directory_path($n);
    $escape=fn(string $value)=>htmlspecialchars($value,ENT_QUOTES|ENT_SUBSTITUTE,'UTF-8');
    $title='Jazz Chord Charts'.($page>1?' · Page '.$page:'').' | JazzCoda';
    $description='Browse the JazzCoda chart library and open a song to practice with a backing track, change the key or follow the chord progression.';
    ?>
<!doctype html>
<html lang="en">
<head>
 <meta charset="utf-8">
 <meta name="viewport" content="width=device-width, initial-scale=1">
 <title><?= $escape($title) ?></title>
 <meta name="description" content="<?= $escape($description) ?>">
 <link rel="canonical" href="<?= $escape($origin.$url($page)) ?>">
 <link rel="icon" href="<?= $escape($base.'/favicon.svg') ?>" type="image/svg+xml">
 <link rel="stylesheet" href="<?= $escape($base.'/chart-directory.css') ?>">
</head>
<body>
 <main>
  <header>
   <a class="brand" href="<?= $escape($base.'/') ?>">JazzCoda</a>
   <a href="<?= $escape($base.'/about/') ?>">About JazzCoda</a>
   <a href="<?= $escape($base.'/import-ireal-charts/') ?>">Import iReal Pro charts</a>
   <a href="<?= $escape($base.'/plans/') ?>">Plans</a>
  </header>
  <h1>Jazz chord charts</h1>
  <p>Pick a tune to see the changes and practice with the band.</p>
  <?php if($total>0): ?>
  <p class="count"><?= number_format($start+1) ?>–<?= number_format(min($start+$pageSize,$total)) ?> of <?= number_format($total) ?> charts</p>
  <ul class="chart-list">
   <?php foreach(array_slice($songs,$start,$pageSize) as $song): ?>
   <li>
    <a href="<?= $escape($base.'/songs/'.$song['slug']) ?>">
     <strong><?= $escape($names[$song['id']]) ?></strong>
     <span><?= $escape(chart_context($song)) ?></span>
    </a>
   </li>
   <?php endforeach; ?>
  </ul>
  <?php else: ?>
  <p>There are no public charts to browse yet.</p>
  <?php endif; ?>
  <?php if($pages>1): ?>
  <nav aria-label="Chart directory pages">
   <?php if($page>1): ?><a href="<?= $escape($url($page-1)) ?>">← Previous</a><?php endif; ?>
   <span>Page <?= $page ?> of <?= $pages ?></span>
   <?php if($page<$pages): ?><a href="<?= $escape($url($page+1)) ?>">Next →</a><?php endif; ?>
  </nav>
  <?php endif; ?>
 </main>
</body>
</html>
<?php
}
