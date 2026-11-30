import {bandConfig,clamp,rngFor} from './band-config.js';

// Change the hammer strike, not the written notes, rhythm or mixer fader.
export function shapePianoAttack(event,bar,options={},config=bandConfig()){
 if(event.role!=='comp')return event;
 const t=config.piano.attack,amount=clamp(options.pianoAttack??.5,0,1);
 const ornament=['melodic-neighbor','melodic-resolution'].includes(event.intent);
 const hold=event.intent==='hold'||event.length>=config.piano.touch.holdBeats;
 const short=!ornament&&(event.intent==='stab'||event.length<=config.piano.touch.stabBeats);
 const kind=ornament?'ornament':short?'percussive':hold?'support':event.intent==='anticipation'?'push':'comp';
 const at=event.position??event.at??0,offbeat=Math.abs(at%1-.5)<.02,backbeat=Math.floor(at)%2===1;
 const pulse=short?(offbeat?t.offbeatAccent:backbeat?t.backbeatAccent:0):0;
 const voice=event.pianoVoice==='inner'?t.innerOffset:event.pianoVoice==='left'?t.leftOffset:0;
 const contrast=t.contrastBase+amount*t.contrastRange;
 const aggression=Math.max(0,(amount-.5)*2),energy=bar.energy??.5;
 const lift=clamp((energy-.65)/.35,0,1);
 // One decision per chord attack, shared by its voices. At the center, short
 // notes have normal touch; only occasional energetic accents get a firm hit.
 const accented=amount>=.5&&lift>0&&(short||kind==='push')&&(offbeat||backbeat)&&rngFor(bar.phraseSeed,'piano-touch-accent',bar.absolute,event.attackId??at)()<.12+.15*lift;
 const normal=short?t.percussive*.1:kind==='push'?t.push*.15:kind==='comp'?t.comp*.15:t[kind];
 const emphatic=aggression*(short?t.percussive+pulse:kind==='push'?t.push:0);
 const velocity=event.velocity+(amount-.5)*t.hardnessRange+(normal+voice)*contrast+emphatic+(accented?(5+lift*7):0);
 const ceiling=ornament?t.ornamentCeiling:hold?t.supportCeiling:Math.min(t.maximum,(accented?98:86)+aggression*(t.maximum-86));
 return {...event,pianoAttackKind:kind,velocity:Math.round(clamp(velocity,t.minimum,ceiling))};
}
