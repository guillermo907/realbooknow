export const SEO_LANGUAGES=['en','es','fr','de','ja'];
export const basePath=process.env.NEXT_PUBLIC_BASE_PATH||'';
const configured=process.env.NEXT_PUBLIC_SITE_URL||'https://jazzcoda.com';
const parsed=new URL(configured);
if(parsed.protocol!=='https:'||parsed.username||parsed.password||parsed.search||parsed.hash||parsed.pathname!=='/')throw Error('NEXT_PUBLIC_SITE_URL must be a public HTTPS origin without a path. Use NEXT_PUBLIC_BASE_PATH for subdirectories.');
export const siteOrigin=parsed.origin;
export const autumnLeavesGuidePath=basePath+'/learn/autumn-leaves-chords/';
export const chartDirectoryPath=basePath+'/charts/';

function chartTitleParts(title){
 const name=title.replace(/\s*\(DGM\)(?:\s+\d+\b)?/ig,'').trim().replace(/^(.+),\s+(The|An|A)$/i,'$2 $1');
 return [name||title,/\(DGM\)/i.test(title)?' · Alternate chart':''];
}
export const chartDisplayName=title=>chartTitleParts(title).join('');

// Alternate-chart variants (autumn-leaves-dgm-105--374fd06f…) canonicalize
// to the clean chart when one exists in the catalog; a hash slug that is the
// only copy of a song keeps its own canonical. Mirrors canonical_slug() in
// server/api/song-pages.php so the rendered tag and this update agree.
export function canonicalSongSlug(song,catalog=[]){
 const clean=/^(.+?)-dgm-\d+--[0-9a-f]+$/.exec(song.slug||'')?.[1]
  ??/^(.+?)--[0-9a-f]+$/.exec(song.slug||'')?.[1]
  ??/^(.+?)-dgm-\d+$/.exec(song.slug||'')?.[1];
 return clean&&catalog.some(s=>s.slug===clean)?clean:song.slug;
}

export function songSearchMetadata(song,catalog=[]){
 const [name,edition]=chartTitleParts(song.title);
 const key=(song.key||'').replace(/^([A-G])([b#]?)(-?)$/,(_,note,accidental,minor)=>
  note+({b:'♭','#':'♯'}[accidental]||'')+(minor?' minor':' major'));
 const context=[song.composer,key,song.style].filter(Boolean).join(' · ');
 return {
  title:name+' Chords & Backing Track'+edition+' | JazzCoda',
  description:'Practice '+name+' with a backing track. '+(context?context+'. ':'')+'View the chord progression, change the key and adjust the tempo.',
  url:siteOrigin+basePath+'/songs/'+canonicalSongSlug(song,catalog)
 };
}
export function publicPath(locale='en',about=false){return basePath+'/'+(locale==='en'?'':locale+'/')+(about?'about/':'');}
export function publicURL(locale='en',about=false){return siteOrigin+publicPath(locale,about);}
export function languageAlternates(about=false){return {...Object.fromEntries(SEO_LANGUAGES.map(locale=>[locale,publicURL(locale,about)])),'x-default':publicURL('en',about)};}
export const seoCopy={
 en:{name:'English',title:'JazzCoda — Jazz Chord Charts, Backing Tracks & Harmony Practice',description:'Import iReal Pro charts and playlists in irealb format. Practice jazz chord charts in your browser with adjustable backing tracks and Harmony Insights.',heading:'Jazz chord charts and a practice band in your browser',intro:'JazzCoda brings chord charts, adjustable accompaniment and contextual harmony explanations into one practice room. Use it to rehearse changes, slow down a passage or explore how chords connect.',open:'Open JazzCoda',about:'About JazzCoda',loading:'Opening JazzCoda…',features:[['Practice the changes','Adjust tempo and style, transpose the chart and repeat a passage while practicing with generated piano, bass and drum accompaniment.'],['Understand the harmony','Harmony Insights explains supported chord functions, scales, arpeggios and recognized progressions. Shared-key suggestions help you practice with fewer scale changes.'],['Keep your practice organized','Use playlists and personal charts. Guest libraries stay on the device; Google sign-in supports private library synchronization.']],guideTitle:'How to practice a ii–V–I',guide:'Start with Dm7–G7–Cmaj7 in C major. Dm7 prepares the dominant G7, which resolves to Cmaj7. Begin with chord tones; hear F resolve to E and B resolve to C. These chords can share the notes of C major, but their chord tones and resolutions remain important.',limitsTitle:'Insights access and account options',limits:'Charts and playback are available without signing in. Copper After Midnight includes a free guest Insights demo. Other songs require Google sign-in and use your membership’s allowance. Current limits are shown in the app’s Info section. See Plans for subscription details.',limitsWhy:'Suggestions are learning tools, not absolute rules. Harmonic interpretation can be ambiguous, and the app does not know an unavailable melody or what a performer actually plays.',compatTitle:'Use JazzCoda on your devices',compat:'JazzCoda runs in a modern browser on a phone, tablet or desktop. Browser audio support and device capacity affect playback. Instrument recordings load when needed for practice; the public information page does not load the audio engine.',contact:'Created by Guillermo López',language:'Read in another language',back:'Back to the practice room'},
 es:{name:'Español',title:'JazzCoda — Acordes de jazz, acompañamiento y práctica armónica',description:'Importa partituras y listas de iReal Pro en formato irealb. Practica jazz con acompañamiento ajustable y análisis armónico en tu navegador.',heading:'Partituras de acordes de jazz y una banda de práctica en tu navegador',intro:'JazzCoda reúne partituras de acordes, acompañamiento ajustable y explicaciones armónicas en una sala de práctica. Ensaya cambios, reduce la velocidad de un pasaje o explora cómo se conectan los acordes.',open:'Abrir JazzCoda',about:'Acerca de JazzCoda',loading:'Abriendo JazzCoda…',features:[['Practica los cambios','Ajusta el tempo y el estilo, transpón la partitura y repite un pasaje con acompañamiento generado de piano, bajo y batería.'],['Comprende la armonía','La información armónica explica funciones de acordes, escalas, arpegios y progresiones reconocibles. Las sugerencias de tonalidad compartida ayudan a practicar con menos cambios de escala.'],['Organiza tu práctica','Usa listas y partituras personales. La biblioteca de invitado permanece en el dispositivo; iniciar sesión con Google permite sincronizar la biblioteca privada.']],guideTitle:'Cómo practicar un ii–V–I',guide:'Empieza con Dm7–G7–Cmaj7 en do mayor. Dm7 prepara el dominante G7, que resuelve en Cmaj7. Comienza con notas del acorde; escucha cómo fa resuelve en mi y si en do. Estos acordes pueden compartir las notas de do mayor, pero sus notas propias y resoluciones siguen siendo importantes.',limitsTitle:'Acceso a Insights y opciones de cuenta',limits:'Las partituras y la reproducción están disponibles sin iniciar sesión. Copper After Midnight incluye una demo gratis de Insights para invitados. Las demás canciones requieren una cuenta de Google y usan el cupo de tu membresía. Los límites vigentes aparecen en la sección de información de la app. Consulta Planes para ver las suscripciones actuales.',limitsWhy:'Las sugerencias son herramientas de aprendizaje, no reglas absolutas. La interpretación armónica puede ser ambigua y la app no conoce una melodía no disponible ni lo que toca realmente un intérprete.',compatTitle:'Usa JazzCoda en tus dispositivos',compat:'JazzCoda funciona en navegadores modernos de teléfono, tableta y computadora. El soporte de audio del navegador y la capacidad del dispositivo afectan la reproducción. Las grabaciones de instrumentos se cargan cuando se necesitan; esta página informativa no carga el motor de audio.',contact:'Creado por Guillermo López',language:'Leer en otro idioma',back:'Volver a la sala de práctica'},
 fr:{name:'Français',title:'JazzCoda — Grilles de jazz, accompagnement et pratique harmonique',description:'Importez vos grilles et playlists iReal Pro au format irealb. Travaillez le jazz dans votre navigateur avec accompagnement réglable et analyse harmonique.',heading:'Des grilles de jazz et un groupe de pratique dans votre navigateur',intro:'JazzCoda réunit grilles d’accords, accompagnement réglable et explications harmoniques. Travaillez les changements, ralentissez un passage ou explorez les liens entre les accords.',open:'Ouvrir JazzCoda',about:'À propos de JazzCoda',loading:'Ouverture de JazzCoda…',features:[['Travaillez les changements','Réglez le tempo et le style, transposez la grille et répétez un passage avec un accompagnement généré de piano, basse et batterie.'],['Comprenez l’harmonie','Harmony Insights explique les fonctions d’accords, les gammes, les arpèges et les progressions reconnues. Les suggestions de tonalité commune réduisent les changements de gamme.'],['Organisez votre pratique','Utilisez des playlists et des grilles personnelles. La bibliothèque invité reste sur l’appareil ; la connexion Google permet de synchroniser la bibliothèque privée.']],guideTitle:'Comment travailler un ii–V–I',guide:'Commencez par Dm7–G7–Cmaj7 en do majeur. Dm7 prépare la dominante G7, qui se résout sur Cmaj7. Travaillez d’abord les notes des accords ; écoutez fa aller vers mi et si vers do. Les accords peuvent partager les notes de do majeur, mais leurs notes propres et leurs résolutions restent importantes.',limitsTitle:'Accès à Insights et comptes',limits:'Les grilles et la lecture sont disponibles sans connexion. Copper After Midnight propose une démo gratuite d’Insights sans compte. Les autres morceaux nécessitent une connexion Google et utilisent le quota de votre abonnement. Les limites actuelles figurent dans la section Info de l’app. Consultez les offres pour connaître les abonnements disponibles.',limitsWhy:'Les suggestions sont des outils d’apprentissage, pas des règles absolues. L’interprétation harmonique peut être ambiguë ; l’app ne connaît ni une mélodie indisponible ni ce qu’un musicien joue réellement.',compatTitle:'JazzCoda sur vos appareils',compat:'JazzCoda fonctionne dans un navigateur moderne sur téléphone, tablette ou ordinateur. Les capacités audio du navigateur et de l’appareil influencent la lecture. Les instruments sont chargés au besoin ; cette page d’information ne charge pas le moteur audio.',contact:'Créé par Guillermo López',language:'Lire dans une autre langue',back:'Retour à la salle de pratique'},
 de:{name:'Deutsch',title:'JazzCoda — Jazz-Akkorde, Begleitung und Harmonie üben',description:'Importiere iReal-Pro-Charts und Playlists im irealb-Format. Übe Jazz im Browser mit anpassbarer Begleitung und Harmonieanalyse.',heading:'Jazz-Akkordcharts und eine Übungsband im Browser',intro:'JazzCoda verbindet Akkordcharts, anpassbare Begleitung und harmonische Erklärungen. Übe Akkordwechsel, verlangsame eine Passage oder erkunde die Verbindungen zwischen Akkorden.',open:'JazzCoda öffnen',about:'Über JazzCoda',loading:'JazzCoda wird geöffnet…',features:[['Akkordwechsel üben','Passe Tempo und Stil an, transponiere das Chart und wiederhole Passagen mit generierter Klavier-, Bass- und Schlagzeugbegleitung.'],['Harmonie verstehen','Harmony Insights erklärt unterstützte Akkordfunktionen, Skalen, Arpeggios und erkannte Progressionen. Gemeinsame Tonvorräte helfen beim Üben mit weniger Skalenwechseln.'],['Üben organisieren','Nutze Playlists und eigene Charts. Gastbibliotheken bleiben auf dem Gerät; über Google kannst du die private Bibliothek synchronisieren.']],guideTitle:'Eine ii–V–I-Verbindung üben',guide:'Beginne mit Dm7–G7–Cmaj7 in C-Dur. Dm7 bereitet die Dominante G7 vor, die sich nach Cmaj7 auflöst. Übe zunächst Akkordtöne: Höre F nach E und H nach C. Die Akkorde können die Töne von C-Dur teilen, doch Akkordtöne und Auflösungen bleiben wichtig.',limitsTitle:'Insights-Zugriff und Konten',limits:'Charts und Wiedergabe sind ohne Anmeldung verfügbar. Copper After Midnight bietet eine kostenlose Insights-Demo ohne Konto. Andere Stücke erfordern eine Google-Anmeldung und nutzen das Kontingent deiner Mitgliedschaft. Aktuelle Limits stehen im Info-Bereich der App. Unter Tarife findest du die verfügbaren Abonnements.',limitsWhy:'Die Vorschläge sind Lernhilfen, keine absoluten Regeln. Harmonie kann mehrdeutig sein; die App kennt weder eine nicht verfügbare Melodie noch die tatsächlich gespielten Töne.',compatTitle:'JazzCoda auf deinen Geräten',compat:'JazzCoda läuft in modernen Browsern auf Smartphone, Tablet und Computer. Audiounterstützung und Geräteleistung beeinflussen die Wiedergabe. Instrumente werden bei Bedarf geladen; diese Informationsseite lädt die Audio-Engine nicht.',contact:'Erstellt von Guillermo López',language:'In einer anderen Sprache lesen',back:'Zurück zum Übungsraum'},
 ja:{
  name:'日本語',title:'JazzCoda — ジャズのコード譜、伴奏、ハーモニー練習',
  description:'iReal Proのコード譜やプレイリストをirealb形式で読み込めます。ブラウザで伴奏のテンポやキーを調整しながら、ジャズとハーモニーを練習できます。',
  heading:'ブラウザーで使えるジャズのコード譜と練習用バンド',
  intro:'JazzCodaでは、コード譜、自由に調整できる伴奏、ハーモニーの解説をまとめて使えます。難しい箇所をゆっくり繰り返したり、コードのつながりを耳で確かめたりできます。',
  open:'JazzCodaを開く',about:'JazzCodaについて',loading:'JazzCodaを読み込み中…',language:'言語を選択',back:'スタジオに戻る',contact:'開発者 Guillermo López',
  features:[
   ['コード進行を練習','ピアノ、ベース、ドラムの伴奏で演奏。テンポやスタイル、キーを変えたり、特定の小節を繰り返したりできます。'],
   ['ハーモニーを理解する','共通の調で弾ける区間や、各コードで試せる音を譜面上で確認できます。'],
   ['練習曲を整理する','自分のコード譜やセットリストを整理できます。Googleでログインすると、ライブラリが端末間で同期されます。']
  ],
  guideTitle:'ii–V–Iを練習する',guide:'ハ長調でDm7、G7、Cmaj7を弾いてみましょう。G7のファからCmaj7のミへ、シからドへ進む動きを聴いてみてください。',
  limitsTitle:'ハーモニー分析の利用回数',limits:'利用できる曲数と分析レベルはプランによって異なります。',limitsWhy:'最新の内容はプラン一覧でご確認ください。',
  compatTitle:'スマートフォン、タブレット、パソコンで使う',compat:'最新のブラウザーで動作します。音源は必要に応じて読み込まれ、再生の快適さは端末とブラウザーによって異なります。'
 },
};
export function seoMetadata(locale='en',about=false){
 const c=seoCopy[locale],url=publicURL(locale,about),title=about?c.about:c.title;
 return {metadataBase:new URL(siteOrigin),title,description:c.description,alternates:{canonical:url,languages:languageAlternates(about)},robots:{index:true,follow:true},openGraph:{type:'website',siteName:'JazzCoda',title,description:c.description,url,locale:({en:'en_US',es:'es_MX',fr:'fr_FR',de:'de_DE',ja:'ja_JP'})[locale],alternateLocale:SEO_LANGUAGES.filter(l=>l!==locale).map(l=>({en:'en_US',es:'es_MX',fr:'fr_FR',de:'de_DE',ja:'ja_JP'})[l]),images:[{url:siteOrigin+basePath+'/icons/jazzcoda-512.png',width:512,height:512,alt:'JazzCoda'}]},twitter:{card:'summary',title,description:c.description,images:[siteOrigin+basePath+'/icons/jazzcoda-512.png']}};
}
export function siteSchema(locale='en',about=false){return {'@context':'https://schema.org','@type':about?'AboutPage':'WebSite',name:'JazzCoda',url:publicURL(locale,about),inLanguage:locale,description:seoCopy[locale].description,...(about?{isPartOf:{'@type':'WebSite',name:'JazzCoda',url:publicURL(locale)}}:{})};}

// The existing language picker uses history.replaceState. Keep the rendered
// metadata consistent with that URL without a reload or losing the playing song.
export function updateDocumentSEO(document,locale='en',brand='JazzCoda'){
 if(document.location?.pathname?.includes('/songs/'))return;
 const metadata=seoMetadata(locale),title=brand&&brand!=='JazzCoda'?metadata.title.replace('JazzCoda',brand):metadata.title;
 document.title=title;
 const set=(selector,value,attribute='content')=>document.querySelector(selector)?.setAttribute(attribute,value);
 set('meta[name="description"]',metadata.description);set('link[rel="canonical"]',metadata.alternates.canonical,'href');
 for(const [property,value] of Object.entries({'og:title':title,'og:description':metadata.description,'og:url':metadata.openGraph.url,'og:locale':metadata.openGraph.locale,'og:site_name':brand||'JazzCoda'}))set(`meta[property="${property}"]`,value);
 for(const [name,value] of Object.entries({'twitter:title':title,'twitter:description':metadata.description}))set(`meta[name="${name}"]`,value);
 const schema=document.querySelector('#jazzbook-site-schema');if(schema)schema.textContent=JSON.stringify({...siteSchema(locale),name:brand||'JazzCoda'}).replace(/</g,'\\u003c');
}
