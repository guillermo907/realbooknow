// Parallel effects leave the recorded attack and dry piano path intact.
export class PianoEffects {
 constructor(context,input,output){
  this.context=context;this.nodes=[];this.oscillators=[];
  const node=method=>{const n=context[method]();this.nodes.push(n);return n;};
  this.verb=node('createConvolver');this.reverb=node('createGain');
  // A short pre-delay keeps the attack clear; a longer, damped room tail
  // gives piano depth independently of the drummer's compact room.
  const seconds=1.5,impulse=context.createBuffer(2,Math.ceil(context.sampleRate*seconds),context.sampleRate);
  let seed=9137;
  for(let channel=0;channel<2;channel++){
   const data=impulse.getChannelData(channel),pre=Math.round(context.sampleRate*(.018+channel*.003));
   for(let i=pre;i<data.length;i++){
    seed=seed*16807%2147483647;
    const elapsed=(i-pre)/context.sampleRate,fade=Math.min(1,(data.length-i)/(context.sampleRate*.04));
    data[i]=(seed/1073741824-1)*Math.exp(-elapsed/.24)*Math.min(1,elapsed/.008)*fade;
   }
  }
  this.verb.buffer=impulse;
  const damping=node('createBiquadFilter');damping.type='lowpass';damping.frequency.value=Math.min(5500,context.sampleRate*.45);
  input.connect(this.verb);this.verb.connect(damping);damping.connect(this.reverb);this.reverb.connect(output);
  this.chorus=node('createGain');this.chorus.gain.value=0;
  this.chorus.connect(output);this.chorus.connect(this.verb);
  this.depths=[];
  for(const [index,panValue] of [-.65,.65].entries()){
   const delay=node('createDelay'),pan=node('createStereoPanner'),depth=node('createGain'),lfo=node('createOscillator');
   delay.delayTime.value=index?.021:.014;pan.pan.value=panValue;
   lfo.type='sine';lfo.frequency.value=index?.33:.27;depth.gain.value=0;
   input.connect(delay);delay.connect(pan);pan.connect(this.chorus);
   lfo.connect(depth);depth.connect(delay.delayTime);lfo.start();
   this.depths.push(depth);this.oscillators.push(lfo);
  }
 }
 update(settings,render,time=this.context.currentTime){
  const bounded=(value,fallback)=>Number.isFinite(value)?Math.max(0,Math.min(1,value)):fallback;
  const reverb=bounded(settings.pianoReverb,bounded(settings.reverb,.15)),chorus=bounded(settings.pianoChorus,0),ramp=render.mixRampSeconds;
  this.reverb.gain.setTargetAtTime(reverb*render.wetGain,time,ramp);
  this.chorus.gain.setTargetAtTime(chorus*.22,time,ramp);
  for(const depth of this.depths)depth.gain.setTargetAtTime(chorus*.0012,time,ramp);
 }
 disconnect(){for(const lfo of this.oscillators)try{lfo.stop();}catch{}for(const node of this.nodes)node.disconnect();}
}
