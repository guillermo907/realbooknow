// Stop observing after the entrance. CSS owns every frame and the static fallback.
export function onFirstView(element, start) {
 if (!element || typeof IntersectionObserver === 'undefined' ||
     !globalThis.matchMedia?.('(prefers-reduced-motion: no-preference) and (forced-colors: none)').matches) return;
 let pending = true;
 const stop = () => {
  pending = false;
  observer.disconnect();
 };
 const observer = new IntersectionObserver(entries => {
  if (!pending || !entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.15)) return;
  stop();
  start(element);
 }, {threshold: 0.15});
 observer.observe(element);
 return stop;
}

// No animation loop or scroll handler. The banner stays static without an observer.
export function whileVisible(element){
 if(!element||typeof IntersectionObserver==='undefined')return;
 let visible=false,active=true;
 const sync=()=>element.toggleAttribute('data-moving',active&&visible&&!document.hidden);
 const observer=new IntersectionObserver(entries=>{
  visible=entries[entries.length-1]?.isIntersecting===true;
  sync();
 });
 observer.observe(element);
 document.addEventListener('visibilitychange',sync);
 return ()=>{
  active=false;
  observer.disconnect();
  document.removeEventListener('visibilitychange',sync);
  sync();
 };
}
