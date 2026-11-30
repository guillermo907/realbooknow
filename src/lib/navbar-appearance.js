export const NAVBAR_DEFAULTS=Object.freeze({floating:false,height:48,pattern:'none',patternOpacity:6,applyToMixerHeaders:true,customColors:false,background:'#192522',foreground:'#eeeae0',accent:'#64cba0'});
export function navbarAppearance(value={}) {
 const v=value&&typeof value==='object'?value:{};
 const n=(key,min,max)=>Number.isInteger(v[key])&&v[key]>=min&&v[key]<=max?v[key]:NAVBAR_DEFAULTS[key];
 const color=key=>/^#[0-9a-f]{6}$/i.test(v[key])?v[key]:NAVBAR_DEFAULTS[key];
 return {floating:v.floating===true,height:n('height',44,76),pattern:['none','waves','dots','arcs'].includes(v.pattern)?v.pattern:'none',patternOpacity:n('patternOpacity',2,16),applyToMixerHeaders:typeof v.applyToMixerHeaders==='boolean'?v.applyToMixerHeaders:NAVBAR_DEFAULTS.applyToMixerHeaders,customColors:v.customColors===true,background:color('background'),foreground:color('foreground'),accent:color('accent')};
}
export function mixerHeaderAppearance(value){const v=navbarAppearance(value);return v.applyToMixerHeaders?v:undefined;}
export function navbarVariables(value){const v=navbarAppearance(value);return {'--navbar-height':`${v.height}px`,'--navbar-space':`${v.height+(v.floating?20:0)}px`,'--navbar-pattern-opacity':v.patternOpacity/100,'--navbar-background':v.customColors?v.background:'var(--surface)','--navbar-foreground':v.customColors?v.foreground:'var(--text)','--navbar-accent':v.customColors?v.accent:'var(--accent)'};}
export function navbarContrast(value){const v=navbarAppearance(value);const lum=hex=>{const c=hex.slice(1).match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return c[0]*.2126+c[1]*.7152+c[2]*.0722;};const a=lum(v.background),b=lum(v.foreground);return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);}
