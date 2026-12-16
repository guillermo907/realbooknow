import test from 'node:test';
import assert from 'node:assert/strict';
import {readFoldableViewport,foldableLayout,foldablePaperScale,subscribeFoldable,getFoldableSnapshot,FOLDABLE_SEEN_KEY,FOLDABLE_DEFAULTS} from '../src/lib/foldable-viewport.js';
import {normalizeSettings} from '../src/store/themes.js';

const region=(left,top,width,height)=>({left,top,width,height});
function device(segments=[],posture='continuous',width=1114,height=720){return {innerWidth:width,innerHeight:height,navigator:{devicePosture:{type:posture}},viewport:{segments},matchMedia:()=>({matches:false})};}

test('short tabletop panes keep a width-fitted readable page while taller panes fit the whole sheet',()=>{
 const tabletop=foldablePaperScale(794,1123,884,212);assert.ok(Math.abs(tabletop*794-884)<1);assert.ok(tabletop*1123>212,'scroll inside the region instead of shrinking the chart');
 const book=foldablePaperScale(794,1123,514,586);assert.ok(book*794<=514);assert.ok(book*1123<=587);
});

test('normal devices and merely available fold APIs do not enable the settings tab',()=>{
 assert.equal(readFoldableViewport(device([region(0,0,1114,720)])).detected,false);
 assert.equal(readFoldableViewport(device([],'continuous',390,844)).detected,false);
 assert.equal(foldableLayout(readFoldableViewport(device([],'continuous',390,844))).mode,'off');
 assert.equal(readFoldableViewport(null).detected,false);
});

test('real viewport geometry distinguishes book and tabletop layouts without splitting the chart',()=>{
 const book=readFoldableViewport(device([region(584,0,530,720),region(0,0,530,720)]));
 assert.equal(book.detected,true);assert.equal(book.axis,'book');
 const layout=foldableLayout(book);assert.equal(layout.mode,'book');assert.equal(layout.primary.left,0);assert.equal(layout.secondary.left,584);assert.equal(layout.companion,'practice');
 assert.equal(foldableLayout(book,{foldableSwapPanes:true}).primary.left,584);
 const table=readFoldableViewport(device([region(0,390,900,330),region(0,0,900,330)],'folded',900,720));
 assert.equal(foldableLayout(table).mode,'tabletop');assert.equal(foldableLayout(table).secondary.top,390);
 assert.equal(foldableLayout(table,{foldableEnabled:false}).mode,'off');
});

test('an outer screen retains detection after a real observation; settings survive normalization',()=>{
 const narrow=readFoldableViewport(device([],'continuous',390,844),true);
 assert.equal(foldableLayout(narrow).mode,'compact');assert.equal(foldableLayout(narrow).compact,'player');
 assert.equal(foldableLayout(narrow,{foldableCompactView:'chart'}).compact,'chart');
 const wide=readFoldableViewport(device(),true);assert.equal(foldableLayout(wide).mode,'off');assert.equal(foldableLayout(wide,{foldableUnfoldedView:'focus'}).mode,'focus');
 const prefs={...FOLDABLE_DEFAULTS,foldableCompanion:'songs',foldableCompactView:'tools',foldableSwapPanes:true};
 const saved=normalizeSettings(JSON.parse(JSON.stringify(prefs)));for(const key of Object.keys(prefs))assert.equal(saved[key],prefs[key]);
 for(const key of ['foldableCompactView','foldableCompanion','foldableUnfoldedView'])assert.equal(normalizeSettings({[key]:'invalid'})[key],FOLDABLE_DEFAULTS[key]);
});

test('invalid, small, and multi-hinge screen regions fail safely',()=>{
 const small=readFoldableViewport(device([region(0,0,530,720),region(584,0,200,720)]));
 const safe=foldableLayout(small);assert.equal(safe.mode,'single');assert.equal(safe.primary.width,530);
 const triple=readFoldableViewport(device([region(0,0,300,720),region(350,0,300,720),region(700,0,400,720)]));
 assert.equal(foldableLayout(triple).mode,'single');assert.equal(foldableLayout(triple).primary.left,700);
 const invalid=readFoldableViewport(device([region(NaN,0,500,720),region(600,0,1000,720)]));assert.equal(invalid.detected,false);
 // A posture signal alone never fabricates a hinge or equal screen halves.
 assert.equal(foldableLayout(readFoldableViewport(device([],'folded'))).mode,'off');
});

test('CSS-only segment reporting uses the real env coordinates',()=>{
 const env=device();let removed=false,probe={style:{},remove(){removed=true;}};
 env.document={body:{appendChild(){}},createElement:()=>probe};
 env.matchMedia=query=>({matches:query==='(horizontal-viewport-segments: 2)'});
 env.getComputedStyle=()=>Object.fromEntries(['left','top','width','height'].map(key=>[key,({left:probe.style.left.includes(' 1 0')?584:0,top:0,width:530,height:720})[key]+'px']));
 const view=readFoldableViewport(env);assert.equal(view.axis,'book');assert.equal(view.segments[1].left,584);assert.equal(removed,true);
});

test('resize and posture subscriptions remember evidence, notify both users, and clean up',()=>{
 const events=new Map(),values=new Map(),env=device(),old=globalThis.window;
 const target={addEventListener(type,fn){events.set(this===env?'window:'+type:type,fn);},removeEventListener(type){events.delete(this===env?'window:'+type:type);}};
 Object.assign(env,target);Object.assign(env.navigator.devicePosture,target);env.localStorage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
 globalThis.window=env;let a=0,b=0;
 try{
  const stopA=subscribeFoldable(()=>a++),stopB=subscribeFoldable(()=>b++);
  env.viewport.segments=[region(0,0,530,720),region(584,0,530,720)];events.get('window:resize')();
  assert.equal(getFoldableSnapshot().axis,'book');assert.equal(values.get(FOLDABLE_SEEN_KEY),'1');assert.ok(a>0&&b>0);
  env.viewport.segments=[];env.innerWidth=390;events.get('window:resize')();assert.equal(getFoldableSnapshot().detected,true);assert.equal(foldableLayout(getFoldableSnapshot()).mode,'compact');
  stopA();assert.ok(events.size);stopB();assert.equal(events.size,0);
 }finally{globalThis.window=old;}
});
