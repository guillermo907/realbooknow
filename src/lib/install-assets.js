export const INSTALL_BACKGROUND='#111625';
// CSS device dimensions, pixel ratio, and orientation choose Apple's launch image.
export const APPLE_SCREENS=Object.freeze([
 [768,1024,2],[810,1080,2],[820,1180,2],[834,1112,2],[834,1194,2],
 [834,1210,2],[1024,1366,2],[1032,1376,2],[744,1133,2],
 [375,667,2],[414,736,3],[375,812,3],[390,844,3],[393,852,3],
 [402,874,3],[414,896,2],[414,896,3],[428,926,3],[430,932,3],[440,956,3]
]);
export function appleStartupImages(base=''){
 return APPLE_SCREENS.flatMap(([width,height,ratio])=>['portrait','landscape'].map(orientation=>({
 url:`${base}/icons/launch-${width}-${height}-${ratio}-${orientation}.png`,
 media:`screen and (device-width: ${width}px) and (device-height: ${height}px) and (-webkit-device-pixel-ratio: ${ratio}) and (orientation: ${orientation})`
 })));
}
export function installManifest(base='') {return {id:`${base}/`,name:'JazzCoda',short_name:'JazzCoda',description:'Chord charts and a band to practice with.',lang:'en',start_url:`${base}/`,scope:`${base}/`,display:'standalone',background_color:INSTALL_BACKGROUND,theme_color:INSTALL_BACKGROUND,icons:[
 {src:`${base}/icons/jazzcoda-192.png`,sizes:'192x192',type:'image/png',purpose:'any'},
 {src:`${base}/icons/jazzcoda-512.png`,sizes:'512x512',type:'image/png',purpose:'any'},
 {src:`${base}/icons/jazzcoda-maskable-512.png`,sizes:'512x512',type:'image/png',purpose:'maskable'}
 ]};}
