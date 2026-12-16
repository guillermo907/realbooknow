import test from 'node:test';
import assert from 'node:assert/strict';
import {onFirstView} from '../src/lib/intro-motion.js';

test('entrances wait for visibility, run once and ignore stale callbacks after undocking', t=>{
 const observers=[];
 globalThis.matchMedia=()=>({matches:true});
 globalThis.IntersectionObserver=class {
  constructor(callback){this.emit=ratio=>callback([{isIntersecting:ratio>0,intersectionRatio:ratio}]);observers.push(this);}
  observe(node){this.node=node;}
  disconnect(){this.node=null;}
 };
 t.after(()=>{delete globalThis.matchMedia;delete globalThis.IntersectionObserver;});
 const rail={},seen=[];
 const stop=onFirstView(rail,node=>seen.push(node));
 assert.equal(observers[0].node,rail);
 observers[0].emit(0);
 observers[0].emit(.05);
 assert.equal(seen.length,0);
 observers[0].emit(.5);
 assert.equal(observers[0].node,null);
 observers[0].emit(1);
 stop();
 onFirstView(rail,node=>seen.push(node))();
 observers[1].emit(1);
 assert.deepEqual(seen,[rail]);
 globalThis.matchMedia=()=>({matches:false});
 assert.equal(onFirstView(rail,()=>assert.fail()),undefined);
 assert.equal(observers.length,2);
});

test('banner motion pauses outside the viewport, in hidden tabs and after cleanup',async t=>{
 const {whileVisible}=await import('../src/lib/intro-motion.js');
 let callback,visibility,playing=false,disconnected=false;
 const element={toggleAttribute(name,value){assert.equal(name,'data-moving');playing=value;}};
 const page={hidden:false,addEventListener(_,fn){visibility=fn;},removeEventListener(_,fn){assert.equal(fn,visibility);visibility=null;}};
 globalThis.document=page;
 globalThis.IntersectionObserver=class {
  constructor(fn){callback=fn;}
  observe(target){assert.equal(target,element);}
  disconnect(){disconnected=true;}
 };
 t.after(()=>{delete globalThis.IntersectionObserver;delete globalThis.document;});
 const stop=whileVisible(element);
 assert.equal(playing,false);
 callback([{isIntersecting:true}]);assert.equal(playing,true);
 page.hidden=true;visibility();assert.equal(playing,false);
 page.hidden=false;visibility();assert.equal(playing,true);
 callback([{isIntersecting:false}]);assert.equal(playing,false);
 stop();callback([{isIntersecting:true}]);
 assert.equal(playing,false);assert.equal(disconnected,true);assert.equal(visibility,null);
});
