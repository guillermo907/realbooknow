import {harmonyAnnotationLayout} from '../lib/harmony-settings.js';
import {foldablePaperScale} from '../lib/foldable-viewport.js';
import {useI18n} from '../store/LanguageProvider.jsx';
import ChordSymbol from './ChordSymbol.jsx';
import {fitChordWidth,fittedPaperScale,needsBottomInsightsFlow} from '../lib/chart-notation.js';
import {measureTiming} from '../lib/measure-timing.js';
import ChartCredits from './ChartCredits.jsx';
import AutumnLeavesGuideLink from './AutumnLeavesGuideLink.jsx';
import {chartDisplayName} from '../lib/seo.js';
import React,{lazy,Suspense,useCallback,memo,useMemo,useRef,useEffect,useState,useSyncExternalStore,useLayoutEffect} from 'react';
import {parseChart} from '../lib/parser.js';
import {parseChord,intervals,diagramVoicings,transposeChord,voiceChord} from '../lib/chords.js';
import Icon from './Icon.jsx';
const HarmonyInsights=lazy(()=>import('./HarmonyInsights.jsx'));
export const Chord=ChordSymbol;
// One observer per chart. Measure the complete grid before changing any
// scale so a row cannot force layout again for every subsequent row.
function useChordFit(ref,parsed,settings,offset,keyName){
 useLayoutEffect(()=>{
  const grid=ref.current;
  if(!grid)return;
  let live=true;
  const fit=()=>{
   if(!live||!grid.clientWidth)return;
   const widths=[...grid.querySelectorAll('.chord-cell')].map(cell=>{
    const natural=Math.max(0,...[...cell.querySelectorAll(':scope > .chord, :scope > .repeat-symbol')].map(symbol=>symbol.offsetWidth));
    return [cell,String(fitChordWidth(cell.clientWidth,natural))];
   });
   for(const [cell,scale] of widths){
    if(cell.style.getPropertyValue('--chord-width-scale')!==scale)cell.style.setProperty('--chord-width-scale',scale);
   }
  };
  const observer=new ResizeObserver(fit);
  observer.observe(grid);
  fit();
  if(document.fonts?.status==='loading')document.fonts.ready.then(fit);
  return()=>{live=false;observer.disconnect();};
 },[ref,parsed,settings.fontSize,settings.font,settings.notation,settings.spelling,settings.minorSymbol,settings.grid,offset,keyName]);
}
const Measure=memo(function Measure({measure,index,settings,keyName,offset,selected,onSelect,meter}){const {tr}=useI18n();return <button role="gridcell" className={'measure '+(selected?'measure-selected ':'')+(measure.left==='{'?'repeat-start ':'')+(measure.right==='}'?'repeat-end ':'')+(measure.right==='Z'?'final-bar ':'')+(measure.right===']'?'double-bar ':'')} data-measure={index} tabIndex={0} aria-label={tr("Measure {0}, {1}{2}",{0:index+1,1:measure.section?measure.section+', ':'',2:measure.events.map(e=>e.symbol||e.type).join(', ')})} onClick={e=>onSelect(index,e)} onKeyDown={e=>{if(['ArrowRight','ArrowLeft','ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();e.stopPropagation();const next=index+({ArrowRight:1,ArrowLeft:-1,ArrowDown:4,ArrowUp:-4}[e.key]);document.querySelector('[data-measure="'+next+'"]')?.focus();}}}>
 {measure.section&&settings.showSections&&<span className="section-marker">{measure.section}</span>}{settings.showNumbers&&<span className="measure-number">{index+1}</span>}{measure.ending!=null&&<span className="ending">{measure.ending||''}.</span>}{measure.meter&&<span className="time-signature">{measure.meter[0]}<br/>{measure.meter[1]}</span>}{measure.segno&&<span className="navigation-sign">𝄋</span>}{measure.coda&&<span className="navigation-sign">𝄌</span>}
 <span className="measure-chords">{measureTiming(measure,meter).map((e,j)=><span className={'chord-cell '+(e.small?'small':'')} key={j} data-cell={j} style={{left:(e.startFraction*100)+'%',width:(e.durationFraction*100)+'%'}}>{e.alternate&&<Chord symbol={e.alternate} alternate settings={settings} keyName={keyName} offset={offset}/>}{e.type==='chord'?<Chord symbol={e.symbol} settings={settings} keyName={keyName} offset={offset}/>:<span className="repeat-symbol">{{repeat1:'%',repeat2:'𝄎',nc:'N.C.',hold:'⁄'}[e.type]}</span>}</span>)}</span>{measure.fermata&&<span className="fermata">𝄐</span>}{measure.comments.length>0&&<span className="staff-text">{measure.comments.map(c=>c.text).join(' · ')}</span>}
 </button>;});
function PlaybackOverlay({engine,container,follow,marker,onPosition}){const {tr}=useI18n();const pos=useSyncExternalStore(engine.subscribe,engine.getMarker||engine.getSnapshot);const ref=useRef();useEffect(()=>{const el=container.current?.querySelector('[data-measure="'+pos.measure+'"]');const overlay=ref.current;if(!el||pos.state==='stopped'||pos.state==='completed'){if(overlay)overlay.style.opacity=0;return;}const cell=el.querySelector('[data-cell="'+pos.chord+'"]');if(overlay){
 const left=el.offsetLeft,top=el.offsetTop,width=el.offsetWidth,height=el.offsetHeight,chordLeft=cell?.offsetLeft||0;
 overlay.style.opacity=marker?'1':'0';
 overlay.style.transform='translate('+left+'px,'+top+'px)';
 overlay.style.width=width+'px';overlay.style.height=height+'px';
 overlay.style.setProperty('--chord-left',(chordLeft/(width||1)*100)+'%');
 }if(follow!=='off'&&pos.beat===0&&(document.documentElement.dataset.foldLayout==='book'||document.documentElement.dataset.foldLayout==='tabletop'||!window.matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)').matches)){const root=container.current.closest('[data-insights-bottom]')?.closest('.main')||container.current.closest('.chart-scroll'),r=el.getBoundingClientRect(),view=root?.getBoundingClientRect();if(view&&(r.bottom>view.bottom-32||r.top<view.top+40))el.scrollIntoView({block:follow==='page'?'start':'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});}onPosition?.(pos);},[pos,follow,marker]);return <div ref={ref} className="playback-highlight" aria-hidden="true"><span/></div>;}
function Paper({children,scrollDown=false}){
 const {tr}=useI18n(),viewport=useRef(),paper=useRef();
 const [size,setSize]=useState({scale:1,width:794,height:1123});
 useLayoutEffect(()=>{
  const host=viewport.current,el=paper.current,workspace=host.closest('.score-workspace');
  let live=true,observedTransport=null,observedRail=null;
  const update=()=>{
   if(!live)return;
   const width=el.offsetWidth,height=el.offsetHeight,box=getComputedStyle(host);
   const segmented=['book','tabletop','single'].includes(document.documentElement.dataset.foldLayout);
   const compact=!segmented&&window.matchMedia('(max-width: 760px), (max-height: 500px) and (pointer: coarse)').matches;
   const availableWidth=host.clientWidth-(parseFloat(box.paddingLeft)||0)-(parseFloat(box.paddingRight)||0);
   const main=workspace?.closest('.main'),notice=workspace?.querySelector('.insight-allowance-status');
   const rail=workspace?.querySelector('.harmony-progression-rail'),transport=workspace?.querySelector('.transport');
   const tabletLandscape=window.matchMedia('(orientation: landscape) and (any-pointer: coarse) and (min-width: 761px) and (max-width: 1440px) and (min-height: 501px)').matches;
   const continuousBottom=scrollDown&&!compact&&!segmented&&(tabletLandscape||needsBottomInsightsFlow(main?.clientHeight||0,height,(rail?.offsetHeight||0)+(transport?.offsetHeight||0)+(notice?.offsetHeight||0)+64));
   if(workspace){if(continuousBottom)workspace.dataset.insightsTight='true';else delete workspace.dataset.insightsTight;}
   if(rail!==observedRail){if(observedRail)observer.unobserve(observedRail);observedRail=rail;if(rail)observer.observe(rail);}
   if(continuousBottom&&main){
    // In landscape the paper owns the first screen. Measure the actual header,
    // including wrapped notices and warnings, before the scrolling rows below.
    const inset=tabletLandscape?host.getBoundingClientRect().top-main.getBoundingClientRect().top+main.scrollTop+40:(notice?.offsetHeight||0)+67;
    host.style.height=Math.max(1,main.clientHeight-inset)+'px';
   }else host.style.height='';
   const availableHeight=(compact?Math.max(1,window.innerHeight-(document.querySelector('.song-search-bar')?.offsetHeight||0)):host.clientHeight)-(parseFloat(box.paddingTop)||0)-(parseFloat(box.paddingBottom)||0);
   if(workspace){
    workspace.style.setProperty('--paper-height-fit-width',Math.round(width*availableHeight/Math.max(height,1))+'px');
    const transport=workspace.querySelector('.transport');
    if(transport!==observedTransport){
     if(observedTransport)observer.unobserve(observedTransport);
     observedTransport=transport;
     if(transport)observer.observe(transport);
    }
    const playerBox=transport?getComputedStyle(transport):null;
    const playerHeight=transport?.offsetHeight?transport.offsetHeight+(parseFloat(playerBox.marginTop)||0)+(parseFloat(playerBox.marginBottom)||0):0;
    workspace.style.setProperty('--score-player-height',playerHeight+'px');
   }
   const scale=segmented?foldablePaperScale(width,height,availableWidth,availableHeight):fittedPaperScale(width,height,availableWidth,availableHeight);
   if(scale<=0)return;
   setSize(prev=>Math.abs(prev.scale-scale)<.001&&prev.height===height&&prev.width===width?prev:{scale,width,height});
  };
  const observer=new ResizeObserver(update);
  observer.observe(host);observer.observe(el);if(workspace?.closest('.main'))observer.observe(workspace.closest('.main'));
  // Lazy player replacement changes its element, while normal beat text does not.
  const playerSlot=workspace?.querySelector('.player-slot'),playerObserver=new MutationObserver(update);
  if(playerSlot)playerObserver.observe(playerSlot,{childList:true});
  if(host.parentElement)playerObserver.observe(host.parentElement,{childList:true});
  window.addEventListener('resize',update);update();document.fonts?.ready.then(update);
  return()=>{live=false;host.style.height='';if(workspace)delete workspace.dataset.insightsTight;window.removeEventListener('resize',update);observer.disconnect();playerObserver.disconnect();};
 },[scrollDown]);
 return <div className="paper-viewport" ref={viewport}><div className="paper-frame" style={{width:size.width*size.scale,height:size.height*size.scale}}><div ref={paper} className="paper-canvas" style={{transform:`scale(${size.scale})`}}>{children}</div></div></div>;
}

export default memo(function Chart({song,playlistNames=[],showPlaylistInfo=true,settings,theme,transpose,range,setRange,setStart,start=0,onHarmonyPosition,onHarmonyFollow,engine,diagram}){const {tr,locale}=useI18n();const parsed=useMemo(()=>{const result=parseChart(song.chart);let meter=song.meter||[4,4];return {...result,measures:result.measures.map(m=>{if(m.meter)meter=m.meter;return {...m,effectiveMeter:meter};})};},[song.chart,song.meter]);const ref=useRef();const [barPick,setBarPick]=useState(0);const [practiceShift,setPracticeShift]=useState(0);useEffect(()=>{
  let last=0;
  setPracticeShift(0);
  if(!engine)return;
  const update=()=>{
   const p=engine.getSnapshot();
   const shift=p.state==='playing'&&Number.isFinite(p.transpose)?p.transpose-transpose:0;
   if(shift!==last){last=shift;setPracticeShift(shift);}
  };
  update();
  return engine.subscribe(update);
 },[engine,transpose]);const offset=transpose+practiceShift+Number(settings.instrument||0);useChordFit(ref,parsed,settings,offset,song.key);const sections=parsed.measures.filter(m=>m.section).map(m=>m.section);const select=useCallback((i,e)=>{if(e.shiftKey)setRange(r=>[Math.min(r?.[0]??i,i),Math.max(r?.[0]??i,i)]);else if(e.altKey)setRange([i,i]);else{setStart(i);setRange(null);if(settings.harmonyInsights)setBarPick(n=>n+1);}if(e.detail===2&&engine){engine.play({...song,transpose},settings,{start:i}).catch(console.error);}},[engine,song,transpose,settings,setRange,setStart]);
 return <div className="chart-scroll" data-insights-position={settings.harmonyPanelPosition||'bottom'}><Paper scrollDown={settings.harmonyInsights&&(settings.harmonyPanelPosition||'bottom')==='bottom'}><article className={'chart-sheet grid-'+settings.grid+' font-'+settings.font+(settings.harmonyInsights?' harmony-enabled':'')} style={{'--sheet-radius':(settings.sheetRadius??24)+'px','--chord-size':settings.fontSize+'px','--chart-leading':settings.lineHeight,'--harmony-row-padding':harmonyAnnotationLayout(settings).rowPadding+'px'}} aria-label={tr("Chord chart")}><header className="chart-title"><div className="chart-kicker"><span>{['JazzCoda Lab','Jazzbook Lab'].includes(song.composer)?tr("JAZZCODA ORIGINAL"):tr("YOUR CHART")}{tr(" No. ")}{song.id.slice(0,3).toUpperCase()}</span><span>{tr(song.style)}</span></div><h1>{song.scope==='global'?chartDisplayName(song.title):song.title.replace(/\s*\(DGM\)/ig,' · Alternate chart')}</h1><div className="chart-subtitle"><ChartCredits song={song} playlists={playlistNames} showPlaylist={showPlaylistInfo}/><span>{settings.instrument!==0?tr("Transposed instrument part"):tr("Concert pitch")} <span>·</span> {parsed.measures.length}{tr(" bars ")}<span>·</span> {sections.join(' / ')||tr("Through composed")}</span></div></header><div className="chart-grid" ref={ref} role="grid" aria-label={tr("{0} changes",{0:song.title})}>{Array.from({length:Math.ceil(parsed.measures.length/4)},(_,r)=><div role="row" className="chart-row" key={r}>{parsed.measures.slice(r*4,r*4+4).map((m,j)=><Measure key={m.id} meter={m.effectiveMeter} measure={m} index={r*4+j} settings={settings} keyName={song.key} offset={offset} selected={!!range&&r*4+j>=range[0]&&r*4+j<=range[1]} onSelect={select}/>)}</div>)}{engine&&<PlaybackOverlay engine={engine} container={ref} follow={settings.follow} marker={settings.marker}/>}</div>{parsed.warnings.length>0&&<p className="warning">{parsed.warnings.map(w=>tr(w)).join('; ')}</p>}<footer className="chart-footnote"><span>{tr("MAKE SPACE. LISTEN. PLAY.")}</span><span>{tr("JazzCoda ")}<span className="tiny-mark">∨</span></span></footer></article></Paper>{settings.harmonyInsights&&<Suspense fallback={null}><HarmonyInsights barPick={barPick} song={song} settings={settings} theme={theme} offset={offset} container={ref} engine={engine} range={range} start={start} onPosition={onHarmonyPosition} onFollow={onHarmonyFollow}/></Suspense>}{range&&<div className="loop-selection"><Icon name="repeat" size={17}/>{tr(" Loop bars ")}{range[0]+1}–{range[1]+1}<button onClick={()=>setRange(null)}>{tr("Clear")}</button></div>}{diagram&&<Diagrams song={song} settings={settings} transpose={transpose} engine={engine}/>}
 {song.scope==='global'&&song.slug==='autumn-leaves'&&<AutumnLeavesGuideLink locale={locale}/>}<div className="chart-hint"><span className="status-dot"/>{tr(" Your space to find something new. ")}<span>{tr("Shift + click to loop a passage")}</span></div></div>;
});
const noSubscribe=()=>()=>{};
export function Diagrams({song,settings,transpose,engine}){const {tr}=useI18n();
 const [type,setType]=useState('piano'),[voicing,setVoicing]=useState(0),[hand,setHand]=useState(false),[twoHands,setTwoHands]=useState(false),[clef,setClef]=useState('treble');const parsed=useMemo(()=>parseChart(song.chart).measures,[song.chart]);const symbols=[...new Set(parsed.flatMap(m=>m.events.filter(e=>e.type==='chord').map(e=>e.symbol)))];const current=useSyncExternalStore(engine?.subscribe||noSubscribe,()=>{const p=engine?.getSnapshot();return p?.state==='playing'?p.measure+':'+p.chord:'';});const [selected,setSelected]=useState('');let active='';if(current){const [m,c]=current.split(':').map(Number);active=parsed[m]?.events[c]?.symbol||'';}const raw=selected||active||symbols[0],sounding=transposeChord(raw,transpose,song.key,settings.spelling),c=parseChord(sounding);const notes=intervals(c.quality).map(n=>(n+(c.pc||0))%12);const frets=diagramVoicings(sounding,type==='ukulele'?[67,60,64,69]:undefined);const shape=frets[voicing%Math.max(1,frets.length)]||[],fretBase=Math.max(0,Math.min(...shape.filter(f=>f>=0))-1);const natural=[0,2,4,5,7,9,11];const voiced=voiceChord(sounding);let chosen=voiced.map((n,i)=>n+(i<voicing%Math.max(1,voiced.length)?12:0));if(Math.max(...chosen)>83)chosen=chosen.map(n=>n-12);if(twoHands)chosen.push(36+(c.pc||0));const rootDegree={C:0,D:1,E:2,F:3,G:4,A:5,B:6}[c.root?.[0]]||0;const staffY=i=>(clef==='treble'?80:90)-(rootDegree+i)*5;const scale=[0,2,c.quality.includes('-')?3:4,5,7,9,c.quality.includes('7')&&!c.quality.includes('^')?10:11].map(n=>(n+(c.pc||0))%12);
 return <section className="diagrams"><div className="heading-line"><h3>{tr("Explore the harmony")}</h3><select aria-label={tr("Chord diagram instrument")} value={type} onChange={e=>{setType(e.target.value);setVoicing(0);}}>{['piano','guitar','ukulele','scales'].map(t=><option key={t} value={t}>{tr(t)}</option>)}</select></div><div className="diagram-options"><select aria-label={tr("Choose chord")} value={selected} onChange={e=>setSelected(e.target.value)}><option value="">{tr("Follow chart · ")}{raw}</option>{symbols.map(x=><option key={x}>{x}</option>)}</select><button onClick={()=>setVoicing(v=>v+1)}>{tr("Next voicing")}</button>{['guitar','ukulele'].includes(type)&&<label><input type="checkbox" checked={hand} onChange={e=>setHand(e.target.checked)}/>{tr(" Left handed")}</label>}{type==='piano'&&<label><input type="checkbox" checked={twoHands} onChange={e=>setTwoHands(e.target.checked)}/>{tr(" Two hands")}</label>}{type==='scales'&&<select aria-label={tr("Scale clef")} value={clef} onChange={e=>setClef(e.target.value)}><option value="treble">{tr("Treble clef")}</option><option value="bass">{tr("Bass clef")}</option></select>}</div>
 {type==='piano'?<svg viewBox="0 0 840 105" className="piano-diagram" role="img" aria-label={tr("Piano voicing for {0}",{0:sounding})}>{Array.from({length:28},(_,i)=>{let midi=36+12*Math.floor(i/7)+natural[i%7];return <rect key={i} x={i*30} y="0" width="29" height="100" rx="3" fill={chosen.includes(midi)?'var(--accent)':'#f3efe7'} stroke="#333"/>;})}{Array.from({length:28},(_,i)=>[0,1,3,4,5].includes(i%7)?<rect key={i} x={i*30+20} y="0" width="18" height="61" rx="2" fill={chosen.includes(36+12*Math.floor(i/7)+natural[i%7]+1)?'var(--section)':'#222'}/>:null)}</svg>:type==='scales'?<div className="scale-display"><span>{sounding} — {c.quality.includes('-')?tr("Dorian"):c.quality.includes('7')&&!c.quality.includes('^')?tr("Mixolydian"):tr("Major")}{tr(" starting point")}</span><svg viewBox="0 0 440 100" role="img" aria-label={tr("{0} clef scale for {1}",{0:clef,1:sounding})}>{[0,1,2,3,4].map(i=><path key={i} d={'M10 '+(30+i*10)+'H430'} stroke="currentColor" opacity=".4"/>)}<text x="16" y="67" fontSize="50" fill="currentColor">{clef==='treble'?'𝄞':'𝄢'}</text>{scale.map((pc,i)=><g key={i}><ellipse cx={85+i*45} cy={staffY(i)} rx="7" ry="4" fill="var(--accent)" transform={'rotate(-15 '+(85+i*45)+' '+staffY(i)+')'}/><path d={'M'+(91+i*45)+' '+staffY(i)+'v-25'} stroke="var(--accent)"/><text x={75+i*45} y="95" fontSize="10" fill="currentColor">{['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'][pc]}</text></g>)}</svg><small>{tr("Suggestions are starting points, not rules for improvising.")}</small></div>:<svg viewBox="0 0 220 130" className="fret-diagram" style={{transform:hand?'scaleX(-1)':undefined}} role="img" aria-label={tr("{0} voicing for {1}",{0:type,1:sounding})}>{Array.from({length:6},(_,i)=><path key={i} d={'M20 '+(20+i*18)+'H200'} stroke="currentColor"/>)}<text x="4" y="34" fontSize="10" fill="currentColor">{fretBase+1}</text>{shape.map((f,i)=><g key={i}><path d={'M'+(30+i*(150/Math.max(1,shape.length-1)))+' 20V110'} stroke="currentColor"/>{f>=0?<circle cx={30+i*(150/Math.max(1,shape.length-1))} cy={f===0?10:29+(f-fretBase-1)*18} r="7" fill="var(--accent)"/>:<text x={26+i*30} y="12" fill="currentColor">×</text>}</g>)}</svg>}
 </section>;
}
