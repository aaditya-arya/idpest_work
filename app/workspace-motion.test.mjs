import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorkspaceMotion} from './workspace-motion.mjs';

function environment({reduced=false,native=true,hidden=false}={}){
 const callbacks=[],timers=[],transitions=[],properties=new Map();
 const root={dataset:{},style:{setProperty:(key,value)=>properties.set(key,value)}};
 const doc={documentElement:root,visibilityState:hidden?'hidden':'visible'};
 const win={innerWidth:1200,innerHeight:800,matchMedia:()=>({matches:reduced}),setTimeout:callback=>timers.push(callback)};
 if(native)doc.startViewTransition=callback=>{
  let finish;const finished=new Promise(resolve=>finish=resolve);
  const entry={ready:Promise.resolve(),updateCallbackDone:Promise.resolve(),finished,skipTransition(){this.skipped=true;},finish};
  callbacks.push(callback);transitions.push(entry);return entry;
 };
 return {doc,win,root,callbacks,timers,transitions,properties,motion:createWorkspaceMotion({getDocument:()=>doc,getWindow:()=>win,commit:fn=>fn()})};
}

test('rapid page/theme changes commit in order exactly once and superseded cleanup cannot clear a newer animation',async()=>{
 const e=environment(),updates=[];
 e.motion(()=>updates.push('page'),{direction:'back'});
 assert.equal(e.root.dataset.motionDirection,'back');
 e.motion(()=>updates.push('theme'),{kind:'theme',origin:{getBoundingClientRect:()=>({left:10,top:20,width:40,height:40})}});
 assert.deepEqual(updates,['page']);assert.equal(e.transitions[0].skipped,true);
 e.callbacks[1]();e.callbacks[0]();assert.deepEqual(updates,['page','theme']);
 assert.equal(e.properties.get('--theme-x'),'30px');assert.equal(e.properties.get('--theme-y'),'40px');
 assert.ok(Number.parseFloat(e.properties.get('--theme-radius'))>1200);
 e.transitions[0].finish();await Promise.resolve();assert.equal(e.root.dataset.motion,'theme');
 e.transitions[1].finish();await Promise.resolve();assert.equal(e.root.dataset.motion,undefined);
});

test('nested drawer navigation uses its existing commit and does not start overlapping snapshots',()=>{
 const e=environment(),updates=[];
 e.motion(()=>{updates.push('close');e.motion(()=>updates.push('open'),{kind:'drawer'});},{kind:'drawer'});
 e.callbacks[0]();assert.deepEqual(updates,['close','open']);assert.equal(e.transitions.length,1);
});

test('unsupported, hidden and reduced-motion environments preserve every action immediately',()=>{
 for(const options of [{native:false},{reduced:true},{hidden:true}]){
  const e=environment(options);let updated=0;e.motion(()=>updated++,{kind:'theme'});
  assert.equal(updated,1);assert.equal(e.transitions.length,0);
  e.timers.forEach(fn=>fn());assert.equal(e.root.dataset.motion,undefined);
 }
 const e=environment();let updated=0;e.doc.startViewTransition=()=>{throw Error('Snapshot unavailable');};
 e.motion(()=>updated++);assert.equal(updated,1);assert.equal(e.root.dataset.motion,undefined);
});

test('fallback cleanup cannot remove an active transition, and server-side calls still update',()=>{
 const e=environment({native:false}),updates=[];
 e.motion(()=>updates.push(1));e.motion(()=>updates.push(2),{kind:'theme'});
 e.timers[0]();assert.equal(e.root.dataset.motion,'theme');e.timers[1]();assert.equal(e.root.dataset.motion,undefined);
 assert.deepEqual(updates,[1,2]);
 createWorkspaceMotion({getDocument:()=>undefined,getWindow:()=>undefined,commit:fn=>fn()})(()=>updates.push(3));
 assert.deepEqual(updates,[1,2,3]);
});


test('native transitions mark entered surfaces so CSS does not replay after completion',async()=>{
 const e=environment(),surface={dataset:{}};e.doc.querySelectorAll=()=>[surface];
 let updated=0;e.motion(()=>updated++);e.callbacks[0]();
 assert.equal(surface.dataset.motionEntered,'true');assert.equal(updated,1);
 e.transitions[0].finish();await Promise.resolve();assert.equal(e.root.dataset.motion,undefined);
 assert.equal(surface.dataset.motionEntered,'true');
});


test('reduced-motion nested actions use one commit and preserve their order',()=>{
 const e=environment({reduced:true}),updates=[];let commits=0;
 const motion=createWorkspaceMotion({getDocument:()=>e.doc,getWindow:()=>e.win,commit:fn=>{commits++;fn();}});
 motion(()=>{updates.push('close');motion(()=>updates.push('next'));});
 assert.deepEqual(updates,['close','next']);assert.equal(commits,1);
});
