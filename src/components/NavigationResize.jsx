import React,{useRef,useState} from 'react';

const MIN_WIDTH=175;
const MAX_WIDTH=300;
const clampWidth=value=>Math.min(MAX_WIDTH,Math.max(MIN_WIDTH,Math.round(value)));

export default function NavigationResize({label,width,onChange,locked,lockedTitle}){
 const drag=useRef(null);
 const [preview,setPreview]=useState(null);

 function start(event){
  if(event.button!==0||drag.current)return;
  const handle=event.currentTarget;
  const panel=handle.previousElementSibling;
  drag.current={id:event.pointerId,x:event.clientX,width,panel};
  handle.setPointerCapture(event.pointerId);
  handle.focus({preventScroll:true});
  setPreview(width);
 }

 function move(event){
  const active=drag.current;
  if(active?.id!==event.pointerId)return;
  const next=clampWidth(active.width+event.clientX-active.x);
  active.panel.style.setProperty('--sidebar-width',next+'px');
  setPreview(next);
 }

 function stop(event,save){
  const active=drag.current;
  if(active?.id!==event.pointerId)return;
  drag.current=null;
  active.panel.style.removeProperty('--sidebar-width');
  setPreview(null);
  if(save)onChange(clampWidth(active.width+event.clientX-active.x));
 }

 function keyboard(event){
  const step=event.shiftKey?24:8;
  const widths={ArrowLeft:width-step,ArrowRight:width+step,Home:MIN_WIDTH,End:MAX_WIDTH};
  if(!Object.hasOwn(widths,event.key))return;
  event.preventDefault();
  event.stopPropagation();
  onChange(clampWidth(widths[event.key]));
 }

 if(locked)return <div className="navigation-resize" role="separator" aria-orientation="vertical" aria-disabled="true"
  aria-label={label+' · '+lockedTitle} title={label+' · '+lockedTitle}/>;
 return <div className="navigation-resize" role="separator" tabIndex={0}
  aria-label={label} aria-controls="navigation-panel" aria-orientation="vertical"
  aria-valuemin={MIN_WIDTH} aria-valuemax={MAX_WIDTH} aria-valuenow={preview??width}
  onPointerDown={start} onPointerMove={move} onPointerUp={event=>stop(event,true)}
  onPointerCancel={event=>stop(event,false)} onLostPointerCapture={event=>stop(event,false)}
  onKeyDown={keyboard}/>;
}
