// First-party, consented counters only. No chart content, search text or identifiers.
export const USAGE_FEATURES=Object.freeze(['chart_open','playback_start','insights_open','mixer_open','settings_open','editor_open','share_open','import_open','search_open']);
const PROMOTION_KINDS=['pro_impression','pro_click','pro_dismiss'];
const validName=value=>typeof value==='string'&&/^[a-z0-9_-]{1,64}$/.test(value);
export class UsageClock {
 constructor({now=()=>performance.now(),idleMs=120000}={}){this.now=now;this.idleMs=idleMs;this.last=this.lastActivity=now();this.activeMs=0;this.playbackMs=0;this.visible=false;this.focused=false;this.playing=false;}
 advance(){const now=this.now(),end=Math.max(this.last,now),start=Math.max(this.last,end-35000);if(this.visible&&this.focused){this.activeMs+=Math.max(0,Math.min(end,this.lastActivity+this.idleMs)-start);if(this.playing)this.playbackMs+=end-start;}this.last=end;}
 context(value){this.advance();Object.assign(this,value);}
 activity(){this.advance();this.lastActivity=this.now();}
 snapshot(){this.advance();return {activeSeconds:Math.floor(this.activeMs/1000),playbackSeconds:Math.floor(this.playbackMs/1000)};}
}
export class UsageCollector {
 constructor({send,uuid=()=>crypto.randomUUID(),clock=new UsageClock(),now=()=>performance.now()}){Object.assign(this,{send,uuid,clock,now});this.startedAt=now();this.sessionId=uuid();this.sequence=0;this.queue=[];this.batch=null;this.running=null;this.stopped=false;this.impressions=new Set();}
 event(kind,name){if(this.stopped||!validName(name)||!(kind==='feature'?USAGE_FEATURES.includes(name):PROMOTION_KINDS.includes(kind)))return false;if(kind==='pro_impression'){if(this.impressions.has(name))return false;this.impressions.add(name);}if(this.queue.length>=100)return false;this.queue.push({id:this.uuid(),kind,name});return true;}
 async flush({keepalive=false}={}){
  if(this.stopped)return false;if(this.running)return this.running;
  if(!this.batch)this.batch={sessionId:this.sessionId,sequence:++this.sequence,...this.clock.snapshot(),events:this.queue.slice(0,20)};
  const batch=this.batch;
  this.running=(async()=>{try{await this.send(batch,{keepalive});this.queue.splice(0,batch.events.length);this.batch=null;if(this.now()-this.startedAt>=23*3600000){this.clock.activeMs=0;this.clock.playbackMs=0;this.sessionId=this.uuid();this.sequence=0;this.startedAt=this.now();this.impressions.clear();}return true;}catch(error){if(error.status>=400&&error.status<500){this.stop();}return false;}finally{this.running=null;}})();return this.running;
 }
 stop(){this.stopped=true;this.queue=[];this.batch=null;}
}
// An impression means >=50% intersecting for one continuous second in a visible,
// focused document. It does not establish attention, and is not billing evidence.
export function observeProPromotions({root=document,collector,document:doc=document,window:win=window,IntersectionObserver:IO=globalThis.IntersectionObserver,MutationObserver:MO=globalThis.MutationObserver,setTimer=setTimeout,clearTimer=clearTimeout}={}){
 if(!IO)return ()=>{};
 const entries=new Map();
 const cancel=state=>{if(state.timer!==null)clearTimer(state.timer);state.timer=null;};
 const eligible=()=>doc.visibilityState==='visible'&&doc.hasFocus();
 const schedule=(el,state)=>{cancel(state);if(state.ratio<.5||!eligible()||!el.isConnected)return;state.timer=setTimer(()=>{state.timer=null;if(state.ratio>=.5&&eligible()&&el.isConnected)collector.event('pro_impression',el.getAttribute('data-pro-promotion'));},1000);};
 const observer=new IO(changes=>{for(const change of changes){const state=entries.get(change.target);if(!state)continue;state.ratio=change.isIntersecting?change.intersectionRatio:0;schedule(change.target,state);}},{threshold:[0,.5,1]});
 const scan=()=>{for(const [el,state] of entries)if(!el.isConnected){cancel(state);observer.unobserve(el);entries.delete(el);}for(const el of root.querySelectorAll('[data-pro-promotion]'))if(validName(el.getAttribute('data-pro-promotion'))&&!entries.has(el)){entries.set(el,{ratio:0,timer:null});observer.observe(el);}};
 const visibility=()=>{for(const [el,state] of entries)schedule(el,state);};
 const click=event=>{if(!eligible())return;const action=event.target?.closest?.('[data-pro-promotion-action]'),promotion=action?.closest?.('[data-pro-promotion]');if(!promotion)return;const kind=action.getAttribute('data-pro-promotion-action');if(['pro_click','pro_dismiss'].includes(kind))collector.event(kind,promotion.getAttribute('data-pro-promotion'));};
 const mutations=MO?new MO(scan):null;mutations?.observe(root.body||root,{childList:true,subtree:true});scan();
 doc.addEventListener('visibilitychange',visibility);doc.addEventListener('click',click);win.addEventListener('focus',visibility);win.addEventListener('blur',visibility);
 return()=>{observer.disconnect();mutations?.disconnect();for(const state of entries.values())cancel(state);entries.clear();doc.removeEventListener('visibilitychange',visibility);doc.removeEventListener('click',click);win.removeEventListener('focus',visibility);win.removeEventListener('blur',visibility);};
}
