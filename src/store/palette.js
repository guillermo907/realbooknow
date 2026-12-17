import {backgroundStyle} from '../lib/background-styles.js';
export const defaultThemeId='sepia';
export const presets=[
 {"id":"stage","name":"Dark Stage","tag":"Midnight violet. Mint. Peach light.","bg":"#19182b","surface":"#080808","accent":"#4fb793","chord":"#eee9df","section":"#6f6dd2","highlight":"#edb78d","muted":"#b6c1b9","text":"#eee9df"},
 {"id":"paper","name":"Paper Real Book","tag":"Cool paper. Royal blue. Plum and rose.","bg":"#d6d7e2","surface":"#d9d9d9","accent":"#2639a6","chord":"#1f2650","section":"#802059","highlight":"#c15468","muted":"#303a54","text":"#1f2650"},
 {"id":"neon","name":"Neon Jazz Club","tag":"Cobalt blue. Mint light. Pink changes.","bg":"#185cc7","surface":"#10213e","accent":"#62ffe4","chord":"#eff9ff","section":"#ffd0f0","highlight":"#ffe55c","muted":"#e4efff","text":"#eff9ff"},
 {"id":"contrast","name":"Color Blue","tag":"Blue stage. Mint light. Peach highlights.","bg":"#335ab6","surface":"#192423","accent":"#8dcd85","chord":"#eee9df","section":"#7394dc","highlight":"#edb78d","muted":"#d4e1d9","text":"#eee9df"},
 {id:'sepia',name:'Color Neon',tag:'A little after midnight',bg:'#181831',surface:'#141c2d',accent:'#74dfb9',chord:'#fff5e4',section:'#9d9aff',highlight:'#ffb36a',muted:'#c1c6d4',text:'#eee9df'}
].map(theme=>({...theme,backgroundStyle:theme.id==='sepia'?'gradient':'solid'}));
const originalPresets=structuredClone(presets);
export const baseStockThemes=()=>structuredClone(originalPresets);
export function applyStockThemes(overrides=[]){const next=originalPresets.map(t=>{const changed=overrides.find(v=>v.id===t.id);return changed&&['bg','surface','accent','chord','section','highlight','text','muted'].every(k=>/^#[\da-f]{6}$/i.test(changed[k]))?{...t,...changed,backgroundStyle:backgroundStyle(changed.backgroundStyle)}:structuredClone(t);});presets.splice(0,presets.length,...next);}
function luminance(hex){const rgb=hex.replace('#','').match(/.{2}/g)?.map(x=>parseInt(x,16)/255);if(!rgb||rgb.length!==3||rgb.some(Number.isNaN))return 0;return rgb.map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);}
export function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
export function safeColor(color,bg,target=4.5){if(!/^#[\da-f]{6}$/i.test(color))return '#ffffff';if(contrast(color,bg)>=target)return color;const end=contrast('#ffffff',bg)>contrast('#000000',bg)?255:0,rgb=color.slice(1).match(/../g).map(x=>parseInt(x,16));for(let f=.01;f<=1;f+=.01){let hex='#'+rgb.map(v=>Math.round(v+(end-v)*f).toString(16).padStart(2,'0')).join('');if(contrast(hex,bg)>=target)return hex;}return end?'#ffffff':'#000000';}
export function resolveTheme(settings){const selected=[...presets,...settings.customThemes].find(t=>t.id===settings.theme)||presets.find(t=>t.id===defaultThemeId)||presets[0];return resolveThemeColors(selected);}
export function resolveThemeColors(selected){return {...selected,text:safeColor(selected.text||selected.chord,selected.surface),chord:safeColor(selected.chord,selected.surface),section:safeColor(selected.section,selected.surface),accent:safeColor(selected.accent,selected.surface),muted:safeColor(selected.muted||selected.chord,selected.surface),highlight:safeColor(selected.highlight,selected.surface,3)};}
