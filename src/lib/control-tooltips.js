const clean=value=>(value||'').replace(/\s+/g,' ').trim();
function caption(element){
 if(!element)return '';
 const copy=element.cloneNode(true);
 copy.querySelectorAll('svg,input,select,textarea,.info-hint,[aria-hidden="true"],[role="tooltip"]').forEach(node=>node.remove());
 return clean(copy.textContent);
}
export function controlName(control){
 const aria=clean(control.getAttribute('aria-label'));if(aria)return aria;
 const labelled=clean(control.getAttribute('aria-labelledby')).split(' ').filter(Boolean).map(id=>caption(control.ownerDocument.getElementById(id))).join(' ');if(labelled)return labelled;
 const labels=[...(control.labels||[])];if(!labels.length){const label=control.closest('label');if(label)labels.push(label);}
 const label=labels.map(caption).filter(Boolean).join(' ');if(label)return label;
 return caption(control)||clean(control.getAttribute('placeholder'));
}
// Two delegated listeners cover controls added later, including lazy dialogs.
// Authored tooltips are retained; generated names refresh after locale/state changes.
export function installControlTooltips(root){
 const generated=new WeakMap();
 function update(event){
  const control=event.target.closest?.('button,a[href],input:not([type="hidden"]),select,textarea,[role="slider"],summary,label.file-label');
  if(!control||!root.contains(control)||control.closest('.info-hint'))return;
  const existing=control.getAttribute('title');if(existing&&existing!==generated.get(control))return;
  const name=controlName(control);if(!name)return;
  control.setAttribute('title',name);generated.set(control,name);
 }
 root.addEventListener('pointerover',update);root.addEventListener('focusin',update);
 return()=>{root.removeEventListener('pointerover',update);root.removeEventListener('focusin',update);};
}
