import {safeColor} from '../store/themes.js';
import {themeSearchColors} from './search-colors.js';

export const NAVBAR_DEFAULTS=Object.freeze({floating:false,height:48,pattern:'none',patternOpacity:6,applyToMixerHeaders:true,customColors:false,themeIntensity:'regular',background:'#192522',foreground:'#eeeae0',accent:'#64cba0'});
export function navbarAppearance(value={}) {
 const v=value&&typeof value==='object'?value:{};
 const n=(key,min,max)=>Number.isInteger(v[key])&&v[key]>=min&&v[key]<=max?v[key]:NAVBAR_DEFAULTS[key];
 const color=key=>/^#[0-9a-f]{6}$/i.test(v[key])?v[key]:NAVBAR_DEFAULTS[key];
 return {floating:v.floating===true,height:n('height',44,76),pattern:['none','waves','dots','arcs'].includes(v.pattern)?v.pattern:'none',patternOpacity:n('patternOpacity',2,16),applyToMixerHeaders:typeof v.applyToMixerHeaders==='boolean'?v.applyToMixerHeaders:NAVBAR_DEFAULTS.applyToMixerHeaders,customColors:v.customColors===true,themeIntensity:['regular','balanced','vivid'].includes(v.themeIntensity)?v.themeIntensity:'regular',background:color('background'),foreground:color('foreground'),accent:color('accent')};
}
export function mixerHeaderAppearance(value){const v=navbarAppearance(value);return v.applyToMixerHeaders?v:undefined;}
function mix(from,to,amount){
 const channels=color=>color.slice(1).match(/../g).map(x=>parseInt(x,16));
 const target=channels(to);
 return '#'+channels(from).map((v,i)=>Math.round(v+(target[i]-v)*amount).toString(16).padStart(2,'0')).join('');
}

export function navbarVariables(value,theme){
 const v=navbarAppearance(value);
 const vars={
  '--navbar-height':v.height+'px','--navbar-space':(v.height+(v.floating?20:0))+'px',
  '--navbar-pattern-opacity':v.patternOpacity/100,
  '--navbar-background':v.customColors?v.background:'var(--surface)',
  '--navbar-foreground':v.customColors?v.foreground:'var(--text)',
  '--navbar-accent':v.customColors?v.accent:'var(--accent)'
 };
 if(v.customColors||v.themeIntensity==='regular'||!theme)return vars;
 const palette=themeSearchColors(theme);
 if(!palette['--search-band-two'])return vars;
 const vivid=v.themeIntensity==='vivid';
 const background=mix(theme.surface,palette['--search-band-two'],vivid ? .22 : .09);
 const icon=tone=>safeColor(mix(theme.accent,palette['--search-band-'+tone],vivid?1:.55),background,4.5);
 return {...vars,'--navbar-background':background,'--navbar-foreground':safeColor(theme.text||theme.chord,background),
  '--navbar-accent':icon('two'),'--navbar-tools':icon('one'),'--navbar-player':icon('four')};
}
export function navbarContrast(value){const v=navbarAppearance(value);const lum=hex=>{const c=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};const a=lum(v.background),b=lum(v.foreground);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
