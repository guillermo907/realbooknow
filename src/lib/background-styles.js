export const BACKGROUND_STYLES=Object.freeze([['solid','Solid'],['gradient','Soft gradient'],['vivid-gradient','Gradient'],['texture','Subtle grain']].map(Object.freeze));
export const backgroundStyle=value=>BACKGROUND_STYLES.some(([id])=>id===value)?value:'solid';
export function resolveBackground(settings,theme){return settings.background==='theme'?backgroundStyle(theme.backgroundStyle):backgroundStyle(settings.background);}
