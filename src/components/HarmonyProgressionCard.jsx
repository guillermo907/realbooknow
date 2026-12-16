import {simpleHint} from '../lib/harmony-learning.js';
import Icon from './Icon.jsx';
import {harmonyLearningLevel} from '../lib/harmony-settings.js';
import HarmonySources from './HarmonySources.jsx';
import React from 'react';
import {useI18n} from '../store/LanguageProvider.jsx';
import {harmonyFunctionTone,progressionBarLabel,progressionDisplayLabel} from '../lib/harmony-progressions.js';

const noteText=notes=>(notes||[]).map(t=>t.note+' ('+t.degree+')').join(' · ');
export default function HarmonyProgressionCard({progression,group,onChord,onClose,cardRef,style,follow=false,followAllowed=true,onFollow=()=>{},learningLevel,onSettings}){
 const {tr}=useI18n(),text=m=>m?tr(m.text,m.params):'';
 const materials=progression.strategies.filter(s=>s.category!=='melodic'&&(harmonyLearningLevel(learningLevel)!=='beginner'||s.difficulty!=='advanced')),melodic=progression.strategies.filter(s=>s.category==='melodic');
 const renderStrategy=s=><li key={s.id} data-fit={s.fit}><details><summary><span>{s.collection?s.root+' '+tr(s.collection):tr(s.name)}</span><small>{tr(s.fit)} · {tr(s.tension)} · {tr(s.difficulty)}</small></summary><p>{text(s.why)}</p>{s.notes&&<p className="harmony-notes"><strong>{s.root} {tr(s.collection)}</strong><br/>{noteText(s.notes)}</p>}{s.paths?.map((path,i)=><p key={i} className="harmony-line">{path.notes.map(n=>n.note).join(' → ')}</p>)}<div className="harmony-phrase-steps">{s.steps.map((step,i)=><div key={step.occurrenceId||i}><strong>{step.symbol}</strong>{step.collection&&<span>{tr(step.collection)}</span>}{s.id!=='tonal-map'&&s.id!=='guide-lines'&&<small>{noteText(step.notes)}</small>}{step.add?.length>0&&<small>{tr('Add {0}',{0:noteText(step.add)})}</small>}{step.omit?.length>0&&<small>{tr('Set aside {0}',{0:noteText(step.omit)})}</small>}{step.targets?.length>0&&<small>{step.targets.map(t=>t.from+' → '+t.to).join(' · ')}</small>}{step.qualification&&<p className="harmony-caution">{text(step.qualification)}</p>}{step.unresolved&&<p className="harmony-caution">{tr('Use the written chord tones here; a complete local collection is not established.')}</p>}</div>)}</div>{s.caution&&<p className="harmony-caution">{text(s.caution)}</p>}<small>{tr('Rule references')}: {s.rules.join(', ')}</small></details><HarmonySources materialId={s.id} rules={s.rules} name={tr(s.name)}/></li>;
 return <section ref={cardRef} style={style} className="harmony-card harmony-progression-card" data-palette={group.colorIndex} role="dialog" aria-modal="false" aria-labelledby="harmony-heading" tabIndex={-1} onKeyDown={e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();onClose(true);}}}>
  <header><div><small>{tr('Progression insight')} · {tr('Bars {0}',{0:progressionBarLabel(progression)})}</small><h2 id="harmony-heading">{progressionDisplayLabel(progression)} <span>{progression.key}</span></h2></div><div className="harmony-reader-actions">{onSettings&&<button type="button" className="icon-button" title={tr('Harmonizer settings')} aria-label={tr('Harmonizer settings')} onClick={onSettings}><Icon name="gear" size={19}/></button>}<button type="button" className="icon-button" aria-label={tr('Close harmony insights')} onClick={()=>onClose(true)}>×</button></div></header>
  {learningLevel==='simple'?<div className="simple-changes">{progression.steps.map((e,i)=><React.Fragment key={e.occurrenceId}>
   {e.simple&&e.simple.base.id!==progression.steps[i-1]?.simple?.base?.id&&<strong>{tr('Play {0} {1}',{0:e.simple.base.root,1:tr(e.simple.base.name)})}</strong>}
   <button onClick={()=>onChord(e)}><span>{e.displaySymbol}</span><b>{simpleHint(e,tr)}</b></button>
  </React.Fragment>)}</div>:<>
  <h3 className="harmony-category-heading">{tr('Scales and arpeggios')}</h3><ol className="harmony-options harmony-phrase-options">{materials.map(renderStrategy)}</ol>
  </>}
  {learningLevel!=='simple'&&<><div className="harmony-phrase-chords"  aria-label={tr('Chord insights')}>{progression.steps.map((e,i)=><button key={e.occurrenceId} type="button" data-tone={harmonyFunctionTone(e)} onClick={()=>onChord(e)} aria-label={tr('Harmony insights for {0}, bar {1}',{0:e.displaySymbol||e.chord.symbol,1:e.measure+1})}><strong>{e.displaySymbol||e.chord.symbol}</strong><small>{tr('Bar {0}',{0:e.measure+1})} · {e.interpretation.label.replace(/^Local /,'')}</small>{i<progression.steps.length-1&&<span className="harmony-phrase-arrow" aria-hidden="true">→</span>}</button>)}</div>
  {progression.applied&&<p className="harmony-local-cadence">{tr('Local cadence to {0}: {1} in {2}',{0:progression.key,1:progression.targetDegree,2:progression.globalKey})}</p>}<p>{text(progression.why)}</p><div className="harmony-meta"><span>{tr(progression.confidence)}</span><span>{tr('Local center')}: {progression.key}</span></div>
  {melodic.length>0&&<details className="harmony-melodic"><summary>{tr('Melodic suggestions')}</summary><ol className="harmony-options harmony-phrase-options">{melodic.map(renderStrategy)}</ol></details>}
  </>}
  <details className="harmony-context"><summary>{tr('Evidence, assumptions & sources')}</summary>{progression.assumptions.map((m,i)=><p key={i}>{text(m)}</p>)}<p>{tr('Computed confidence describes the evidence in this chart. It is not independent expert certification.')}</p><p>{tr('Rule references')}: {progression.rules.join(', ')}</p><a href={(process.env.NEXT_PUBLIC_BASE_PATH||'')+'/harmony-insights-sources.json'} target="_blank" rel="noreferrer">{tr('Theory source registry')}</a></details>
  <label className="check-row harmony-follow"><input type="checkbox" checked={follow} disabled={!followAllowed} onChange={e=>onFollow(e.target.checked)}/>{tr('Follow harmony during playback')}</label>
 </section>;
}
