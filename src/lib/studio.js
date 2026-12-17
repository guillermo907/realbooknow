import {studioBudget,warmRegions,retainInstruments} from './studio-resources.js';
import {PianoEffects} from './piano-effects.js';
import {uprightGhostBuffer} from './upright-ghost.js';
import {instrumentTone} from './instrument-tone.js';
import {loadSampleBuffer} from './sample-loading.js';
import {createPackedSampleSource} from './audio-packs.js';
import {RecordedTakeSelector} from './sample-selection.js';
import {DRUM_EXTRAS} from './drum-articulations.js';
import {drumSound} from './drum-sounds.js';
import {mixerGain} from './mixer-balance.js';
import {pianoSound} from './piano-sounds.js';
import {requiredInstrumentParts,optionalInstrumentParts} from './instrument-library.js';
import {bassSound} from './bass-sounds.js';
import {bandConfig,clamp} from './band-config.js';
import {SAMPLE_MAP} from './sample-map.js';
import calibration from './sample-calibration.json' with {type:'json'};
// Recorded instruments, hosted with the app. See /audio/studio-v1/CREDITS.md.
const BASE=(process.env.NEXT_PUBLIC_BASE_PATH||'')+'/audio/studio-v1/';
let bankPromise,extraManifestPromise,paletteCache;
function openPaletteCache(){
 return paletteCache??=(async()=>{
  try{return await globalThis.caches?.open('jazzbook-palette-dynamics-20261125');}catch{return undefined;}
 })();
}
function extraManifest(){
 return extraManifestPromise??=openPaletteCache().then(cache=>readInstrumentManifest(EXTRA_BASE+'manifest.json',cache))
  .catch(error=>{extraManifestPromise=undefined;throw error;});
}
const contextLoads=new WeakMap();
const EXTRA_BASE=(process.env.NEXT_PUBLIC_BASE_PATH||'')+'/audio/studio-v2/';
async function responseFor(url,cache){
 // Refresh manifests so an installed recording upgrade is visible on reload.
 if(url.endsWith('manifest.json')){try{const response=await fetch(url,{cache:'no-cache',signal:AbortSignal.timeout(45000)});if(!response.ok)throw Error(`Instrument download failed (${response.status}).`);if(cache)try{await cache.put(url,response.clone());}catch{}return response;}catch(error){const saved=await cache?.match(url);if(saved)return saved;throw error;}}
 const hit=await cache?.match(url);if(hit)return hit;
 const response=await fetch(url,{signal:AbortSignal.timeout(45000)});
 if(!response.ok)throw Error(`Instrument download failed (${response.status}). Please retry playback.`);
 // A storage quota or private browsing restriction must not prevent playback.
 if(cache)try{await cache.put(url,response.clone());}catch{}
 return response;
}
async function readInstrumentManifest(url,cache){
 try{const manifest=await(await responseFor(url,cache)).json();if(!manifest?.instruments||typeof manifest.instruments!=='object')throw Error('Invalid instrument list');return manifest;}
 catch(error){throw Error('Instrument list failed: '+url+' — '+error.message);}
}
// Allow network requests to overlap without multiplying simultaneous AAC decodes.
const decoders=new WeakMap();
function limitedDecoder(context,limit){
 if(decoders.has(context))return decoders.get(context);
 let running=0;
 const waiting=[];
 const decoder={async decodeAudioData(bytes){
  if(running>=limit)await new Promise(resolve=>waiting.push(resolve));
  else running++;
  try{return await context.decodeAudioData(bytes);}
  finally{if(waiting.length)waiting.shift()();else running--;}
 }};
 decoders.set(context,decoder);
 return decoder;
}
export async function loadStudio(context,onProgress,settings={},options={}){
 if(!bankPromise)bankPromise=(async()=>{
  let cache;try{cache=await globalThis.caches?.open('jazzbook-studio-dynamics-20261125');}catch{}
  const manifest=await readInstrumentManifest(BASE+'manifest.json',cache);
  return {...manifest,buffers:new Map(),origins:Object.fromEntries(Object.keys(manifest.instruments).map(part=>[part,BASE]))};
 })().catch(error=>{bankPromise=undefined;throw error;});
 const [shared]=await Promise.all([bankPromise,extraManifest()]);
 // An offline render must not lose its samples if the live player changes kits.
 const bank=options.offline?{...shared,buffers:new Map(shared.buffers)}:shared;
 if(options.offline)retainInstruments(bank,settings);
 await loadInstrumentParts(context,bank,settings,onProgress,options);
 return bank;
}
// Only the selected sounds are decoded. Kit switches preload before changing
// at a bar boundary; recordings already ringing retain their buffers.
export async function loadInstrumentParts(context,bank,settings,onProgress,options={}){
 let extraLoads=contextLoads.get(context);
 if(!extraLoads){extraLoads=new Map();contextLoads.set(context,extraLoads);}
 const budget=studioBudget();
 const parts=requiredInstrumentParts(settings),optional=optionalInstrumentParts(settings);
 const manifest=await extraManifest();
 bank.origins??=Object.fromEntries(Object.keys(bank.instruments).map(part=>[part,BASE]));
 for(const part of [...parts,...optional])if(manifest.instruments[part]?.length){bank.instruments[part]=manifest.instruments[part];bank.origins[part]=EXTRA_BASE;}
 for(const part of optional)if(bank.instruments[part]?.length)parts.push(part);
 for(const part of parts)if(!bank.instruments[part]?.length)throw Error('Missing recorded instrument '+part);
 const regions=[...new Map(parts.flatMap(part=>bank.instruments[part].map(region=>({region,base:bank.origins[part]}))).map(x=>[x.region.file,x])).values()];
 if(options.cancelled?.())return bank;
 const selection=options.select?.(bank);
 const needed=regions.filter(x=>(!selection||selection.has(x.region.file))&&!bank.buffers.has(x.region.file));
 const missing=options.warm?warmRegions(needed,budget.warmBytes):needed;
 let cursor=0,loaded=0,lastReport=performance.now(),failed=false;
 if(!missing.length)return bank;
 const cache=await openPaletteCache();
 const packed=createPackedSampleSource(missing,{selective:!!selection});
 const decoder=limitedDecoder(context,budget.workers);
 if(missing.length)onProgress?.({loaded,total:missing.length});
 try{await Promise.all(Array.from({length:Math.min(missing.length,selection?6:budget.workers)},async()=>{
  while(!failed&&cursor<missing.length&&!options.cancelled?.()){
   const {region,base}=missing[cursor++];let pending=extraLoads.get(base+region.file);
   if(!pending){pending=loadSampleBuffer(decoder,base+region.file,region,cache,()=>packed.response(base+region.file,region,base)).finally(()=>extraLoads.delete(base+region.file));extraLoads.set(base+region.file,pending);}
   const buffer=await pending;
   if(failed)return;
   bank.buffers.set(region.file,buffer);
   loaded++;
   if(onProgress&&(loaded===missing.length||performance.now()-lastReport>=80)){
    lastReport=performance.now();
    onProgress({loaded,total:missing.length});
   }
  }
 }));}catch(error){failed=true;throw error;}finally{packed.dispose();}
 return bank;
}
export function chooseRegion(regions,midi,velocity,sequence=0,lastFile=null){
 if(!regions?.length)throw Error('Missing recorded instrument');const pitched=regions.filter(r=>r.low===undefined||midi>=r.low&&midi<=r.high),zoned=pitched.filter(r=>r.velLow===undefined||velocity>=r.velLow&&velocity<=r.velHigh),eligible=zoned.length?zoned:pitched.length?pitched:regions;const rank=eligible.map(r=>({r,score:Math.abs(r.root-midi)*100+Math.abs(r.velocity-velocity)})).sort((a,b)=>a.score-b.score);const best=rank[0].r;
 let variants=rank.filter(x=>x.r.root===best.root&&x.r.velocity===best.velocity).map(x=>x.r),choice=variants[sequence%variants.length];
 if(choice.file===lastFile){choice=variants.find(r=>r.file!==lastFile)||choice;}
 return choice;
}
export const velocityGain=velocity=>(clamp(velocity,1,127)/100)**bandConfig().render.velocityExponent;
export class StudioTrio {
 constructor(ctx,settings,bank){this.ctx=ctx;this.bank=bank;this.settings=settings;this.voices=new Set();this.sustainTails=new WeakMap();this.sequence={};this.lastFiles={};this.takeSelector=new RecordedTakeSelector(settings.takeSeed??1783);this.groups=new Map();this.master=ctx.createGain();this.compressor=ctx.createDynamicsCompressor();this.limiter=ctx.createDynamicsCompressor();this.master.connect(this.compressor);this.compressor.connect(this.limiter);this.matchGain=ctx.createGain();this.limiter.connect(this.matchGain);this.matchGain.connect(ctx.destination);this.output=this.matchGain;this.parts={};this.pans={};this.filters={};this.toneFilters={};
  for(const part of ['bass','chords','drums','harmony']){const gain=ctx.createGain(),filter=ctx.createBiquadFilter(),pan=ctx.createStereoPanner();filter.type='lowpass';pan.pan.value={bass:-.08,chords:.12,drums:-.12,harmony:.18}[part];const low=ctx.createBiquadFilter(),high=ctx.createBiquadFilter();low.type='lowshelf';high.type='highshelf';filter.Q.value=.707;filter.connect(low);low.connect(high);high.connect(gain);this.toneFilters[part]={low,high};gain.connect(pan);pan.connect(this.master);this.parts[part]=gain;this.pans[part]=pan;this.filters[part]=filter;}
  this.verb=ctx.createConvolver();this.wet=ctx.createGain();this.parts.drums.connect(this.verb);this.pianoEffects=new PianoEffects(ctx,this.parts.chords,this.master);this.verb.connect(this.wet);this.wet.connect(this.master);this.update(settings);
 }
 setMatchGain(value,time=this.ctx.currentTime){this.matchGain.gain.setTargetAtTime(clamp(value,0,1),Math.max(time,this.ctx.currentTime),this.config.render.mixRampSeconds);}
 update(settings,time=this.ctx.currentTime){if(this.takeSelector&&this.takeSelector.seed!==(settings.takeSeed??1783))this.takeSelector=new RecordedTakeSelector(settings.takeSeed??1783);if(!this.config||this.settings?.bandTuning!==settings.bandTuning)this.config=bandConfig(settings.bandTuning);this.settings=settings;const c=this.config.render,t=Math.max(time,this.ctx.currentTime);this.pianoEffects.update(settings,c,t);
  this.master.gain.setTargetAtTime((settings.master??.65)*c.masterHeadroom,t,c.mixRampSeconds);for(const part of Object.keys(this.parts))this.parts[part].gain.setTargetAtTime(mixerGain(part,settings),t,c.mixRampSeconds);
  this.compressor.threshold.value=c.compressorThreshold;this.compressor.knee.value=c.compressorKnee;this.compressor.ratio.value=c.compressorRatio;this.compressor.attack.value=c.compressorAttack;this.compressor.release.value=c.compressorRelease;
  this.limiter.threshold.value=c.ceilingThreshold;this.limiter.knee.value=0;this.limiter.ratio.value=20;this.limiter.attack.value=.001;this.limiter.release.value=.08;
  this.wet.gain.setTargetAtTime((settings.reverb??c.reverb)*c.wetGain,t,c.mixRampSeconds);for(const part of ['bass','chords','drums','harmony']){const role=part==='chords'?'piano':part,shape=instrumentTone(role,settings,c),eq=this.toneFilters[part],ceiling=this.ctx.sampleRate*.49;this.filters[part].frequency.setTargetAtTime(Math.min(ceiling,shape.cutoff),t,c.mixRampSeconds);eq.low.frequency.value=Math.min(ceiling,shape.lowHz);eq.high.frequency.value=Math.min(ceiling,shape.highHz);eq.low.gain.setTargetAtTime(shape.lowGain,t,c.mixRampSeconds);eq.high.gain.setTargetAtTime(shape.highGain,t,c.mixRampSeconds);}
  if(this.roomKey!==[c.roomSeconds,c.roomDecay,c.roomAmplitude].join()){this.roomKey=[c.roomSeconds,c.roomDecay,c.roomAmplitude].join();const impulse=this.ctx.createBuffer(2,Math.ceil(this.ctx.sampleRate*c.roomSeconds),this.ctx.sampleRate);let seed=1783;for(let k=0;k<2;k++){const d=impulse.getChannelData(k);for(let i=0;i<d.length;i++){seed=seed*16807%2147483647;d[i]=(seed/1073741824-1)*Math.exp(-i/(this.ctx.sampleRate*c.roomDecay))*c.roomAmplitude;}}this.verb.buffer=impulse;}
 }
 sample(instrument,midi,velocity,time,duration,level,output,release){if(time<this.ctx.currentTime-.05||level<=0)return;const map=SAMPLE_MAP[instrument];if(!map)throw Error('Unknown instrument '+instrument);const part=this.bank.instruments[map.sample]?map.sample:map.fallback,c=this.config.render,sequence=this.sequence[part]||0;this.sequence[part]=sequence+1;this.takeSelector??=new RecordedTakeSelector(this.settings.takeSeed??1783);const region=this.takeSelector.next(part,this.bank.instruments[part],midi,velocity);this.lastFiles[part+':'+midi]=region.file;
  const bass=map.family==='bass'||part==='bass',keys=map.family==='keys'||part==='piano',ctx=this.ctx,source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=this.bank.buffers.get(region.file);if(!source.buffer)throw Error('Undecoded sample '+region.file);source.playbackRate.value=region.unpitched?1:2**((midi-region.root+(region.tune||0)/100)/12)*(keys||bass?(this.settings.tuning||440)/440:1);
  const measured=calibration.instruments[part]?.[region.velocity];const normalization=region.calibrated?1:measured?.gain??1;level*=Math.min(c.sampleGainCap,normalization)*(region.gain??1)*(clamp(velocity,1,127)/100)**c.velocityExponent;
  const start=Math.max(time,ctx.currentTime),natural=source.buffer.duration/source.playbackRate.value,extend=keys&&!region.naturalDecay&&duration>Math.min(natural,(c.sustainLoopStart+c.sustainLoopWindow)/source.playbackRate.value),hold=extend?duration:Math.min(duration,natural),end=Math.max(.008,extend?hold+release:Math.min(hold+release,natural));if(extend){const buffer=source.buffer;let tail=this.sustainTails.get(buffer);if(!tail){const begin=Math.min(buffer.duration*.5,c.sustainLoopStart),finish=Math.min(buffer.duration-.02,begin+c.sustainLoopWindow),fade=Math.min(c.sustainCrossfade,(finish-begin)/4),n=Math.floor(finish*buffer.sampleRate),size=Math.max(1,Math.floor(fade*buffer.sampleRate)),first=Math.floor(begin*buffer.sampleRate);if(n>first+size*2){const copy=ctx.createBuffer(buffer.numberOfChannels,n,buffer.sampleRate);for(let channel=0;channel<copy.numberOfChannels;channel++){const d=copy.getChannelData(channel),raw=buffer.getChannelData(channel);d.set(raw.subarray(0,n));for(let i=0;i<size;i++){const w=(i+1)/size;d[n-size+i]=raw[n-size+i]*(1-w)+raw[first+i]*w;}}tail={buffer:copy,start:(first+size)/buffer.sampleRate,end:n/buffer.sampleRate};this.sustainTails.set(buffer,tail);}}if(tail){source.buffer=tail.buffer;source.loop=true;source.loopStart=tail.start;source.loopEnd=tail.end;}}
  gain.gain.setValueAtTime(0,start);gain.gain.linearRampToValueAtTime(level,start+.001);if(extend&&source.loop)gain.gain.exponentialRampToValueAtTime(Math.max(.00001,level*Math.exp(-c.sustainDecay*hold)),start+Math.max(.002,hold));else gain.gain.setValueAtTime(level,start+Math.max(.002,hold));gain.gain.linearRampToValueAtTime(0,start+end);
  const group=bass?'bass':keys?(output===this.filters.harmony?'harmony:':'piano:')+midi:map.choke; if(group){const previous=this.groups.get(group);if(previous){const fade=bass?Math.max(this.ctx.currentTime,start-c.bassRelease):start;previous.gain.gain.cancelScheduledValues(fade);previous.gain.gain.setTargetAtTime(0,fade,bass?c.bassRelease/3:keys?c.pianoRetriggerRelease:c.hatChokeSeconds);try{previous.source.stop(bass?start:start+(keys?c.pianoRetriggerRelease:c.hatChokeSeconds)*3);}catch{}}this.groups.set(group,{source,gain});}
  source.connect(gain);gain.connect(output);this.voices.add(source);source.onended=()=>{this.voices.delete(source);if(group&&this.groups.get(group)?.source===source)this.groups.delete(group);source.disconnect();gain.disconnect();};source.start(start,(region.offsetFrames||0)/44100);source.stop(start+end+.01);
 }
 tone(midi,time,duration,part='chords',level=1,velocity=70,release,articulation){
  if(this.settings.rhythmSectionOnly===true&&['chords','harmony'].includes(part))return;
  const bass=part==='bass',c=this.config.render,sound=bassSound(articulation?.bassSound??this.settings.bassTone),keys=pianoSound(this.settings.pianoSound);
  if(bass&&articulation?.ghost){if(sound.ghost){this.sample(sound.ghost,midi,velocity,time,.065,level*c.bassLevel*(this.settings.bassGhostLevel??.75)/.75,this.filters.bass,.012);return;}this.bassDeadNote(midi,time,level,velocity);return;}
  if(bass){duration*=sound.length??1;level*=sound.gain;}
  const instrument=bass?(duration<.24&&sound.short?sound.short:sound.sample||'bass'):keys.sample;
  this.sample(instrument,midi,velocity,time,duration,level*(bass?c.bassLevel:c.pianoLevel),this.filters[part],bass?sound.release:release??c.pianoRelease);
  const tail=bass?sound.releaseSample:keys.releaseSample;
  if(tail)this.sample(tail,midi,Math.min(80,velocity),time+duration,.065,level*(bass?c.bassLevel*.12:c.pianoLevel*.25),this.filters[part],.02);
 }
 // Reuse real upright attacks and their alternate takes, with a separate
 // selector cycle so ghost notes never consume the next pitched note's take.
 bassDeadNote(midi,time,level,velocity){const ctx=this.ctx;if(time<ctx.currentTime-.05||level<=0||this.settings.bass===0||(this.settings.bassGhostLevel??.75)===0)return;const c=this.config.expression,start=Math.max(time,ctx.currentTime),end=start+c.ghostPluckSeconds,source=ctx.createBufferSource(),gain=ctx.createGain();
 const region=this.takeSelector.next('upright-ghost',this.bank.instruments.bass,midi,38),recording=this.bank.buffers.get(region.file);
 if(!recording)throw Error('Undecoded upright recording '+region.file);
 const key=[c.ghostPluckSeconds,c.ghostPluckAttack,c.ghostPluckDecay,c.ghostPluckHighpassHz,c.ghostPluckLowpassHz].join();
 if(this.uprightGhostKey!==key){this.uprightGhostKey=key;this.uprightGhosts=new WeakMap();}let buffer=this.uprightGhosts.get(recording);
 if(!buffer){buffer=uprightGhostBuffer(ctx,recording,region.root,c);this.uprightGhosts.set(recording,buffer);}source.buffer=buffer;
 const amplitude=level*c.ghostPluckGain*(this.settings.bassGhostLevel??.75)/.75*this.config.render.bassLevel*(clamp(velocity,1,127)/100)**this.config.render.velocityExponent;
 // The buffer already has its damping envelope; applying it twice would turn
 // the wooden/string attack into a tiny click.
 gain.gain.setValueAtTime(amplitude,start);gain.gain.setValueAtTime(amplitude,end-.008);gain.gain.linearRampToValueAtTime(0,end);
 const prior=this.groups.get('bass');if(prior){prior.gain.gain.cancelScheduledValues(start);prior.gain.gain.setTargetAtTime(0,start,c.ghostRelease/3);try{prior.source.stop(start+c.ghostRelease);}catch{}}this.groups.set('bass',{source,gain});
 source.connect(gain);gain.connect(this.filters.bass);this.voices.add(source);source.onended=()=>{this.voices.delete(source);source.disconnect();gain.disconnect();};source.start(start);source.stop(end);
 }
 drum(kind,time,level=1,velocity=75,event={}){if(kind==='click'||kind==='keynote'){if(kind==='click'){this.sample('rim',0,velocity,time,.08,level,this.master,.01);return;}const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.frequency.value=this.settings.keynoteFrequency||440;g.gain.setValueAtTime(.08*level,time);g.gain.exponentialRampToValueAtTime(.0001,time+.1);o.connect(g);g.connect(this.master);this.voices.add(o);o.onended=()=>{this.voices.delete(o);o.disconnect();g.disconnect();};o.start(time);o.stop(time+.12);return;}
  const c=this.config.render,kit=this.settings.drumKit||'virtuosity',extra=DRUM_EXTRAS[kit]?.[event.articulation],part=extra&&this.bank?.instruments?.[extra]?.length?extra:drumSound(kit).samples[kind]||kind,cymbal=part===extra&&event.articulation==='crash'||kind.startsWith('ride')||kind==='openHat';this.sample(part,0,velocity,time,cymbal?c.cymbalSeconds:c.drumSeconds,level*c.drumLevel,this.filters.drums,.02);
 }
 silence(){for(const v of this.voices)try{v.stop();}catch{}this.voices.clear();this.groups.clear();this.sequence={};this.lastFiles={};this.takeSelector?.reset();}
 disconnect(){this.silence();this.pianoEffects.disconnect();for(const n of [...Object.values(this.parts),...Object.values(this.pans),...Object.values(this.filters),...Object.values(this.toneFilters).flatMap(eq=>[eq.low,eq.high]),this.verb,this.wet,this.master,this.compressor,this.limiter,this.matchGain])n.disconnect();}
}
