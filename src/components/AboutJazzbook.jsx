import React from 'react';
import AboutBenefits,{benefitsLabel} from './AboutBenefits.jsx';
import AboutTabs from './AboutTabs.jsx';
import PublicTheme from './PublicTheme.jsx';
import AboutBackLink from './AboutBackLink.jsx';
import AutumnLeavesGuideLink from './AutumnLeavesGuideLink.jsx';
import {chartImportCopy, chartImportPath} from '../lib/chart-import-guide.js';
import ChartDirectoryLink from './ChartDirectoryLink.jsx';
import Icon from './Icon.jsx';
import {translate} from '../lib/i18n.js';
import {legalCopy,legalContact,legalPath} from '../lib/legal.js';
import {membershipPath} from '../lib/membership.js';
import {basePath,SEO_LANGUAGES,seoCopy,publicPath,siteSchema} from '../lib/seo.js';

// Static artwork. Only the outer layers move, never individual paths or stops.
function OvertureLight(){
 return <span className="overture-light" aria-hidden="true">
  <svg viewBox="0 0 900 500" preserveAspectRatio="none">
   <defs>
    <linearGradient id="overture-spectrum" x1="0" y1=".8" x2=".88" y2=".18">
     <stop stopColor="var(--cover, #101421)"/><stop offset=".21" stopColor="var(--wash, #136270)"/>
     <stop offset=".34" stopColor="var(--teal)"/><stop offset=".46" stopColor="var(--gold, #ffdf87)"/>
     <stop offset=".59" stopColor="var(--gold, #ff9424)"/><stop offset=".72" stopColor="var(--vermillion)"/>
     <stop offset=".9" stopColor="var(--rose, #fb7580)"/><stop offset="1" stopColor="var(--wash, #47285f)"/>
    </linearGradient>
    <linearGradient id="overture-edge" x2=".95" y2=".32">
     <stop stopColor="var(--teal, #85ffef)" stopOpacity="0"/><stop offset=".49" stopColor="var(--light, #fff8bc)"/>
     <stop offset=".55" stopColor="var(--gold, #ffae32)"/><stop offset="1" stopColor="var(--rose, #ff412c)" stopOpacity="0"/>
    </linearGradient>
   </defs>
   <path fill="url(#overture-spectrum)" d="M20 0H900V500H620Q165 360 20 0"/>
   <path fill="url(#overture-edge)" opacity=".7" d="M90 0C240 360 540 305 810 500H650C490 325 184 290 90 0"/>
   <path fill="var(--light, #fffbd3)" opacity=".42" d="M135 0Q285 318 790 462Q272 290 135 0"/>
   {Array.from({length:18},(_,i)=><path key={i} fill="none" stroke="var(--light, #fff3be)" strokeOpacity={.07+i%4*.035}
    strokeWidth={i%3+1} d={`M${150+i*7} 0 Q${270+i*9} ${285-i*4} 828 495`}/>)}
  </svg>
  <svg viewBox="0 0 900 500" preserveAspectRatio="none">
   <defs>
    <linearGradient id="overture-flare" x1=".2" y1=".64" x2=".95" y2=".3">
     <stop stopColor="var(--rose, #e03427)" stopOpacity="0"/><stop offset=".34" stopColor="var(--rose, #ff5631)"/>
     <stop offset=".48" stopColor="var(--gold, #ffb439)"/><stop offset=".505" stopColor="var(--light, #fff6a1)"/>
     <stop offset=".56" stopColor="var(--gold, #ff8c2b)"/><stop offset=".78" stopColor="var(--rose, #ef344b)"/>
     <stop offset="1" stopColor="var(--rose, #ff8ca2)" stopOpacity="0"/>
    </linearGradient>
   </defs>
   <path fill="url(#overture-flare)" d="M145 0H835C735 235 602 280 900 500H535C726 240 309 286 145 0"/>
   <path fill="url(#overture-edge)" d="M222 0C390 260 833 110 650 500H552C791 132 382 290 222 0"/>
   <path fill="var(--light, #fffbc5)" opacity=".7" d="M243 0C355 189 762 165 580 500C741 161 351 211 243 0"/>
  </svg>
  <svg viewBox="0 0 900 500" preserveAspectRatio="none">
   <defs>
    <linearGradient id="overture-silk" x1=".16" y1=".86" x2=".72" y2=".13">
     <stop stopColor="var(--teal, #35daba)" stopOpacity="0"/>
     <stop offset=".28" stopColor="var(--teal, #78ffe4)" stopOpacity=".65"/>
     <stop offset=".52" stopColor="var(--light, #fff4ab)"/>
     <stop offset=".72" stopColor="var(--gold, #ffae57)" stopOpacity=".55"/>
     <stop offset="1" stopColor="var(--rose, #fe623c)" stopOpacity="0"/>
    </linearGradient>
   </defs>
   <path fill="url(#overture-silk)" opacity=".48" d="M30 0C140 385 450 65 750 500H810C490 35 260 370 30 0"/>
   <path fill="url(#overture-silk)" d="M30 0C205 376 480 53 778 500C474 61 198 387 30 0"/>
  </svg>
 </span>;
}

function Turntable(){
 return <svg className="about-detail about-vinyl" aria-hidden="true" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 360">
 <defs>
  <linearGradient id="about-vinyl-shine" x2="1" y2=".6">
   <stop stopColor="var(--cover, #090f1b)"/><stop offset=".42" stopColor="var(--cover, #101421)"/><stop offset=".52" stopColor="var(--shade, #35445a)"/><stop offset=".65" stopColor="var(--cover, #101421)"/>
  </linearGradient>
 </defs>
 <g transform="translate(307 182)">
  <circle r="231" fill="url(#about-vinyl-shine)"/>
  <g stroke="var(--light, #fff1ce)" fill="none" opacity=".4">
   <circle r="220"/><circle r="211"/><circle r="203"/><circle r="182"/><circle r="177"/><circle r="172"/><circle r="154"/><circle r="146"/><circle r="138"/><circle r="130"/><circle r="110"/><circle r="105"/>
  </g>
  <g>
  <circle r="83" fill="var(--rose, #f64c2b)"/>
  <path d="M-78 28A83 83 0 0 0 78-28Z" fill="var(--gold, #ffbf58)"/>
  <circle r="11" fill="var(--cover, #101421)" stroke="var(--light, #fff1ce)" strokeWidth="5"/>
  </g>
 </g>
 <path d="M554 -10L522 144L441 241" stroke="var(--cover, #101421)" strokeWidth="22" fill="none"/>
 <path d="M554 -10L522 144L441 241" stroke="var(--light, #fff1ce)" strokeWidth="12" fill="none"/>
 <rect x="417" y="207" width="34" height="68" rx="4" fill="var(--light, #fff1ce)" transform="rotate(40 434 241)"/>
</svg>;
}

// Select the print inks by channel differences in the original sRGB artwork.
// The low-chroma photographic midtones pass through unchanged.
function PosterInks(){
 const inks=[
  ['ground','-24 0 24 0 -.46','--cover'],
  ['blue','-7 0 7 0 -.85','--wash'],
  ['mint','-5 5 0 0 -.38','--teal'],
  ['red','4 -4 0 0 -1','--vermillion'],
  ['yellow','0 5 -5 0 -1.4','--gold'],
 ];
 return <svg aria-hidden="true" width="0" height="0" style={{position:'absolute'}}>
  <defs><filter id="poster-inks" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
   {inks.map(([name,alpha,color])=>[

    <feColorMatrix key={name+'Mask'} in="SourceGraphic" values={'0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  '+alpha} result={name+'Mask'}/>,
    <feFlood key={name+'Fill'} style={{floodColor:'var('+color+')'}}/>,
    <feComposite key={name} in2={name+'Mask'} operator="in" result={name}/>
   ])}
   <feMerge><feMergeNode in="SourceGraphic"/>{inks.map(([name])=><feMergeNode key={name} in={name}/>)}</feMerge>
  </filter></defs>
 </svg>;
}

function InstrumentDetail({instrument}){
 const src=basePath+'/about/'+instrument;
 return <img className="about-detail" data-art={instrument} alt="" width="1200" height="800" loading="lazy"
  src={src+'-1200.webp'} srcSet={src+'-540.webp 540w, '+src+'-1200.webp 1200w'}
  sizes="(min-width: 1350px) 640px, (min-width: 760px) 46vw, 94vw"/>;
}

export default function AboutJazzbook({locale='en'}){
 const c=seoCopy[locale],legal=legalCopy[locale]||legalCopy.en,path=legalPath(locale);
 const tr=key=>translate(key,locale);
 const studio=publicPath(locale);
 const art=basePath+'/about/';
 const tabs=[
  {id:'how-it-works',label:tr('How it works'),icon:'music'},
  {id:'why-jazzbook',label:benefitsLabel(locale),icon:'sax'},
  {id:'vision',label:tr('Vision'),icon:'spark'},
  {id:'rights',label:tr('Rights & licensing'),icon:'score'},
  {id:'privacy',label:legal.privacy,icon:'shield'},
 ];
 return <div className="about-page"><PublicTheme/><main className="about-jazzbook" id="jazzbook-information">
  <PosterInks/>
  <header className="about-cover">
   <div className="about-top">
    <AboutBackLink href={studio} label={tr('Back to JazzCoda')}/>
    <nav aria-label={c.language}>{SEO_LANGUAGES.map(code=>
     <a key={code} href={publicPath(code,true)} hrefLang={code} lang={code}
      aria-label={seoCopy[code].name} title={seoCopy[code].name} aria-current={code===locale?'page':undefined}>
      <span>{seoCopy[code].name}</span><b aria-hidden="true">{code.toUpperCase()}</b>
     </a>)}</nav>
   </div>
   <div className="about-hero">
    <img className="about-poster" alt="" width="1536" height="1024" fetchPriority="high"
     src={art+'tenor-1536.webp'} srcSet={art+'tenor-720.webp 720w, '+art+'tenor-1536.webp 1536w'}
     sizes="(min-width: 1550px) 1024px, (min-width: 760px) 67vw, 100vw"/>
    <img className="about-poster about-drummer" alt="" width="1080" height="720" loading="lazy"
     src={art+'drums-1080.webp'} srcSet={art+'drums-480.webp 480w, '+art+'drums-1080.webp 1080w'}
     sizes="(min-width: 1550px) 1024px, (min-width: 760px) 67vw, 100vw"/>
    <div className="about-hero-copy">
     <h1>{locale==='ja'?c.about:<><span>{c.about.replace('JazzCoda','').trim()}</span>{' '}JazzCoda</>}</h1>
     <p>{c.heading}</p>
     <a className="button primary" href={studio}><Icon name="play" size={18}/>{c.open}</a>
    </div>
   </div>
  </header>
  <div className="about-content">
   <AboutTabs tabs={tabs} label={c.about} plansHref={membershipPath('plans',locale)} plansLabel={tr('Plans')}>
    <div>
     <div className="about-overture">
      <OvertureLight/>
      <div><h2>{tabs[0].label}</h2><p>{c.intro}</p></div>
      <Turntable/>
     </div>
     <section className="about-compat">
      <h3><a href={chartImportPath(locale)}>{chartImportCopy[locale].link}</a></h3>
      <p>{chartImportCopy[locale].summary}</p>
     </section>
     <div className="about-session">
      <div className="about-features">{c.features.map(([title,description],i)=>
       <article key={title}>
        <Icon name={['drumKit','harmonyInsights','list'][i]} size={26}/>
        <div><h3>{title}</h3><p>{description}</p></div>
       </article>)}</div>
      <section className="about-guide">
       <div className="about-visual">
        <InstrumentDetail instrument="keys"/>
        <div className="about-chords" aria-hidden="true">
         <span><small>ii</small>Dm7</span><span><small>V</small>G7</span><span><small>I</small>Cmaj7</span>
        </div>
       </div>
       <h3>{c.guideTitle}</h3><p>{c.guide}</p>
       <AutumnLeavesGuideLink locale={locale}/>
      </section>
     </div>
     <section className="about-compat"><h3>{c.compatTitle}</h3><p>{c.compat}</p></section>
    </div>
    <AboutBenefits locale={locale}/>
    <div className="about-story">
     <header className="about-overture">
      <div><h2>{tabs[2].label}</h2>
       <p className="about-quote">{tr('You can play professionally for years and still feel like a beginner the first time someone hands you a jazz chart.')}</p>
      </div>
      <InstrumentDetail instrument="palette"/>
     </header>
     <div className="about-duet">
      <p>{tr('I created JazzCoda because I know how wide the gap can be between knowing chords, scales and rhythmic figures and turning them into a phrase you actually want to play. It can take years to make that connection. And while you’re still deciding what to play over the first chord, the band is already on the next one.')}</p>
      <p>{tr('One question can be especially daunting at first. Do I have to change scales every time the chord changes? A single scale won’t always carry you through a whole tune, but it can often take you through several chords. Harmony Insights shows you where they share a key and where you might try a different sound.')}</p>
     </div>
     <div className="about-duet">
      <p>{tr('I wanted you to spend less time looking up scales and more time listening with your instrument in hand. Loop two bars. Play a short phrase. The next time around, change just one note. Can you hear how it pulls you toward the next chord?')}</p>
      <p>{tr('We use AI to help us write and review code. JazzCoda itself uses no AI to create the accompaniment or suggest what to play. The software applies musical rules we’ve programmed to the chords in your chart. Those rules shape how the bass moves between chords and which scales Insights suggests. We can trace each choice back to a rule, listen to the result and refine it.')}</p>
     </div>
     <p className="about-quote about-coda">{tr('You decide how far to go. Sometimes two colors are enough. Sometimes you want every shade you can find. How big your palette grows depends on what you want to paint.')}</p>
    </div>
    <div><h2>{tabs[3].label}</h2><p>{tr('JazzCoda’s source is available under PolyForm Noncommercial. Recordings and third-party components have their own licenses, and using the app does not grant rights to a composition or arrangement.')}</p>
     <ul className="about-links"><li><a href={path+'#legal-public-license'}>{legal.source}</a></li>
      <li><a href={path+'#legal-public-commercial'}>{legal.commercial}</a></li>
      <li><a href={path+'#legal-public-credits'}>{legal.credits}</a></li>
      <li><a href={path+'#legal-public-terms'}>{legal.terms}</a></li></ul>
    </div>
    <div><h2>{legal.privacy}</h2><p>{tr('Guest libraries stay on your device. Google sign-in lets you sync a library, and usage statistics are optional. You can manage usage statistics in Your account.')}</p>
     <ul className="about-links"><li><a href={path+'#legal-public-privacy'}>{tr('Read the privacy notice')}</a></li>
      <li><a href={'mailto:'+legalContact}>{legalContact}</a></li></ul>
    </div>
   </AboutTabs>
  </div>
  <footer className="about-footer"><span>{c.contact}</span><ChartDirectoryLink locale={locale}/><a href={chartImportPath(locale)}>{chartImportCopy[locale].link}</a><a href={path}>{legal.title}</a></footer>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(siteSchema(locale,true)).replace(/</g,'\\u003c')}}/>
 </main></div>;
}
