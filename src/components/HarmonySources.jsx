import React from 'react';
import Icon from './Icon.jsx';
import {useI18n} from '../store/LanguageProvider.jsx';
import {harmonyFurtherReading, recommendationSources} from '../lib/harmony-sources.js';

export default function HarmonySources({materialId,rules=[],name}){
 const {tr}=useI18n(),sources=recommendationSources(materialId,rules);
 const reading=harmonyFurtherReading(materialId);
 return <details className="harmony-source-info" onKeyDown={e=>{if(e.key==='Escape'&&e.currentTarget.open){e.preventDefault();e.stopPropagation();e.currentTarget.open=false;e.currentTarget.querySelector('summary')?.focus();}}}>
  <summary title={tr('Sources for {0}',{0:name})} aria-label={tr('Sources for {0}',{0:name})}><i className="harmony-source-glyph" aria-hidden="true"><Icon name="score" size={15}/><b>i</b></i></summary>
  <div className="harmony-source-panel"><strong>{tr('Source basis')}</strong><p className="harmony-source-disclosure">{tr('Original summaries, not quotations. JazzCoda applies these principles to this chart; the source does not certify this ranking.')}</p>
   {sources.length?sources.map(source=><article key={source.id}><cite>{source.authors.join(', ')} · {source.title}</cite><small>{source.edition}</small><p className="harmony-source-locator">{source.locator}</p>{source.summary&&<p>{tr(source.summary)}</p>}<a href={source.url} target="_blank" rel="noopener noreferrer">{tr('Open reviewed source')} ↗</a><small>{tr('Review status')}: {source.status} · {tr('Reviewed')}: {source.reviewedOn}</small></article>):<p>{tr('This resource is a JazzCoda construction. No specific reviewed passage has been assigned.')}</p>}
   {reading&&<article>
    <strong>{tr('Further reading')}</strong>
    <cite>{reading.authors.join(', ')} · {reading.title}</cite>
    <p>{tr('The preview lists diatonic arpeggios and chord connections as study topics.')}</p>
    <a href={reading.url} target="_blank" rel="noopener noreferrer">{tr('Open book preview')} ↗</a>
   </article>}
   <small>{tr('Rule references')}: {rules.join(', ')||'—'}</small>
  </div>
 </details>;
}
