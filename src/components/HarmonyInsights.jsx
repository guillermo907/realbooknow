import Keycenter,{KeycenterIcon} from './Keycenter.jsx';
import HarmonizerSettings from './HarmonizerSettings.jsx';
import Icon from './Icon.jsx';
import {useSettings} from '../store/Store.jsx';
import {simpleCue,simpleHint,simplePlayNote,learningAnalysis,learningMaterials,learningMelodicSuggestions,chordScaleSummary,scaleStaffNotes,precedingScaleCollections} from '../lib/harmony-learning.js';
import HarmonySources from './HarmonySources.jsx';
import {useSite} from '../store/SiteProvider.jsx';
import {harmonyRecommendationSettings,harmonyLearningLevel,harmonyDisplaySettings,harmonyAnnotationLayout} from '../lib/harmony-settings.js';
import {resolveTheme} from '../store/themes.js';
import {placePitchTags,activePhraseSteps,insightSymbol,harmonyBarIndex,harmonyCardColors,keycenterCardColors,keycenterPalette,keycenterTimeline,sameAnnotationGeometry,sharedKeyPalette,adjustedNoteColor,harmonyPlaybackIndex,bindChordInsightClicks,paperAnnotationSpace,separateAnnotationLines,harmonyTagLayout} from '../lib/harmony-presentation.js';
import {onFirstView} from '../lib/intro-motion.js';
import React,{useCallback,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {useI18n} from '../store/LanguageProvider.jsx';
import {useFoldableViewport} from '../hooks/useFoldableViewport.js';
import {analyzeHarmony,insightPosition,selectHarmonyOccurrence} from '../lib/harmony-insights.js';
import {harmonyFunctionTone,visibleBracketGroups,progressionSegments,continuousProgressionSegments,progressionDisplayLabel,progressionBarLabel,clearNotationSegments} from '../lib/harmony-progressions.js';
import HarmonyProgressionCard from './HarmonyProgressionCard.jsx';

function ScaleFigure({notes}){
 // Treble staff, with middle C on the first ledger line below the staff.
 // Track letter changes so chromatic variants share the same staff position.
 let octave=0,previous=-1;
 return <span className="harmony-staff" aria-hidden="true">
  <svg className="harmony-clef" width="24" height="56" viewBox="0 0 24 56">
   <path d="M12 36C2 32 7 19 16 24C25 30 16 43 7 38C-3 32 5 23 11 17C16 12 17 6 14 3C7 9 12 18 13 26L16 44Q17 53 9 50"
    stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round"/>
   <circle cx="9" cy="48" r="3" fill="currentColor"/>
  </svg>
  {notes.map(({note,isTone,adjusted,common},i)=>{
   const letter='CDEFGAB'.indexOf(note[0]);
   if(letter<previous)octave+=7;
   const y=50-(octave+letter)*4;
   const accidental=note.slice(1)||(adjusted||letter===previous?'♮':'');
   previous=letter;
   return <span key={i} data-tone-note={isTone} data-adjusted-note={adjusted||undefined} data-common-note={common||undefined}>
    <svg width="24" height="56" viewBox="-12 0 24 56" overflow="visible">
     {(y>=50||y<=2)&&<path d={y>=50?'M-7 50H7':'M-7 2H7'} stroke="currentColor"/>}
     <g transform={`translate(0 ${y})`}>
      {accidental&&<text textAnchor="end" x="-6" y="3" fill="currentColor" fontSize="17" fontWeight="400">{pitchName(accidental)}</text>}
      <ellipse rx="5" ry="3.5" transform="rotate(-24)" stroke="currentColor" strokeWidth="1.6" fill={isTone?'currentColor':'var(--surface)'}/>
     </g>
    </svg>
    <span>{pitchName(note)}</span>
   </span>;
  })}
 </span>;
}

const noteText=items=>(items||[]).map(t=>t.note+' ('+t.degree+')').join(' · ');
const pitchName=note=>note.replaceAll('b','♭').replaceAll('#','♯');
function noteGuidance(event,tr,minorSymbol){
 const change=simplePlayNote(event);
 if(!change)return null;
 const note=pitchName(change.to),chord=insightSymbol(event.displaySymbol,minorSymbol);
 const play=tr('Play {0} on {1}',{0:note,1:chord});
 const reason=change.degree==='3'?tr('{0} is the major third of {1}.',{0:note,1:chord}):
  change.degree==='b9'?tr('{0} is the flat ninth of {1}.',{0:note,1:chord}):
  tr('{0} is a chord tone of {1} outside the home scale.',{0:note,1:chord});
 const swap=change.from&&tr('Use {0} instead of {1} just for this chord.',{0:note,1:pitchName(change.from)});
 const resolve=change.target&&event.nextChord&&tr('Resolve {0} to {1} on {2}',{0:note,1:pitchName(change.target),2:insightSymbol(event.nextChord,minorSymbol)});
 return {note,change,play,why:[reason,swap,resolve].filter(Boolean).join(' ')};
}

function NoteExplanation({anchor,text,segments,dismiss}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
  const el=ref.current;
  if(!el||!anchor?.isConnected)return;
  const place=()=>{
   const v=window.visualViewport;
   const viewport={left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||window.innerWidth,height:v?.height||window.innerHeight};
   const box=insightPosition(anchor.getBoundingClientRect(),280,el.offsetHeight,viewport,segments);
   for(const [key,value] of Object.entries(box))el.style[key]=value+'px';
  };
  const escape=e=>{if(e.key==='Escape')dismiss();};
  const observer=new ResizeObserver(place);observer.observe(el);place();
  window.addEventListener('resize',place);window.addEventListener('scroll',place,true);document.addEventListener('keydown',escape);
  return()=>{observer.disconnect();window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);document.removeEventListener('keydown',escape);};
 },[anchor,segments,dismiss]);
 return createPortal(<div ref={ref} className="harmony-note-explanation" role="tooltip">{text}</div>,document.body);
}

function SimpleNotes({event}){
 const {tr}=useI18n(),cue=event.simple||simpleCue(event);
 if(!cue)return <p>{tr('No suggestion for this chord.')}</p>;
 return <div className="simple-notes">
  <strong>{tr('On {0} only',{0:event.displaySymbol})}</strong>
  {cue.changes.map(n=><p key={n.degree}>
   <b>{n.from?n.from+' → '+n.to:n.to}</b> · {n.degree==='3'?tr('Major third'):n.degree==='b9'?tr('Flat ninth'):tr('Chord degree {0}',{0:n.degree})}
   {n.target&&<small>{tr('Resolve {0} to {1} on {2}',{0:n.to,1:n.target,2:event.nextChord})}</small>}
  </p>)}
  {(!cue.changes.length||cue.focus)&&<p>{simpleHint(event,tr)}</p>}
  {cue.focus&&<small>{tr('Stick to these chord tones here.')}</small>}
 </div>;
}
export function SharedTonality({tonality,guidance}){
 const {tr}=useI18n();
 return <aside className="harmony-shared-key" aria-label={tr(tonality?.reference?'Key reference':tonality?.singleChord?'Scale for this chord':'Shared key approach')}><small>{tr(tonality?.reference?'Key reference':tonality?.singleChord?'Scale for this chord':'Shared key approach')}</small>{tonality?<><strong>{guidance?guidance.play:tonality.reference?tonality.root+' '+tr(tonality.name):tr('Play {0} {1}',{0:tonality.root,1:tr(tonality.name)})}</strong>{guidance&&<p>{guidance.why}</p>}{tonality.simple&&!guidance&&<div className="simple-pitches">{tonality.notes.map(n=><b key={n.note}>{n.note}</b>)}</div>}<details><summary>{tr('How this relates to the chord')}</summary><p>{tr(tonality.why.text,tonality.why.params)}</p>{tonality.borrowed&&<p>{tr('This map comes from the parallel minor. It describes a borrowed color, not proof that the whole song has changed key.')}</p>}<p className="harmony-notes">{noteText(tonality.notes)}</p>{tonality.equivalentMode&&<p>{tr('Same notes as {0} {1}; a different tonal focus.',{0:tonality.chordRoot,1:tr(tonality.equivalentMode)})}</p>}<p className="harmony-caution">{tr(tonality.caution.text,tonality.caution.params)}</p><small>{tr('Rule references')}: {tonality.rules.join(', ')}</small></details><HarmonySources materialId={tonality.sourceMaterialId||"shared-tonality"} rules={tonality.rules} name={tonality.root+' '+tr(tonality.name)}/></>:<p>{tr('No unchanged shared scale is established here. Use the chord-specific options below.')}</p>}</aside>;
}
export function SharedKeyCard({group,onClose,cardRef,style,onChord,onSettings}){
 const {tr}=useI18n();return <section ref={cardRef} style={style} className="harmony-card" role="dialog" aria-modal="false" aria-labelledby="harmony-shared-heading" tabIndex={-1} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();onClose(true);}}}><header><div><small>{tr(group.tonality.reference?'Key reference':group.tonality.singleChord?'Scale for this chord':'Shared key approach')} · {tr('Bars {0}',{0:group.startMeasure===group.endMeasure?group.startMeasure+1:(group.startMeasure+1)+'–'+(group.endMeasure+1)})}</small><h2 id="harmony-shared-heading">{group.tonality.reference?'N.C. · '+group.tonality.root+' '+tr(group.tonality.name):tr('Play {0} {1}',{0:group.tonality.root,1:tr(group.tonality.name)})}</h2></div><div className="harmony-reader-actions">{onSettings&&<button type="button" className="icon-button" title={tr('Harmonizer settings')} aria-label={tr('Harmonizer settings')} onClick={onSettings}><Icon name="gear" size={19}/></button>}<button type="button" className="icon-button" aria-label={tr('Close harmony insights')} onClick={()=>onClose(true)}>×</button></div></header><SharedTonality tonality={{...group.tonality,equivalentMode:group.tonality.singleChord?group.tonality.equivalentMode:null}}/>{!group.tonality.reference&&!group.tonality.singleChord&&<p>{tr('Fewer scale changes; keep following the chord tones.')}</p>} {group.cues?.length>0&&<div className="simple-changes">{group.cues.map(e=><button key={e.eventId} onClick={()=>onChord(e.eventId)}><span>{tr('Bar {0}',{0:e.measure+1})} · {e.displaySymbol}</span><b>{simpleHint(e,tr)}</b></button>)}</div>}<div className="harmony-shared-chords">{group.eventIds.map((id,i)=><button type="button" key={id} onClick={()=>onChord(id)}>{group.eventSymbols?.[i]||id} ↗</button>)}</div></section>;
}
export function HarmonyCard({insight,onClose,follow,followAllowed=true,onFollow,cardRef,style,relatedProgressions=[],onProgression,recommendationSettings,learningLevel,onSettings}){
 const {tr}=useI18n(),[more,setMore]=useState(false);
 const guidance=learningLevel==='simple'?noteGuidance(insight,tr):null;
 const limits=harmonyRecommendationSettings(recommendationSettings);
 const text=m=>m?tr(m.text,m.params):'';
 const c=insight.chord,a=insight.interpretation;
 const materials=learningMaterials(insight,learningLevel),melodic=learningMelodicSuggestions(insight,learningLevel);
 const renderOption=option=><li key={insight.occurrenceId+':'+option.id} data-fit={option.fit}><details><summary><span>{option.root} {tr(option.name)}</span><small>{tr(option.type)} · {tr(option.fit)} · {tr(option.tension)} · {tr(option.difficulty)}</small></summary><p>{text(option.why)}</p>{option.parentMode&&<details className="harmony-parent-mode"><summary>{tr('Detailed chord mode')}: {option.parentMode.root} {tr(option.parentMode.name)}</summary><p>{tr('Same notes as {0} {1}; a different tonal focus.',{0:option.root,1:tr(option.name)})}</p><p>{noteText(option.parentMode.notes)}</p><p>{tr('Scale degrees are relative to {0}; chord tones and resolution targets still refer to {1}.',{0:option.root,1:c.symbol})}</p></details>}<p className="harmony-notes">{noteText(option.notes)}</p>{option.added?.length>0&&<p>{tr('Compared with {0}: add {1}; leave out {2}.',{0:tr(option.comparedWith),1:noteText(option.added),2:noteText(option.omitted)||'—'})}</p>}{option.colors?.length>0&&<p>{tr('Colors')}: {noteText(option.colors)}</p>}{option.parentCaution&&<p className="harmony-caution">{text(option.parentCaution)}</p>}{option.qualification&&<p className="harmony-caution">{text(option.qualification)}</p>}{option.targets.length>0&&<p>{tr('Resolution targets')}: {option.targets.map(x=>x.from+' → '+x.to).join(' · ')}</p>}{option.reentry&&<p>{text(option.reentry)}</p>}<small>{tr('Rule references')}: {option.rules.join(', ')}</small></details><HarmonySources materialId={option.sourceMaterialId||option.id} rules={option.rules} name={option.root+' '+tr(option.name)}/></li>;
 return <section ref={cardRef} style={style} className="harmony-card" data-tone={harmonyFunctionTone(insight)} role="dialog" aria-modal="false" aria-labelledby="harmony-heading" tabIndex={-1} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();onClose(true);}}}>
  <header><div><small>{tr('Harmony insights')} · {tr('Bar {0}',{0:insight.measure+1})}</small><h2 id="harmony-heading">{insight.displaySymbol||c?.symbol||tr('N.C.')} <span>{a.label.startsWith('Local ')?tr('Local {0}',{0:a.label.slice(6)}):tr(a.label)}</span></h2></div><div className="harmony-reader-actions">{onSettings&&<button type="button" className="icon-button" title={tr('Harmonizer settings')} aria-label={tr('Harmonizer settings')} onClick={onSettings}><Icon name="gear" size={19}/></button>}<button type="button" className="icon-button" aria-label={tr('Close harmony insights')} onClick={()=>onClose(true)}>×</button></div></header>
  <SharedTonality tonality={chordScaleSummary(insight,learningLevel)} guidance={guidance}/>
  {learningLevel==='simple'?<SimpleNotes event={insight}/>:<>
  <h3 className="harmony-category-heading">{tr('Scales and arpeggios')}</h3>
  <ol className="harmony-options">{materials.slice(0,more?limits.moreOptions:limits.fewerOptions).map(renderOption)}</ol>
  {Math.min(materials.length,limits.moreOptions)>limits.fewerOptions&&<button type="button" className="text-button" onClick={()=>setMore(v=>!v)}>{more?tr('Fewer options'):tr('More scale and arpeggio options')}</button>}
  {c?.symbol&&insight.displaySymbol!==c.symbol&&<small>{tr('Equivalent spelling: {0}',{0:c.symbol})}</small>}<p>{text(a.why)}</p><div className="harmony-meta"><span>{tr(a.confidence)}</span><span>{tr('Key')}: {a.globalKey}</span>{a.localKey&&<span>{tr('Local center')}: {a.localKey}</span>}</div>
  </>}
  {relatedProgressions.length>0&&<div className="harmony-related"><small>{tr('Hear the whole progression')}</small>{relatedProgressions.map(g=><button key={g.id} type="button" data-palette={g.colorIndex} onClick={()=>onProgression(g)}>{progressionDisplayLabel(g)} · {g.key}<span aria-hidden="true"> ↗</span></button>)}</div>}
  {learningLevel!=='simple'&&c?.supported&&<><p className="harmony-tones"><strong>{tr('Chord tones')}</strong><br/>{noteText(c.chordTones)}<br/><strong>{tr('Guide tones')}</strong><br/>{noteText(c.guideTones)||'—'}</p>{insight.resolution.length>0&&<p><strong>{tr('Resolve toward {0}',{0:insight.nextChord})}</strong><br/>{insight.resolution.map(x=>x.from+' → '+x.to).join(' · ')}</p>}</>}
  {melodic.length>0&&<details className="harmony-melodic"><summary>{tr('Melodic suggestions')} <small>{melodic.length}</small></summary><p>{tr('These are phrase-building devices, not additional scale or arpeggio choices.')}</p><ol className="harmony-options">{melodic.map(renderOption)}</ol></details>}
  <details className="harmony-context"><summary>{tr('Evidence, assumptions & sources')}</summary>{[...a.evidence,...a.alternatives,...insight.assumptions].map((m,i)=><p key={i}>{text(m)}</p>)}<p>{tr('Computed confidence describes the evidence in this chart. It is not independent expert certification.')}</p><p>{tr('Rule references')}: {insight.rules.join(', ')}</p><a href={(process.env.NEXT_PUBLIC_BASE_PATH||'')+'/harmony-insights-sources.json'} target="_blank" rel="noreferrer">{tr('Theory source registry')}</a></details>
  <label className="check-row harmony-follow"><input type="checkbox" checked={follow} disabled={!followAllowed} onChange={e=>onFollow(e.target.checked)}/>{tr('Follow harmony during playback')}</label>
 </section>;
}

export default function HarmonyInsights({barPick,song,settings,theme,offset,container,engine,range,start,onPosition=()=>{},onFollow=()=>{}}){
 const {site}=useSite(),{patchSettings}=useSettings();
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [notePreview,setNotePreview]=useState(null);
 const dismissNote=useCallback(()=>setNotePreview(null),[]);
 const learningLevel=harmonyLearningLevel(settings.harmonyLearningLevel),display=harmonyDisplaySettings(settings),annotation=harmonyAnnotationLayout(settings);
 const suggestionStyle={'--harmony-reading-font':annotation.readingFont+'px'};
 const {tr}=useI18n(),fold=useFoldableViewport(),card=useRef(),trigger=useRef(),manualFocus=useRef(false),followDismissed=useRef(false);
 const [railHost,setRailHost]=useState(null);
 const [activeOccurrence,setActiveOccurrence]=useState(null);
 const [selection,setSelection]=useState(null),[geometry,setGeometry]=useState([]),[position,setPosition]=useState({left:12,top:12,width:350,maxHeight:600}),[playContext,setPlayContext]=useState(null),[brackets,setBrackets]=useState([]),[previewGroup,setPreviewGroup]=useState(null),[railMeasure,setRailMeasure]=useState(null);
 // The audio subscriber only selects a precomputed occurrence. Musical analysis
 // runs on content, traversal settings or display transposition changes, not ticks.
 const liveTheme=useMemo(()=>theme||resolveTheme(settings),[theme,settings.theme,settings.customThemes]);
 const colors=useMemo(()=>harmonyCardColors(liveTheme),[liveTheme]);
 const keycenterSurfaceColors=useMemo(()=>keycenterCardColors(liveTheme),[liveTheme]);
 const keycenterColors=useMemo(()=>keycenterPalette(liveTheme,keycenterSurfaceColors['--surface']),[liveTheme,keycenterSurfaceColors]);
 const options=useMemo(()=>({displayTranspose:offset,spelling:settings.spelling,choruses:settings.choruses||song.choruses||1}),[offset,settings.spelling,settings.choruses,song.choruses]);
 const baseAnalysis=useMemo(()=>analyzeHarmony(song,options),[song.chart,song.key,song.meter,song.style,options]);
 const analysis=useMemo(()=>learningAnalysis(baseAnalysis,learningLevel),[baseAnalysis,learningLevel]);
 const playbackAnalysis=useMemo(()=>playContext?.range||playContext?.start?learningAnalysis(analyzeHarmony(song,{...options,...playContext}),learningLevel):analysis,[analysis,options,playContext,learningLevel]);
 const keycenterByOccurrence=useMemo(()=>keycenterTimeline(baseAnalysis),[baseAnalysis]);
 const writtenKeycenters=useMemo(()=>baseAnalysis.written?keycenterTimeline(baseAnalysis.written):null,[baseAnalysis]);
 const playbackIndex=useMemo(()=>harmonyPlaybackIndex(playbackAnalysis),[playbackAnalysis]);
 const live=playbackIndex.get(activeOccurrence),liveEvent=live?.event;
 const currentShared=liveEvent?.sharedTonality;
 const simple=learningLevel==='simple';
 const nextShared=simple&&live?playbackAnalysis.events[live.index+1]:live?.nextShared;
 const liveSharedItems=liveEvent?[{event:liveEvent,label:'Now playing'},{event:nextShared,label:'Up next'}].filter(x=>x.event):[];
 const liveProgressionItems=liveEvent?[{progression:live?.progressions[0],label:'Now playing'},{progression:live?.nextProgression,label:'Up next'}]:[];
 const liveSharedGroup=currentShared?analysis.sharedTonalityGroups.find(g=>g.tonality.id===currentShared.id&&g.eventIds.includes(liveEvent.eventId)):null;
 const keyColors=useMemo(()=>sharedKeyPalette(analysis.sharedTonalityGroups,liveTheme),[analysis,liveTheme]);
 const precedingScales=useMemo(()=>precedingScaleCollections(analysis.events,learningLevel),[analysis,learningLevel]);
 const precedingPlaybackScales=useMemo(()=>playbackAnalysis===analysis?precedingScales:precedingScaleCollections(playbackAnalysis.events,learningLevel),[playbackAnalysis,analysis,precedingScales,learningLevel]);
 const sharedGroup=selection?.sharedId?analysis.sharedTonalityGroups.find(g=>g.id===selection.sharedId):null;
 const selectedAnalysis=selection?.followed?playbackAnalysis:analysis;
 const insight=selection?selectedAnalysis.byOccurrence[selection.occurrenceId]||selectedAnalysis.byEvent[selection.eventId]?.[0]:null;
 const progression=selection?.progressionId?selectedAnalysis.byProgression[selection.progressionId]:null;
 const group=progression?selectedAnalysis.progressionGroups.find(g=>g.id===progression.writtenId):null;
 const relatedProgressions=insight?(selectedAnalysis.progressionsByEvent[insight.eventId]||[]).map(id=>selectedAnalysis.progressionGroups.find(g=>g.id===id)):[];
 const bracketGroups=useMemo(()=>visibleBracketGroups(analysis.progressionGroups,previewGroup||group?.id),[analysis,previewGroup,group?.id]);
 const cardIdentity=sharedGroup?.id||progression?.id||insight?.occurrenceId;
 const close=useCallback((restore=false)=>{followDismissed.current=true;setSelection(null);if(restore&&trigger.current?.isConnected)trigger.current.focus({preventScroll:true});},[]);
 useEffect(()=>{followDismissed.current=false;},[settings.harmonyFollow,song.id]);
 useEffect(()=>{setSelection(null);setPlayContext(null);setRailMeasure(null);setActiveOccurrence(null);},[song.id,song.chart]);
 useEffect(()=>{setRailMeasure(null);},[start,barPick]);
 useEffect(()=>{
  if(!engine)return;
  const update=()=>{const p=engine.getSnapshot();
   const id=['playing','paused'].includes(p.state)?p.barId+':e'+p.chord:null;
   setActiveOccurrence(old=>old===id?old:id);
   if(!id)return;
   const context={range:engine.range||null,start:engine.start||0};setPlayContext(old=>old&&old.start===context.start&&
    (old.range===context.range||(old.range&&context.range&&old.range[0]===context.range[0]&&old.range[1]===context.range[1]))?old:context);
   if(p.state!=='playing'||!settings.harmonyFollow||followDismissed.current)return;
   const current=playbackAnalysis.byOccurrence[id];
   if(current)setSelection(old=>{
    if(old?.progressionId){const present=playbackAnalysis.byProgression[old.progressionId];if(present?.members.some(m=>m.occurrenceId===id))return old;
     const next=playbackAnalysis.progressions.find(p=>!p.embedded&&p.members.some(m=>m.occurrenceId===id));if(next)return {progressionId:next.id,followed:true};}
    return old?.occurrenceId===id&&old?.followed?old:{eventId:current.eventId,occurrenceId:id,followed:true};
   });
  };update();return engine.subscribe(update);
 },[engine,settings.harmonyFollow,playbackAnalysis]);
 useLayoutEffect(()=>{
  const position=settings.harmonyPanelPosition||'bottom';
  const slot=document.querySelector?.(position==='bottom'?'.harmony-bottom-slot':`.harmony-side-slot[data-side="${position}"]`),side=slot?.closest?.(position==='bottom'?'.score-workspace':'.score-side');
  if(!slot||!side||!window.matchMedia){setRailHost(null);return;}
  const desktop=window.matchMedia('(min-width:761px) and (min-height:501px)');
  const update=()=>{const mode=document.documentElement?.dataset.foldLayout;
   const available=side.getBoundingClientRect().width>=120;
   const next=desktop.matches&&available&&fold.segments.length<=1&&(!mode||mode==='off')?slot:null;
   setRailHost(previous=>previous===next?previous:next);
  };
  const observer=new ResizeObserver(update);observer.observe(side);
  const posture=typeof MutationObserver==='undefined'?null:new MutationObserver(update);posture?.observe(document.documentElement,{attributes:true,attributeFilter:['data-fold-layout']});
  window.addEventListener('resize',update);update();return()=>{observer.disconnect();posture?.disconnect();window.removeEventListener('resize',update);};
 },[settings.harmonyPanelPosition,fold.segments]);
 useLayoutEffect(()=>{
  const root=container.current;if(!root)return;
  const host=root.closest('.paper-viewport')||root.closest('.chart-scroll');let raf;
  const update=()=>{const space=paperAnnotationSpace(root.closest('.paper-canvas'),{width:window.innerWidth,height:window.innerHeight}),bounds=space.bounds,items=[],rectangles={};
   const obstacles=[...root.querySelectorAll('.chord-root, .chord-quality, .section-marker, .measure-number, .ending, .staff-text, .navigation-sign')].map(el=>space.rect(el.getBoundingClientRect())).filter(r=>r.width>0&&r.height>0);
   for(const el of root.querySelectorAll('[data-measure]')){
    const index=+el.dataset.measure,rect=space.rect(el.getBoundingClientRect());
    const cells=[...el.querySelectorAll('[data-cell]')];
    for(const [j,cell] of cells.entries()){
     const candidates=analysis.byEvent[`m${index}:e${j}`];if(!candidates)continue;
     const cellRect=space.rect(cell.getBoundingClientRect());
     rectangles[`m${index}:e${j}`]={left:cellRect.left,right:cellRect.right??cellRect.left+cellRect.width,annotationY:rect.top-annotation.progressionOffset+annotation.tagHeight/2+1,clearance:20};
     // A single repeat glyph can stand for several changes. Retain
     // each pitch map in its own beat range above that glyph.
     if(cells.length===1&&candidates[0].repeatedMeasure&&analysis.byEvent[`m${index}:e1`]){
      for(let k=0;analysis.byEvent[`m${index}:e${k}`];k++){
       const id=`m${index}:e${k}`,event=analysis.byEvent[id][0];
       rectangles[id]={...rectangles[`m${index}:e0`],left:cellRect.left+cellRect.width*event.startFraction,right:cellRect.left+cellRect.width*(event.startFraction+event.durationFraction)};
      }
     }
     if(cell.querySelector?.('.chord.alternate'))continue;
     // The chart reserves an annotation lane above every measure. Keep every
     // marker interactive even when the fixed-paper layout is scaled down.
     const size=44;
     const r=cellRect,left=Math.max(bounds.left,Math.min(r.left+r.width/2-size/2,bounds.right-size)),top=Math.max(bounds.top,rect.top-annotation.dotOffset);
     items.push({id:`m${index}:e${j}`,index,j,size,tone:harmonyFunctionTone(candidates[0]),left,top,label:tr('Harmony insights for {0}, bar {1}',{0:candidates[0].chord?.symbol||'N.C.',1:index+1})});
    }
   }setGeometry(previous=>sameAnnotationGeometry(previous,items)?previous:items);
   const nextBrackets=bracketGroups.filter(g=>g.eventIds.some(id=>rectangles[id])).flatMap(g=>{
    const p=analysis.byProgression[g.occurrenceIds[0]];
    const pieces=continuousProgressionSegments(p.members,rectangles,obstacles);
    return pieces.filter((s,i)=>!pieces.some((q,j)=>j<i&&q.left<=s.left&&q.right>=s.right&&Math.abs(q.baseline-s.baseline)<4)).map((s,i)=>({...s,id:g.id+':'+i,groupId:g.id,number:g.number,colorIndex:g.colorIndex,left:Math.max(bounds.left,s.left),width:Math.max(0,Math.min(s.right,bounds.right)-Math.max(bounds.left,s.left)),top:s.baseline-1-annotation.tagHeight/2,kind:'progression',label:progressionDisplayLabel(g)})).filter(s=>s.width>=24&&s.top>=bounds.top&&s.top<bounds.bottom);
   });
   const shifted=Object.fromEntries(Object.entries(rectangles).map(([id,r])=>[id,{...r,annotationY:r.annotationY-annotation.lineStep}]));
   for(const g of analysis.sharedTonalityGroups){
    if(g.playbackOnly)continue;
    const members=g.eventIds.map(eventId=>({eventId}));
    for(const [i,piece] of progressionSegments(members,shifted).flatMap(s=>clearNotationSegments(s,obstacles,2)).entries()){
     const left=Math.max(bounds.left,piece.left),width=Math.min(piece.right,bounds.right)-left,top=piece.baseline-1-annotation.tagHeight/2;
     if(width>=24&&top>=bounds.top&&top<bounds.bottom)nextBrackets.push({...piece,id:g.id+':'+i,groupId:g.id,kind:'shared',label:(g.tonality.reference?'N.C. · ':'')+g.tonality.root+' '+tr(g.tonality.name),left,width,top});
    }
   }
   const lines=separateAnnotationLines(nextBrackets);
   setBrackets(previous=>sameAnnotationGeometry(previous,lines)?previous:lines);
  };
  const schedule=event=>{if(event?.type==='scroll'&&(card.current?.contains(event.target)||event.target?.closest?.('.harmony-progression-rail')))return;cancelAnimationFrame(raf);raf=requestAnimationFrame(update);};
  const observer=new ResizeObserver(schedule);observer.observe(root);observer.observe(host);
  // Paper fitting commits its transform after measuring the viewport. The
  // unscaled article can keep identical dimensions, so observe the fitted frame
  // and the canvas transform rather than stopping at the earlier host resize.
  const frame=root.closest('.paper-frame'),canvas=root.closest('.paper-canvas');
  if(frame)observer.observe(frame);
  const transformObserver=canvas&&typeof MutationObserver!=='undefined'?new MutationObserver(schedule):null;
  transformObserver?.observe(canvas,{attributes:true,attributeFilter:['style']});
  window.addEventListener('resize',schedule);update();
  return()=>{cancelAnimationFrame(raf);observer.disconnect();transformObserver?.disconnect();window.removeEventListener('resize',schedule);};
 },[analysis,container,tr,bracketGroups,settings.harmonyPanelPosition,display.harmonySuggestionSize]);
 useLayoutEffect(()=>{
  if(!cardIdentity||!card.current)return;
  const update=()=>{
   const cue=sharedGroup?document.querySelector?.(`[data-harmony-shared="${sharedGroup.id}"]`):insight?document.querySelector?.(`[data-harmony-event="${insight.eventId}"]`):document.querySelector?.(`[data-harmony-progression="${group.id}"]`),anchor=cue?.getBoundingClientRect()||trigger.current?.getBoundingClientRect()||{left:12,top:12,width:44,height:44};
   const v=window.visualViewport,viewport={left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||window.innerWidth,height:v?.height||window.innerHeight};
   const next=insightPosition(anchor,360,card.current.offsetHeight||420,viewport,fold.segments);
   setPosition(previous=>Object.keys(next).every(key=>previous[key]===next[key])?previous:next);
  };
  const observer=new ResizeObserver(update);observer.observe(card.current);window.addEventListener('resize',update);window.addEventListener('scroll',update,true);window.visualViewport?.addEventListener('resize',update);window.visualViewport?.addEventListener('scroll',update);update();
  if(manualFocus.current){card.current.focus({preventScroll:true});manualFocus.current=false;}
  return()=>{observer.disconnect();window.removeEventListener('resize',update);window.removeEventListener('scroll',update,true);window.visualViewport?.removeEventListener('resize',update);window.visualViewport?.removeEventListener('scroll',update);};
 },[cardIdentity,fold.segments,geometry]);
 useEffect(()=>{
  if(!cardIdentity)return;
  const down=e=>{if(e.target?.closest?.('.harmony-settings-dialog, [data-harmony-settings], .harmony-keycenter'))return;if(!card.current?.contains(e.target)&&!e.target.closest?.('[data-harmony-event], [data-harmony-progression], [data-harmony-shared], [data-harmony-chord-event]'))close();};
  const key=e=>{if(e.key==='Escape'){if(e.target?.closest?.('.harmony-source-info[open], .harmony-settings-dialog'))return;e.preventDefault();e.stopPropagation();close(true);}};
  document.addEventListener('pointerdown',down);document.addEventListener('keydown',key,true);return()=>{document.removeEventListener('pointerdown',down);document.removeEventListener('keydown',key,true);};
 },[cardIdentity,close]);
 const bars=useMemo(()=>harmonyBarIndex(analysis),[analysis]);
 function openProgression(g,origin=null,fromCard=false){
  const playing=['playing','paused'].includes(engine?.getSnapshot().state);
  let source=fromCard?selectedAnalysis:playing?playbackAnalysis:analysis;
  let found=source.progressionGroups.find(x=>x.id===g.id);if(!found){source=analysis;found=g;}
  const pool=found.occurrenceIds.map(id=>source.byProgression[id]);
  const current=fromCard?insight?.occurrenceId:playing?engine.getSnapshot().barId+':e'+engine.getSnapshot().chord:null;
  const chosen=pool.find(p=>p.members.some(m=>m.occurrenceId===current))||pool[0];
  if(origin)trigger.current=origin;manualFocus.current=true;followDismissed.current=false;
  if(!liveEvent&&!currentProgressions.has(found.id))setRailMeasure(chosen.startMeasure);
  setSelection({progressionId:chosen.id,followed:source===playbackAnalysis});
 }
 const measureNumbers=useMemo(()=>[...bars.keys()],[bars]);
 const candidateMeasure=liveEvent?.measure??railMeasure??start??insight?.measure??0;
 const currentMeasure=bars.has(candidateMeasure)?candidateMeasure:measureNumbers[0];
 const bar=bars.get(currentMeasure),railChords=bar?.chords||[];
 const focusEvent=liveEvent||(insight?.measure===currentMeasure?insight:railChords[0]);
 // A loop or playback starting mid-song must keep the full chart's key context.
 const originalEvent=focusEvent&&baseAnalysis.byOccurrence[focusEvent.occurrenceId];
 const chartEvent=originalEvent?.eventId===focusEvent?.eventId?originalEvent:
  baseAnalysis.byEvent[focusEvent?.eventId]?.find(e=>e.chorus===focusEvent.chorus)||
  baseAnalysis.byEvent[focusEvent?.eventId]?.[0]||baseAnalysis.written?.byEvent[focusEvent?.eventId]?.[0];
 const keycenter=keycenterByOccurrence.get(chartEvent?.occurrenceId)||writtenKeycenters?.get(chartEvent?.occurrenceId);
 const center=keycenter?.center||baseAnalysis.key;
 const centerScale=keycenter?.scale;
 const currentSharedGroups=new Set(liveEvent?(liveSharedGroup?[liveSharedGroup.id]:[]):bar?.scales.map(g=>g.id));
 const currentProgressions=new Set(live?live.progressions.map(p=>p.writtenId):bar?.progressions.map(g=>g.id));
 const railRef=useRef(null);
 const introPlayed=useRef(false);
 const panelGradient=harmonyRecommendationSettings(site.harmonyInsights).panelGradient;
 useEffect(()=>{
  if(!panelGradient||introPlayed.current)return;
  return onFirstView(railRef.current,rail=>{
   introPlayed.current=true;
   rail.dataset.intro='true';
  });
 },[railHost,panelGradient]);
 function openLiveShared(event,origin){
  const g=analysis.sharedTonalityGroups.find(g=>g.tonality.id===event.sharedTonality?.id&&g.eventIds.includes(event.eventId));
  if(g&&!simple)openShared(g,origin);else{trigger.current=origin;manualFocus.current=true;followDismissed.current=false;setSelection({eventId:event.eventId,occurrenceId:event.occurrenceId,followed:true});}
 }
 function openLiveProgression(p,origin){trigger.current=origin;manualFocus.current=true;followDismissed.current=false;setSelection({progressionId:p.id,followed:true});}
 function openShared(g,origin){
  if(!liveEvent&&!currentSharedGroups.has(g.id))setRailMeasure(g.startMeasure);
  trigger.current=origin;manualFocus.current=true;followDismissed.current=false;setSelection({sharedId:g.id});}
 function openChord(eventId,origin){
  trigger.current=origin;manualFocus.current=true;followDismissed.current=false;
  const inPlayback=['playing','paused'].includes(engine?.getSnapshot().state)&&playbackAnalysis.byEvent[eventId];
  const item=selectHarmonyOccurrence(inPlayback||analysis.byEvent[eventId],engine?.getSnapshot());
  if(!item)return;
  setRailMeasure(item.measure);
  setSelection({eventId,occurrenceId:item.occurrenceId,followed:!!inPlayback});
 }
 useEffect(()=>{
  const root=container.current;if(!root)return;
  return bindChordInsightClicks(root,analysis.byEvent,openChord,item=>tr('Harmony insights for {0}, bar {1}',{0:item.chord?.symbol||'N.C.',1:item.measure+1}));
 },[analysis,playbackAnalysis,container,engine,tr]);
 useEffect(()=>{
  const cells=container.current?.querySelectorAll('[data-harmony-chord-event]')||[];
  for(const cell of cells)if(cell.dataset.harmonyChordEvent===insight?.eventId)cell.dataset.insightSelected='true';else delete cell.dataset.insightSelected;
  return()=>{for(const cell of cells)delete cell.dataset.insightSelected;};
 },[container,insight?.eventId,analysis]);
 const visibleBrackets=useMemo(()=>{
  const lines=harmonyTagLayout(brackets.filter(b=>b.kind==='shared'?display.harmonyShowScales:display.harmonyShowProgressions));
  if(!simple||!display.harmonyShowScales)return lines;
  const centers=new Map(geometry.map(cue=>[cue.id,cue.left+cue.size/2]));
  return lines.map(line=>{
   if(line.kind!=='shared')return line;
   const pitches=line.eventIds.flatMap(eventId=>{
    const change=simplePlayNote(analysis.byEvent[eventId]?.[0]),center=centers.get(eventId);
    return change&&center!=null?[{eventId,center,note:pitchName(change.to)}]:[];
   });
   return placePitchTags(line,pitches,annotation.font);
  });
 },[brackets,display.harmonyShowScales,display.harmonyShowProgressions,simple,geometry,analysis,annotation.font]);
 function explanationHandlers(tip){
  if(!tip)return {};
  const show=e=>setNotePreview({anchor:e.currentTarget,text:tip.why});
  return {
   onPointerEnter:e=>{if(e.pointerType!=='touch')show(e);},onPointerLeave:dismissNote,
   onFocus:e=>{if(e.currentTarget.matches(':focus-visible'))show(e);},onBlur:dismissNote
  };
 }
 const overlay=<div style={{'--harmony-tag-font':annotation.font+'px','--harmony-tag-line-height':annotation.lineHeight+'px','--harmony-tag-height':annotation.tagHeight+'px','--harmony-stroke-middle':annotation.tagHeight/2+'px'}} className="harmony-cues" data-space="paper" aria-label={tr('Harmony insights')}>
  <div className="harmony-brackets">{visibleBrackets.map(b=>{
   const shared=b.kind==='shared',g=shared?analysis.sharedTonalityGroups.find(g=>g.id===b.groupId):analysis.progressionGroups.find(g=>g.id===b.groupId);
   if(!g)return null;
   const compactScale=shared&&!g.tonality.reference&&b.labelWidth<Math.min(155,b.label.length*annotation.font*.6+32);
   const abbreviation=compactScale&&({harmonicMinor:'HM',phrygianDominant:'Phryg. dom.',wholeHalf:'W–H dim.',halfWhole:'H–W dim.',
    lydianDominant:'Lyd ♭7',mixolydian:'Mix',lydian:'Lyd',dorian:'Dor',aeolian:g.tonality.singleChord?'Aeol':'min',ionian:g.tonality.singleChord?'Ion':'maj',phrygian:'Phr',locrian:'Loc',
    melodicMinor:'MM',lydianAugmented:'Lyd ♯5',mixolydianB6:'Mix ♭6',wholeTone:'WT',altered:'Alt',susPentatonic:'Sus',susB9:'Sus ♭9',susB13:'Sus ♭13'})[g.tonality.collection];
   const caption=abbreviation?g.tonality.root+' '+(b.labelWidth<95?abbreviation.replace('Phryg. dom.','PD').replace('W–H dim.','W–H'):abbreviation):b.label;
   return <button key={b.id} type="button" className={'harmony-line-trigger '+(shared?'harmony-key-line':'harmony-progression-line')} data-compact={b.labelWidth<(shared?88:45)||undefined} data-palette={shared?undefined:b.colorIndex} data-harmony-shared={shared?g.id:undefined} data-harmony-progression={!shared?g.id:undefined} data-current={shared?currentSharedGroups.has(g.id):currentProgressions.has(g.id)} aria-haspopup="dialog" aria-expanded={shared?sharedGroup?.id===g.id:group?.id===g.id} aria-label={tr('Open {0} insights',{0:b.label})} title={tr('Open {0} insights',{0:b.label})} style={{left:b.left,top:b.top,width:b.width,'--harmony-tag-max':b.labelWidth+'px','--harmony-stroke-offset':-(b.strokeTrack||0)*4+'px',...(shared?{'--harmony-ink':keyColors[g.tonality.id]}:{})}} onKeyDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();shared?openShared(g,e.currentTarget):openProgression(g,e.currentTarget);}}>{(shared||b.showLabel!==false)&&<span className="harmony-tag"><span className="harmony-tag-label">{caption}</span><b aria-hidden="true">ⓘ</b></span>}</button>;
  })}</div>
  {visibleBrackets.flatMap(line=>(line.tags||[]).map(tag=>{
   const event=analysis.byEvent[tag.eventId][0],tip=noteGuidance(event,tr,settings.minorSymbol);
   return <button type="button" className="harmony-pitch-tag" key={tag.eventId}
    style={{left:tag.left,top:line.top,width:tag.width,fontSize:tag.font,'--harmony-ink':keyColors[event.sharedTonality.id]}}
    data-harmony-event={tag.eventId} data-current={liveEvent?.eventId===tag.eventId}
    aria-label={tip.play+'. '+tip.why} aria-haspopup="dialog" aria-expanded={insight?.eventId===tag.eventId}
    {...explanationHandlers(tip)} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape')dismissNote();}}
    onClick={e=>{e.stopPropagation();dismissNote();openChord(tag.eventId,e.currentTarget);}}>+{tag.note}</button>;
  }))}
  {display.harmonyShowChordDots&&geometry.map(cue=><button key={cue.id} type="button" data-tone={cue.tone} data-harmony-event={cue.id} className="harmony-cue" data-current={liveEvent?.eventId===cue.id} style={{left:cue.left,top:cue.top,height:24}} aria-label={cue.label} aria-haspopup="dialog" aria-expanded={insight?.eventId===cue.id} onKeyDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();openChord(cue.id,e.currentTarget);}}><span aria-hidden="true"/></button>)}
 </div>;
 const barIndex=measureNumbers.indexOf(currentMeasure);
 const barLabel=n=>tr('Bar {0}',{0:n+1});
 const symbol=e=>e.displaySymbol?insightSymbol(e.displaySymbol,settings.minorSymbol):tr('N.C.');
 const barOptions=useMemo(()=>measureNumbers.map(n=><option key={n} value={n}>{barLabel(n)} · {bars.get(n).chords.map(symbol).join(' · ')}</option>),[bars,measureNumbers,tr,settings.minorSymbol]);
 function adjacentBar(direction){
  const n=measureNumbers[barIndex+direction],previous=direction<0;
  const label=tr(previous?'Previous bar':'Next bar');
  return <button type="button" disabled={n==null} aria-label={label} title={n==null?label:barLabel(n)+' · '+bars.get(n).chords.map(symbol).join(' · ')} onClick={()=>setRailMeasure(n)}>
   <Icon name={previous?'back':'chevron'} size={15}/>
   {n!=null&&<span>{symbol(previous?bars.get(n).chords.at(-1):bars.get(n).chords[0])}</span>}
  </button>;
 }
 // Show each scale once in musical order, including local options between
 // shared passages. Keep the chord link when no shared group exists.
 const scaleItems=liveEvent?liveSharedItems:[];
 if(!liveEvent&&bar){
  const seen=new Set();
  for(const event of railChords){
   // A temporary pitch belongs only to its own chord, even in a split bar.
   if(simple&&simplePlayNote(event)){scaleItems.push({event});continue;}
   const matches=bar.scales.filter(g=>g.eventIds.includes(event.eventId));
   if(!matches.length)scaleItems.push({event});
   for(const g of matches)if(!seen.has(g.id)){seen.add(g.id);scaleItems.push({event,g});}
  }
 }
 useEffect(()=>{dismissNote();},[currentMeasure,learningLevel,liveEvent,song.id,railHost,analysis,display.harmonyShowScales,dismissNote]);
 const phraseItems=liveEvent?liveProgressionItems.filter(item=>item.progression):
  (bar?.progressions||[]).map(g=>({g,progression:analysis.byProgression[g.occurrenceIds[0]]}));
 const functionLabels={tonic:'Tonic',predominant:'Predominant',dominant:'Dominant',suspended:'Suspended',chromatic:'Chromatic'};
 const rail=<section ref={railRef} style={suggestionStyle} data-gradient={panelGradient} data-tracking={!!liveEvent} className="harmony-progression-rail" data-simple={simple||undefined} aria-label={tr('Progressions and chord colors')}>
   {panelGradient&&<span className="harmony-gradient-motion" aria-hidden="true" onAnimationEnd={event=>{delete event.currentTarget.parentElement.dataset.intro;}}/>}
   <div className="harmony-position" role="group" aria-label={tr('Insights panel position')}>{[['bottom','Bottom'],['left','Left'],['right','Right']].map(([position,label])=><button type="button" key={position} aria-pressed={(settings.harmonyPanelPosition||'bottom')===position} aria-label={tr(label)} title={tr(label)} onClick={()=>onPosition(position)}><Icon name={'dock'+label} size={16}/></button>)}</div>
   <div className="harmony-inspector">
    <div className="harmony-browser">
     <div className="harmony-learning-toolbar"><strong><Icon name="harmonyInsights" size={18}/>{tr('Shared key approach')}</strong><button type="button" className="harmony-settings-trigger" data-harmony-settings title={tr('Harmonizer settings')} aria-label={tr('Harmonizer settings')} onClick={()=>setSettingsOpen(true)}><span>{tr({simple:'Simple',beginner:'Basic',intermediate:'Intermediate',advanced:'Advanced'}[learningLevel])}</span><Icon name="gear" size={19}/></button></div>
     <div className="harmony-navigation">
     {liveEvent?<div className="harmony-playing"><i aria-hidden="true"/>{tr('Now playing')} · {barLabel(currentMeasure)}</div>:bar&&
      <div className="harmony-bar-nav" onKeyDown={e=>e.stopPropagation()}>
       {adjacentBar(-1)}
       <label>{barLabel(currentMeasure)}<Icon name="chevron" size={13}/>
        <select aria-label={tr('Choose a bar for chord insights')} value={currentMeasure} onChange={e=>setRailMeasure(+e.target.value)}>
         {barOptions}
        </select>
       </label>
       {adjacentBar(1)}
      </div>}
     {!display.harmonyShowKeycenter&&center&&
      <button type="button" className="keycenter-restore" title={tr('Show Keycenter')} aria-label={tr('Show Keycenter')} onClick={()=>patchSettings({harmonyShowKeycenter:true})}>
       <KeycenterIcon center={center} colors={keycenterSurfaceColors}/>
      </button>}
     </div>
    </div>
    <div className="harmony-shared-list">
     {scaleItems.map(({event,g,label})=>{
      const scale=g?.tonality||chordScaleSummary(event,learningLevel),upcoming=label==='Up next';
      const tip=simple?noteGuidance(event,tr,settings.minorSymbol):null;
      const name=scale?(scale.reference?'N.C. · ':'')+pitchName(scale.root)+' '+tr(scale.name):tr('No suggestion for this chord.');
      const scope=g&&g.startMeasure!==g.endMeasure?tr('Bars {0}',{0:(g.startMeasure+1)+'–'+(g.endMeasure+1)}):barLabel(event.measure);
      const chordName=liveEvent||scaleItems.length>1?symbol(event):null;
      const showScope=upcoming||g?.startMeasure!==g?.endMeasure;
      const tones=(liveEvent?[event]:railChords.filter(e=>g?g.eventIds.includes(e.eventId):e===event)).flatMap(e=>e.chord?.chordTones||[]);
      const sharedInk=keyColors[scale?.id]||liveTheme.accent;
      const previousScale=(liveEvent?precedingPlaybackScales:precedingScales).get(event.occurrenceId);
      const previousInk=previousScale&&(keyColors[previousScale.id]||liveTheme.accent);
      const changedCollection=previousScale&&scale&&(
       previousScale.notes.some(n=>!scale.notes?.some(m=>m.pc===n.pc))||
       scale.notes?.some(n=>!previousScale.notes.some(m=>m.pc===n.pc))
      );
      const showCommon=!upcoming&&changedCollection&&previousInk!==sharedInk;
      const staffNotes=upcoming?[]:scaleStaffNotes(scale,tones,tip?.change,showCommon?previousScale:null);
      const highlighted=staffNotes.filter(n=>n.isTone).map(n=>pitchName(n.note));
      const adjusted=staffNotes.find(n=>n.adjusted);
      const commonNotes=staffNotes.filter(n=>n.common).map(n=>pitchName(n.note));
      const hint=simple&&liveEvent&&event.simple&&!tip?simpleHint(event,tr):null;
      const caption=scale&&tr(scale.reference?'Key reference':upcoming?'Next scale':'Recommended scale');
      const chordLabel=chordName?tr(liveEvent&&!upcoming?'Current chord':'Chord'):null;
      return <button type="button" key={label||g?.id||event.eventId} data-current={!upcoming} aria-current={upcoming?undefined:'step'}
       data-harmony-shared={g?.id} data-harmony-event={g?undefined:event.eventId} aria-haspopup="dialog"
       aria-expanded={g?sharedGroup?.id===g.id:insight?.eventId===event.eventId}
       style={{'--shared-ink':sharedInk,'--adjusted-note-ink':adjustedNoteColor(liveTheme,sharedInk),...(commonNotes.length?{'--previous-scale-ink':previousInk}:{})}}
       aria-label={[label&&tr(label),caption,tip?tip.play:scale?.reference?name:scale?tr('Play {0} {1}',{0:scale.root,1:tr(scale.name)}):name,chordLabel,chordName,(showScope||tip)&&scope,staffNotes.map(n=>pitchName(n.note)).join(' '),tip?.why,highlighted.length?tr('Chord tones')+' '+highlighted.join(' '):null,adjusted&&tr('Modified note')+' '+pitchName(adjusted.note),commonNotes.length?tr('Common notes')+' '+commonNotes.join(' '):null,hint].filter(Boolean).join(' · ')}
       {...explanationHandlers(tip)}
       onClick={e=>{dismissNote();if(liveEvent)openLiveShared(event,e.currentTarget);else if(g)openShared(g,e.currentTarget);else openChord(event.eventId,e.currentTarget);}}>
       {caption&&<span className="harmony-scale-caption"><small>{caption}</small>
        {highlighted.length>0&&<small className="harmony-tone-key">{tr('Chord tones')}</small>}
        {adjusted&&<small className="harmony-adjusted-key">{tr('Modified note')}</small>}
        {commonNotes.length>0&&<small className="harmony-common-key">{tr('Common notes')}</small>}
       </span>}
       <span className="harmony-scale-title">
        {tip?<span className="harmony-note-title"><strong>{name}</strong><b>{tip.change.from?pitchName(tip.change.from)+' → ': '+'}{tip.note}</b><Icon name="noteInfo" size={16}/></span>:<strong>{name}</strong>}
        {(chordName||showScope)&&<small>{chordName&&<>{chordLabel} <b>{chordName}</b></>}{chordName&&showScope&&' · '}{showScope&&scope}</small>}
       </span>
       {staffNotes.length>0&&<ScaleFigure notes={staffNotes}/>}
       {tip?<span className="harmony-play-note">{upcoming&&tr(label)+' · '}{tip.play}</span>:
        hint&&<span className="simple-hint">{hint}</span>}
      </button>;
     })}
     {liveEvent&&!nextShared&&<small>{tr(simple?'End of chart':'No further shared-key change detected.')}</small>}
     {!scaleItems.length&&<small>{tr('No suggestion for this chord.')}</small>}
    </div>
    {!liveEvent&&bar&&<div className="harmony-chord-rail">
     <div className="harmony-chord-list" role="group" aria-label={tr('Chord insights')}>
      {railChords.map(item=>{
       const tone=harmonyFunctionTone(item),notes=item.chord?.chordTones?.map(n=>pitchName(n.note)).join(' · ');
       return <button key={item.eventId} type="button" data-tone={tone} data-harmony-event={item.eventId}
        aria-haspopup="dialog" aria-expanded={insight?.eventId===item.eventId} onKeyDown={e=>e.stopPropagation()} onClick={e=>openChord(item.eventId,e.currentTarget)}>
        <span className="harmony-caption">{tr(railChords.length===1?'Current chord':'Chord')}</span>
        <span className="harmony-chord-title"><strong>{symbol(item)}</strong>{functionLabels[tone]&&<small>{tr(functionLabels[tone])}</small>}</span>
        {simple&&item.simple?<span className="simple-hint">{simpleHint(item,tr)}</span>:notes&&<span className="harmony-tone-notes"><span className="harmony-caption">{tr('Chord tones')}</span> {notes}</span>}
       </button>;
      })}
     </div>
    </div>}
    {phraseItems.length>0&&<div className="harmony-progression-list" role="group" aria-label={tr('Progressions')}>
     {phraseItems.map(({g,progression:p,label})=>{
      const upcoming=label==='Up next',id=p.writtenId;
      const active=activePhraseSteps(p,currentMeasure,liveEvent?.occurrenceId);
      const palette=g?.colorIndex??playbackAnalysis.progressionGroups.find(x=>x.id===id)?.colorIndex??0;
      return <button key={label||id} type="button" data-palette={palette} data-harmony-progression={id} data-current={!upcoming}
       aria-current={upcoming?undefined:'step'} aria-haspopup="dialog" aria-expanded={group?.id===id}
       onMouseEnter={()=>setPreviewGroup(id)} onMouseLeave={()=>setPreviewGroup(null)} onFocus={()=>setPreviewGroup(id)} onBlur={()=>setPreviewGroup(null)}
       onKeyDown={e=>e.stopPropagation()} onClick={e=>g?openProgression(g,e.currentTarget):openLiveProgression(p,e.currentTarget)}>
       <span className="harmony-caption">{tr('Progression')}</span>
       <span className="harmony-phrase-title"><strong><Icon name="progression" size={16}/>{progressionDisplayLabel(p)} · {insightSymbol(p.key,settings.minorSymbol)}</strong>
        <small>{upcoming&&tr(label)+' · '}{tr('Bars {0}',{0:progressionBarLabel(p)})}</small></span>
       {!upcoming&&<span className="harmony-route">{p.steps.map((step,i)=>
        <span key={step.occurrenceId}>{i>0&&<Icon name="chevron" size={12}/>}<span data-active={active.has(i)}>{symbol(step)}</span></span>)}</span>}
      </button>;
     })}
    </div>}
   </div>
  </section>;
 return <>
  {display.harmonyShowKeycenter&&center&&typeof document!=='undefined'&&
   createPortal(<Keycenter font={settings.font} center={center} scale={centerScale} colors={keycenterSurfaceColors} palette={keycenterColors} container={container} onHide={()=>patchSettings({harmonyShowKeycenter:false})}/>,container.current?.closest('.main')||document.body)}
  {settingsOpen&&typeof document!=='undefined'&&createPortal(<HarmonizerSettings display={display} onDisplay={patchSettings} level={learningLevel} maxLevel={settings.harmonyMaxLevel} onLevel={harmonyLearningLevel=>patchSettings({harmonyLearningLevel})} follow={settings.harmonyFollow} followAllowed={settings.harmonyFollowAllowed} onFollow={onFollow} onClose={()=>setSettingsOpen(false)}/>,document.body)}
  {typeof document!=='undefined'&&createPortal(overlay,container.current?.closest('.paper-canvas')||document.body)}
  {railHost?createPortal(rail,railHost):rail}
  {notePreview&&!cardIdentity&&<NoteExplanation {...notePreview} segments={fold.segments} dismiss={dismissNote}/>}
  {analysis.error&&<p className="warning">{analysis.written?tr(analysis.error):tr('Harmony analysis unavailable: {0}',{0:tr(analysis.error)})}</p>}
  {sharedGroup&&typeof document!=='undefined'&&createPortal(<SharedKeyCard onSettings={()=>setSettingsOpen(true)} key={sharedGroup.id} group={sharedGroup} onClose={close} cardRef={card} style={{...colors,...suggestionStyle,...position,'--harmony-ink':keyColors[sharedGroup.tonality.id]}} onChord={id=>openChord(id,trigger.current)}/>,document.body)}
  {progression&&typeof document!=='undefined'&&createPortal(<HarmonyProgressionCard learningLevel={learningLevel} onSettings={()=>setSettingsOpen(true)} key={group.id} progression={progression} group={group} onChord={item=>{manualFocus.current=true;setRailMeasure(item.measure);setSelection(old=>({eventId:item.eventId,occurrenceId:item.occurrenceId,followed:old?.followed}));}} onClose={close} follow={settings.harmonyFollow} followAllowed={settings.harmonyFollowAllowed} onFollow={onFollow} cardRef={card} style={{...colors,...suggestionStyle,...position}}/>,document.body)}
  {insight&&typeof document!=='undefined'&&createPortal(<HarmonyCard learningLevel={learningLevel} onSettings={()=>setSettingsOpen(true)} key={insight.eventId} recommendationSettings={site.harmonyInsights} insight={insight} relatedProgressions={relatedProgressions} onProgression={g=>openProgression(g,null,true)} onClose={close} follow={settings.harmonyFollow} followAllowed={settings.harmonyFollowAllowed} onFollow={onFollow} cardRef={card} style={{...colors,...suggestionStyle,...position}}/>,document.body)}
 </>;
}
