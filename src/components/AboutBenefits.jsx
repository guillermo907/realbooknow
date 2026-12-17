import React from 'react';
import Icon from './Icon.jsx';
import AboutVideo from './AboutVideo.jsx';
import {harmonyReading} from '../lib/harmony-sources.js';
import {membershipPath} from '../lib/membership.js';
import {translate} from '../lib/i18n.js';
import {basePath} from '../lib/seo.js';

const copy={
 es:{
  tab:'¿Por qué JazzCoda?',by:'Hecho por músicos',title:'¿Qué toco aquí?',
  intro:'La banda sigue tocando. Tú ves el acorde, encuentras una nota y escuchas cómo encaja, todo en la misma partitura.',
  tip:'Prueba una sola nota',key:'Sol mayor',
  lesson:'Sigue en Sol mayor. Cuando llegue E7♭9, cambia Sol por Sol♯, la tercera mayor del acorde. Sube medio tono hasta La en Am7. Repite los tres compases y escucha la diferencia.',
  audience:'¿Qué quieres tocar hoy?',
  people:[
   ['Empiezo a improvisar','En modo Simple, elige una escala para varios acordes y fíjate en las notas que cambian. Prueba una frase corta antes de aprender otra escala.'],
   ['Preparo un concierto','Organiza el repertorio en una lista, transpón al tono del cantante y elige tu instrumento de lectura. Evita reescribir cada parte antes del ensayo.'],
   ['Doy clases','Pon dos compases en bucle y baja el tempo. Silencia el piano para que tu alumno acompañe al bajo y la batería, y vuelve a activarlo para comparar.']
  ],
  design:'Diseño para el atril',layout:'Ajusta el tamaño de los acordes en el teléfono y sigue el compás resaltado. En la tablet o la computadora, coloca Insights al lado para consultar la armonía sin perder tu lugar.',
  sources:'De dónde salen las sugerencias',research:'Harmony Insights explica por qué funciona una nota en su contexto. Puedes consultar las referencias de las sugerencias y profundizar con estas lecturas.',
  growth:'JazzCoda sigue creciendo',pitch:'Empieza gratis con la banda. Con Pro puedes personalizar los arreglos, practicar en varias tonalidades y grabar tomas. Elige Premium si quieres explorar canciones sin límite diario de Insights.',
  future:'Seguimos desarrollando JazzCoda y tenemos previstas nuevas funciones y mejoras para los usuarios Premium.'
 },
 en:{
  tab:'Why JazzCoda?',by:'Made by musicians',title:'What do I play here?',
  intro:'The band keeps playing. See the chord, find a note and hear how it fits, all on the same chart.',
  tip:'Try changing one note',key:'G major',
  lesson:'Stay in G major. On E7♭9, raise G to G♯, the major third of the chord. Move up a half step to A on Am7. Loop those three bars and listen for the difference.',
  audience:'What are you working on?',
  people:[
   ['Learning to improvise','In Simple mode, keep one scale across several chords and look for the notes that change. Try a short phrase before learning another scale.'],
   ['Getting ready for a gig','Build a set list, transpose to the singer’s key and select your reading instrument. Save yourself the work of rewriting parts before rehearsal.'],
   ['Teaching a lesson','Loop two bars and slow them down. Mute the piano so your student can comp with bass and drums, then bring it back to compare.']
  ],
  design:'Designed for the music stand',layout:'Size the chords to fit your phone and follow the highlighted bar. On a tablet or computer, put Insights alongside the chart to check the harmony without losing your place.',
  sources:'Behind the suggestions',research:'Harmony Insights explains why a note works in context. Check the references on a suggestion or dig deeper with these readings.',
  growth:'JazzCoda keeps growing',pitch:'Start playing with the band for free. Pro lets you shape the arrangement, cycle through keys and record takes. Choose Premium to explore songs with no daily Insights limit.',
  future:'Development is ongoing, with new features and improvements planned for Premium members.'
 },
 fr:{
  tab:'Pourquoi JazzCoda ?',by:'Créé par des musiciens',title:'Je joue quoi ici ?',
  intro:'Le groupe continue de jouer. Repérez l’accord, trouvez une note et écoutez le résultat, le tout sur la même grille.',
  tip:'Changez une seule note',key:'Sol majeur',
  lesson:'Restez en Sol majeur. Sur E7♭9, passez de Sol à Sol♯, la tierce majeure de l’accord. Montez d’un demi-ton jusqu’au La sur Am7. Répétez ces trois mesures et écoutez la différence.',
  audience:'Que voulez-vous travailler ?',
  people:[
   ['Débuter en improvisation','En mode Simple, gardez la même gamme sur plusieurs accords et repérez les notes qui changent. Essayez une courte phrase avant d’apprendre une autre gamme.'],
   ['Préparer un concert','Créez une liste de morceaux, transposez pour la voix et choisissez votre instrument de lecture. Inutile de réécrire les parties avant la répétition.'],
   ['Donner un cours','Ralentissez deux mesures en boucle. Coupez le piano pour que votre élève accompagne la basse et la batterie, puis réactivez-le pour comparer.']
  ],
  design:'Pensé pour le pupitre',layout:'Sur téléphone, réglez la taille des accords et suivez la mesure en surbrillance. Sur tablette ou ordinateur, placez Insights à côté de la grille pour lire l’analyse sans perdre le fil.',
  sources:'Les sources des suggestions',research:'Harmony Insights explique pourquoi une note fonctionne dans son contexte. Consultez les références des suggestions ou approfondissez avec ces lectures.',
  growth:'JazzCoda continue d’évoluer',pitch:'Jouez gratuitement avec le groupe. Avec Pro, personnalisez les arrangements, enchaînez les tonalités et enregistrez vos prises. Avec Premium, explorez les morceaux sans limite quotidienne d’Insights.',
  future:'Le développement se poursuit. De nouvelles fonctionnalités et améliorations sont prévues pour les abonnés Premium.'
 },
 de:{
  tab:'Warum JazzCoda?',by:'Von Musikern entwickelt',title:'Was spiele ich hier?',
  intro:'Die Band spielt weiter. Du siehst den Akkord, findest einen Ton und hörst, wie er klingt. Alles im selben Leadsheet.',
  tip:'Ändere nur einen Ton',key:'G-Dur',
  lesson:'Bleib in G-Dur. Erhöhe bei E7♭9 das G zu Gis, der großen Terz des Akkords. Geh bei Am7 einen Halbton höher zum A. Wiederhole die drei Takte und hör auf den Unterschied.',
  audience:'Was hast du heute vor?',
  people:[
   ['Improvisieren lernen','Nutze im einfachen Modus eine Tonleiter über mehrere Akkorde und achte auf die Töne, die sich ändern. Probiere eine kurze Phrase aus, bevor du eine weitere Tonleiter lernst.'],
   ['Einen Auftritt vorbereiten','Erstelle eine Setliste, transponiere für den Gesang und wähle dein Leseinstrument. So sparst du dir das Umschreiben der Stimmen vor der Probe.'],
   ['Unterrichten','Wiederhole zwei Takte langsamer in einer Schleife. Schalte das Klavier stumm und lass deine Schüler mit Bass und Schlagzeug begleiten. Zum Vergleich schaltest du es wieder ein.']
  ],
  design:'Fürs Notenpult gemacht',layout:'Passe die Akkordgröße auf dem Handy an und folge dem markierten Takt. Auf Tablet und Computer kannst du Insights neben dem Leadsheet platzieren und die Harmonie nachlesen, ohne die Stelle zu verlieren.',
  sources:'Woher die Vorschläge kommen',research:'Harmony Insights erklärt, warum ein Ton im jeweiligen Zusammenhang passt. Schau dir die Quellen der Vorschläge an oder lies hier weiter.',
  growth:'JazzCoda wächst weiter',pitch:'Spiele kostenlos mit der Band. Mit Pro kannst du Arrangements anpassen, Tonarten durchlaufen und Takes aufnehmen. Premium bietet Insights ohne tägliches Songlimit.',
  future:'Wir entwickeln JazzCoda laufend weiter und planen neue Funktionen und Verbesserungen für Premium-Mitglieder.'
 },
 ja:{
  tab:'JazzCodaの特徴',by:'ミュージシャンが開発',title:'ここでは何を弾こう？',
  intro:'バンドの演奏に合わせてコードを確認し、気になる音を試せます。すべて同じ譜面上で行えます。',
  tip:'一音だけ変えてみる',key:'ト長調',
  lesson:'ト長調を基本に、E7♭9ではソを半音上げてソ♯を弾きます。この音はE7の長3度です。Am7に進んだら、そこから半音上のラへ解決してみましょう。',
  audience:'今日は何を練習しますか？',
  people:[
   ['アドリブを始めたい','シンプルモードで複数のコードを同じスケールで弾き、変化する音に注目。まずは短いフレーズから試せます。'],
   ['ライブの準備をしたい','セットリストを作成し、歌い手に合わせて移調。譜面を読む楽器を選べば、パートを書き直す手間が省けます。'],
   ['レッスンで使いたい','2小節をゆっくりループ再生。ピアノをミュートすれば、生徒はベースとドラムに合わせて伴奏を練習できます。']
  ],
  design:'譜面台で使いやすい設計',layout:'スマートフォンではコードの文字サイズを調整し、再生中の小節を追えます。タブレットやパソコンでは譜面の横に分析を表示できます。',
  sources:'分析の参考資料',research:'ハーモニー分析では、その音がコード進行の中でどう機能するかを説明します。参考資料も確認できます。',
  growth:'進化を続けるJazzCoda',pitch:'バンドとの演奏は無料で始められます。Proではアレンジの調整、移調練習、録音が可能です。Premiumではハーモニー分析の曲数制限がありません。',
  future:'Premium会員向けの新機能と改善も予定しています。'
 },
};
export const benefitsLabel=locale=>copy[locale].tab;

function Phrase({keyName}){
 return <div className="why-phrase" aria-hidden="true">
  <div><span>Gmaj7</span><strong>E7♭9</strong><span>Am7</span></div>
  <div className="why-scale">{keyName} <b>+ G♯</b> → A</div>
  <svg viewBox="0 0 440 108">
   {Array.from({length:11},(_,i)=><rect key={i} x={40*i+1} width="38" height="108" rx="4" fill={i===5?'var(--teal, #68d7b2)':'var(--light, #fff4df)'}/>)}
   {[1,2,4,5,6,8,9].map(i=><rect key={i} x={40*i-12} width="24" height="65" rx="3" fill={i===5?'var(--rose, #ff819e)':'var(--cover, #10141f)'}/>)}
   <path d="M200 48 Q200 78 220 86" fill="none" stroke="var(--cover, #10141f)" strokeWidth="2" strokeDasharray="3 3"/>
   <circle fill="var(--cover, #000)" cx="200" cy="48" r="5"/><circle fill="var(--cover, #000)" cx="220" cy="86" r="5"/>
  </svg>
 </div>;
}

export default function AboutBenefits({locale}){
 const c=copy[locale];
 return <div className="why-jazz">
  <header><div><small>{c.by}</small><h2>{c.title}</h2><p>{c.intro}</p></div>
   <div className="session-art" aria-hidden="true"><img loading="lazy" alt="" width="1080" height="720" src={basePath+'/about/session-1080.webp'} srcSet={basePath+'/about/session-480.webp 480w, '+basePath+'/about/session-1080.webp 1080w'} sizes="(max-width:700px) 90vw, 44vw"/></div>
  </header>
  <AboutVideo poster={basePath+'/about/jazzcoda-video.jpg'} play={translate('Play video',locale)}
   watch={translate('Watch on YouTube',locale)}/>
  <section className="why-example"><Phrase keyName={c.key}/><div><small>Harmony Insights</small><h3>{c.tip}</h3><p>{c.lesson}</p></div></section>
  <section><h3>{c.audience}</h3><div className="why-people">{c.people.map(([title,body],i)=>
   <article key={title}><Icon name={['sax','list','music'][i]} size={30}/><h4>{title}</h4><p>{body}</p></article>)}</div></section>
  <div className="why-notes"><section><h3>{c.design}</h3><p>{c.layout}</p></section>
   <section><h3>{c.sources}</h3><p>{c.research}</p>
    <ul className="why-reading">
     {harmonyReading.map(source => <li key={source.id}>
      <a href={source.url}><strong>{source.authors.join(' · ')}</strong><span>{source.title}</span></a>
     </li>)}
    </ul>
   </section></div>
  <section className="why-plans"><div><h3>{c.growth}</h3><p>{c.pitch}</p><p>{c.future}</p></div>
   <a className="button" href={membershipPath('plans',locale)}>{translate('Compare plans',locale)}<Icon name="chevron" size={17}/></a>
  </section>
 </div>;
}
