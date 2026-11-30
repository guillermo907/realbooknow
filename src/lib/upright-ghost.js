// A damped attack derived from the selected upright's recorded string pluck.
// Keep its finger/body transient, suppress the periodic tail, and stop before
// a sustained pitch develops. No generated noise or electric-bass sample.
export function uprightGhostBuffer(context,recording,root,expression){
 const rate=recording.sampleRate,length=Math.max(1,Math.round(rate*expression.ghostPluckSeconds));
 const output=context.createBuffer(1,length,rate),data=output.getChannelData(0);
 const channels=Array.from({length:recording.numberOfChannels},(_,i)=>recording.getChannelData(i));
 const input=new Float32Array(length);
 for(let i=0;i<length;i++)input[i]=channels.reduce((sum,ch)=>sum+(ch[i]||0),0)/channels.length;
 const period=Math.max(1,Math.round(rate/(440*2**((root-69)/12))));
 const high=Math.exp(-2*Math.PI*expression.ghostPluckHighpassHz/rate),low=1-Math.exp(-2*Math.PI*expression.ghostPluckLowpassHz/rate);
 let previous=0,hp=0,lp=0,sum=0,peak=0;
 for(let i=0;i<length;i++){
  const t=i/rate,sample=input[i]-(i>=period?.8*input[i-period]:0);
  hp=high*(hp+sample-previous);previous=sample;lp+=low*(hp-lp);
  const attack=Math.min(1,t/Math.max(.001,expression.ghostPluckAttack));
  const fade=Math.min(1,(length-1-i)/Math.max(1,rate*.008));
  data[i]=lp*attack*Math.exp(-t/expression.ghostPluckDecay)*fade;
  sum+=data[i]*data[i];peak=Math.max(peak,Math.abs(data[i]));
 }
 // Match the muted transient, independently of source recording level.
 const rms=Math.sqrt(sum/length),gain=Math.min(8,.07/Math.max(.00001,rms),.55/Math.max(.00001,peak));
 for(let i=0;i<length;i++)data[i]*=gain;
 return output;
}
