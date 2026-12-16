import {useEffect,useRef} from 'react';
import {accountRequest} from '../lib/account-api.js';
import {UsageCollector,observeProPromotions} from '../lib/usage-telemetry.js';
export function useUsageTelemetry({account,engine,active,insights,mixer,modal}){
 const collector=useRef(null),prior=useRef(null);
 const enabled=!!account.user&&!account.user.previewAs&&!account.offline&&account.user.status==='active'&&account.user.analyticsConsent===true&&account.user.managementAvailable===true;
 useEffect(()=>{
  if(!enabled||!globalThis.crypto?.randomUUID)return;
  const usage=new UsageCollector({send:(body,options)=>accountRequest('usage',{method:'POST',body,csrf:account.csrf,...options})});collector.current=usage;
  const visible=()=>{usage.clock.context({visible:document.visibilityState==='visible',focused:document.hasFocus()});if(document.visibilityState!=='visible')usage.flush({keepalive:true});};
  const activity=()=>usage.clock.activity(),search=event=>{if(event.target?.matches?.('.song-search-bar input'))usage.event('feature','search_open');};visible();
  const activityEvents=['pointerdown','keydown','touchstart','scroll'];for(const event of activityEvents)window.addEventListener(event,activity,{passive:true,capture:true});
  document.addEventListener('focusin',search);document.addEventListener('visibilitychange',visible);window.addEventListener('focus',visible);window.addEventListener('blur',visible);
  const pagehide=()=>{usage.clock.context({visible:false});usage.flush({keepalive:true});};window.addEventListener('pagehide',pagehide);
  const stopPromotions=observeProPromotions({collector:usage});const timer=setInterval(()=>usage.flush(),30000);
  return()=>{clearInterval(timer);stopPromotions();usage.stop();collector.current=null;for(const event of activityEvents)window.removeEventListener(event,activity,true);document.removeEventListener('focusin',search);document.removeEventListener('visibilitychange',visible);window.removeEventListener('focus',visible);window.removeEventListener('blur',visible);window.removeEventListener('pagehide',pagehide);};
 },[enabled,account.user?.id,account.csrf]);
 useEffect(()=>{if(!enabled||!collector.current)return;collector.current.clock.context({playing:false});if(!engine)return;let wasPlaying=false;const update=()=>{const playing=engine.getSnapshot().state==='playing';if(playing===wasPlaying)return;collector.current?.clock.context({playing});if(playing)collector.current?.event('feature','playback_start');wasPlaying=playing;};update();const unsubscribe=engine.subscribe(update);return()=>{unsubscribe();collector.current?.clock.context({playing:false});};},[engine,enabled]);
 useEffect(()=>{const next={active,insights,mixer,modal},old=prior.current;prior.current=next;if(!old||!collector.current)return;
  if(active!==old.active)collector.current.event('feature','chart_open');if(insights&&!old.insights)collector.current.event('feature','insights_open');if(mixer&&!old.mixer)collector.current.event('feature','mixer_open');
  if(modal!==old.modal){const feature={settings:'settings_open',editor:'editor_open',export:'share_open',import:'import_open'}[modal];if(feature)collector.current.event('feature',feature);}
 },[active,insights,mixer,modal]);
}
