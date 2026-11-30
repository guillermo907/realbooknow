import {useI18n} from '../store/LanguageProvider.jsx';
import React,{useId,useRef} from 'react';
import InfoHint from './InfoHint.jsx';

const bounded=value=>Math.round(Math.max(0,Math.min(1,value))*100)/100;
const snap=value=>Math.abs(value-.5)<.025?.5:bounded(value);

export default function ToneKnob({label,displayLabel=label,value=.5,onChange,help,stacked=false,amount=false}){const {tr}=useI18n();
 const id=useId(),drag=useRef(null),position=bounded(Number.isFinite(value)?value:.5);
 const resetValue=amount?0:.5;
 const description=amount?(position===0?'Off':Math.round(position*100)+'%'):position===.5?'Standard sound':position<.5?'Darker · fuller':'Brighter · leaner';
 function keyDown(event){
  const steps={ArrowUp:.01,ArrowRight:.01,ArrowDown:-.01,ArrowLeft:-.01,PageUp:.1,PageDown:-.1};
  if(event.key in steps){event.preventDefault();onChange(bounded(position+steps[event.key]));}
  else if(event.key==='Home'||event.key==='End'){event.preventDefault();onChange(event.key==='Home'?0:1);}
  else if(event.key==='Enter'){event.preventDefault();onChange(resetValue);}
 }
 function stop(event){if(drag.current?.pointer===event.pointerId)drag.current=null;}
 return <div className={'tone-control'+(stacked?' tone-control-stacked':'')}>
  <div className="tone-control-copy"><div className="tone-control-heading"><span id={id+'-label'}>{tr(displayLabel)}</span><InfoHint name={help}/></div><div id={id+'-description'} className="tone-control-description">{tr(description)}</div></div>
  <div className="tone-knob-dial">
   {Array.from({length:11},(_,index)=><i key={index} aria-hidden="true" className={'tone-knob-tick'+(index===resetValue*10?' center':'')} style={{'--tick-angle':(index*27-135)+'deg'}}/>)}
   <div className="tone-knob" role="slider" tabIndex={0} aria-label={tr(label)} aria-describedby={id+'-description'} aria-valuemin={0} aria-valuemax={10} aria-valuenow={Math.round(position*100)/10} aria-valuetext={tr("{0} of 10 · {1}",{0:(position*10).toFixed(1),1:tr(description)})} style={{'--knob-angle':(position*270-135)+'deg'}}
    onKeyDown={keyDown} onDoubleClick={()=>onChange(resetValue)}
    onPointerDown={event=>{if(event.button!==0)return;event.preventDefault();event.currentTarget.focus();event.currentTarget.setPointerCapture(event.pointerId);drag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,start:position};}}
    onPointerMove={event=>{const start=drag.current;if(start?.pointer!==event.pointerId)return;const next=start.start+(event.clientX-start.x+start.y-event.clientY)/220;onChange(amount?bounded(next):snap(next));}}
    onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
    <span className="tone-knob-face" aria-hidden="true"><span className="tone-knob-pointer"/></span>
   </div>
  </div>
  <div className="tone-control-readout"><span className="tone-control-value" aria-hidden="true">{(position*10).toFixed(1)}</span><button type="button" className="tone-control-reset" aria-label={tr("Reset {0}{1}",{0:tr(label).toLowerCase(),1:amount?' '+tr('to off'):' '+tr('to standard')})} onClick={()=>onChange(resetValue)}>{tr("Reset")}</button></div>
 </div>;
}
