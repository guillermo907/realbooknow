import React from 'react';
import {resolveThemeColors} from '../store/themes.js';
import {backgroundStyle,roomGradientVariables} from '../lib/background-styles.js';

// Resolve the gradients on this card, so their CSS variables read the candidate
// palette instead of inheriting the active room's computed gradient.
export default function ThemePreview({theme,gradient,children}){
 const colors=resolveThemeColors(theme);
 const background=backgroundStyle(theme.backgroundStyle);
 const style=Object.fromEntries(['bg','surface','text','muted','chord','accent','section','highlight'].map(key=>['--'+key,colors[key]]));
 if(background==='gradient'||background==='vivid-gradient'){
  const gradients=roomGradientVariables(gradient);
  style.background=gradients[background==='gradient'?'--room-gradient-soft':'--room-gradient-vivid'];
 }
 return <span className="theme-preview" data-background={background} style={style}>
  <span className="theme-tempo" aria-hidden="true"><b>♩ 120</b> Swing</span>
  {children}
  <span className="theme-caption"><strong>{theme.name}</strong></span>
 </span>;
}
