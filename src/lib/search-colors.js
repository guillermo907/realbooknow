import {contrast,safeColor} from '../store/themes.js';
const valid=v=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v);
function hsl(hex){const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16)/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;if(!d)return [0,0,l];let h=max===r?((g-b)/d)%6:max===g?(b-r)/d+2:(r-g)/d+4;return [(h*60+360)%360,d/(1-Math.abs(2*l-1)),l];}
function hex(h,s,l){const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs((h/60)%2-1)),m=l-c/2;const v=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return '#'+v.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('');}
// About's sleeve colors, ordered by instrument (drums, bass, piano, record).
const paperColors=['#ffbf58','#68d7b2','#2544b6','#ee4829'];
// The player redraws on every beat. Reuse contrast calculations until the surface changes.
let lastSurface,lastInks;
function paperInks(surface){
 if(surface!==lastSurface){
  lastInks=Object.fromEntries(['one','two','three','four'].map((tone,i)=>
   ['--band-ink-'+tone,safeColor(paperColors[i],surface,5)]));
  lastSurface=surface;
 }
 return lastInks;
}
export function usesLightPaper(theme){
 const text=valid(theme.text)?theme.text:theme.chord;
 return valid(text)&&[theme.bg,theme.surface].every(bg=>
  contrast(bg,'#000000')>contrast(bg,'#ffffff')&&contrast(bg,'#000000')>contrast(text,'#000000'));
}

export function themeSearchColors(theme={}){
 if(!theme||typeof theme!=='object')return {};
 const seeds=['highlight','accent','bg','section'].map(k=>theme[k]);if(!seeds.every(valid)||!valid(theme.surface))return {};
 const lightSurface=hsl(theme.surface)[2]>.55,used=[],monochrome=seeds.every(c=>hsl(c)[1]<.08);
 const paper=!monochrome&&usesLightPaper(theme);
 const palette=paper?paperColors:seeds.map((seed,i)=>{let [h,s]=hsl(seed);if(!monochrome&&used.some(v=>Math.min(Math.abs(h-v),360-Math.abs(h-v))<24))h=(h+22)%360;used.push(h);s=monochrome?0:Math.max(.66,Math.min(.86,s));const l=(lightSurface ? .43 : .64)+[.03,-.025,0,-.02][i];return hex(h,s,l);});
 const ink=contrast(theme.surface,palette[3])>=4.5?theme.surface:contrast('#111111',palette[3])>=contrast('#ffffff',palette[3])?'#111111':'#ffffff';
 // Keep the bright fills intact. Thin strokes and text need separate inks.
 const inks=paper?paperInks(theme.surface):{};
 return {...inks,'--search-band-one':palette[0],'--search-band-two':palette[1],'--search-band-three':palette[2],'--search-band-four':palette[3],'--dot-warm':palette[0],'--dot-orange':palette[1],'--dot-coral':palette[2],'--dot-pink':palette[3],'--search-lens-ink':ink,'--search-spectrum':`linear-gradient(90deg,${palette.join(',')})`};
}
