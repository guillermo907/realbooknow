export const BACKGROUND_STYLES=Object.freeze([['solid','Solid'],['gradient','Soft gradient'],['vivid-gradient','Gradient'],['texture','Subtle grain']].map(Object.freeze));
export const backgroundStyle=value=>BACKGROUND_STYLES.some(([id])=>id===value)?value:'solid';
export function resolveBackground(settings,theme){return settings.background==='theme'?backgroundStyle(theme.backgroundStyle):backgroundStyle(settings.background);}
export const ROOM_GRADIENT_DEFAULTS=Object.freeze({strength:60,angle:135,size:100});
export function roomGradientSettings(input={}){
 const value=input&&typeof input==='object'?input:{};
 const n=(key,min,max)=>Number.isInteger(value[key])?Math.max(min,Math.min(max,value[key])):ROOM_GRADIENT_DEFAULTS[key];
 return {strength:n('strength',0,100),angle:n('angle',0,360),size:n('size',50,200)};
}
export function roomGradientVariables(input){
 const {strength,angle,size}=roomGradientSettings(input),round=n=>Math.round(n*100)/100;
 const tint=round(strength*.8),start=50-size/2,stop=f=>round(start+size*f)+'%';
 const linear=deg=>`linear-gradient(${deg}deg,var(--bg) ${stop(0)},color-mix(in srgb,var(--bg) ${round(100-tint*.35)}%,var(--section)) ${stop(.28)},color-mix(in srgb,var(--bg) ${round(100-tint*.8)}%,var(--section)) ${stop(.58)},color-mix(in srgb,var(--bg) ${round(100-tint)}%,var(--accent)) ${stop(1)})`;
 const soft=deg=>{const rad=deg*Math.PI/180,x=round(50+Math.sin(rad)*50),y=round(50-Math.cos(rad)*50);return `radial-gradient(ellipse ${size}% ${size}% at ${x}% ${y}%,color-mix(in srgb,var(--accent) ${round(strength*.45)}%,transparent),transparent 90%),radial-gradient(ellipse ${size}% ${size}% at ${100-x}% ${100-y}%,color-mix(in srgb,var(--section) ${round(strength*.3)}%,transparent),transparent 88%),linear-gradient(var(--bg),var(--bg))`;};
 return {'--room-gradient-vivid':linear(angle),'--room-gradient-vivid-reversed':linear((angle+180)%360),'--room-gradient-soft':soft(angle),'--room-gradient-soft-reversed':soft((angle+180)%360)};
}
