import test from 'node:test';
import assert from 'node:assert/strict';
import {controlName,installControlTooltips} from '../src/lib/control-tooltips.js';
function element(attrs={},text=''){
 const node={attrs:{...attrs},textContent:text,labels:[],ownerDocument:{getElementById:()=>null},getAttribute(key){return this.attrs[key]??null;},setAttribute(key,value){this.attrs[key]=value;},cloneNode(){return {textContent:this.textContent,querySelectorAll:()=>[]};},closest(){return null;}};
 return node;
}
function mount(control){
 const listeners=new Map(),root={contains:node=>node===control,addEventListener:(type,fn)=>listeners.set(type,fn),removeEventListener:type=>listeners.delete(type)};
 const dispose=installControlTooltips(root),target={closest:()=>control};
 return {listeners,dispose,hover:()=>listeners.get('pointerover')({target}),focus:()=>listeners.get('focusin')({target})};
}
test('control tooltips prefer accessible names and fall back to labels or visible captions',()=>{
 assert.equal(controlName(element({'aria-label':'Opciones generales'},'gear')),'Opciones generales');
 const labelled=element({'aria-labelledby':'label'});labelled.ownerDocument.getElementById=()=>element({},'Piano · Reverb');assert.equal(controlName(labelled),'Piano · Reverb');
 const slider=element();slider.labels=[element({},'Piano timing · 5')];assert.equal(controlName(slider),'Piano timing · 5');
 assert.equal(controlName(element({},'  Exportar   afinación ')),'Exportar afinación');
 assert.equal(controlName(element({placeholder:'Buscar canciones'})),'Buscar canciones');
});
test('icon-only controls gain tooltips on hover or focus and refresh after language or action changes',()=>{
 const control=element({'aria-label':'Start playback'}),view=mount(control);
 view.hover();assert.equal(control.attrs.title,'Start playback');
 control.attrs['aria-label']='Pause playback';view.hover();assert.equal(control.attrs.title,'Pause playback');
 control.attrs['aria-label']='Pausar reproducción';view.focus();assert.equal(control.attrs.title,'Pausar reproducción');
 view.dispose();assert.equal(view.listeners.size,0);
});
test('authored tooltips and existing musical help popovers are preserved',()=>{
 const control=element({'aria-label':'Reverb',title:'Room ambience — drag to adjust'}),view=mount(control);
 view.hover();assert.equal(control.attrs.title,'Room ambience — drag to adjust');
 const hint=element({'aria-label':'About this control'});hint.closest=selector=>selector==='.info-hint'?{}:null;
 mount(hint).hover();assert.equal(hint.attrs.title,undefined);
});
