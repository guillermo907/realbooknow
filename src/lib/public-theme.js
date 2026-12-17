import {contrast,safeColor,resolveTheme,applyStockThemes} from '../store/palette.js';

export function publicTheme(site,settings={},customAllowed=false){
 if(site?.appearance?.aboutUseThemeColors!==true)return null;
 applyStockThemes(Array.isArray(site.themes)?site.themes:[]);
 const customThemes=customAllowed&&Array.isArray(settings.customThemes)?settings.customThemes.filter(t=>
  t&&typeof t.id==='string'&&['surface','bg','accent','section','highlight','chord'].every(k=>/^#[\da-f]{6}$/i.test(t[k]))):[];
 const t=resolveTheme({theme:settings.theme,customThemes});
 // Keep the photographic covers dark even when the music stand uses light paper.
 const cover=safeColor(contrast(t.bg,'#ffffff')>contrast(t.text,'#ffffff')?t.bg:t.text,'#ffffff',10);
 const light=safeColor(t.chord,cover,8);
 const accent=safeColor(t.accent,cover,6);
 const gold=safeColor(t.highlight,cover,6);
 const rose=safeColor(t.section,cover,6);
 return {
  '--paper':t.surface,'--ink':t.text,'--rule':'color-mix(in srgb, var(--ink) 24%, transparent)',
  '--cover':cover,'--light':light,'--teal':accent,'--gold':gold,'--rose':rose,
  '--vermillion':t.section,'--quiet':t.muted,'--link':t.accent,'--note':t.section,
  '--wash':t.bg,
  '--tint':'color-mix(in srgb, var(--paper) 92%, var(--link))',
  '--shade':'color-mix(in srgb, var(--cover) 84%, var(--wash))',
 };
}
