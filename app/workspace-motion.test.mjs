import {recordMotionRules} from './record-motion.mjs';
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
 e.motion(()=>updates.push('drawer'),{kind:'records',direction:'back'});
 assert.equal(e.root.dataset.motionDirection,'back');
 e.motion(()=>updates.push('theme'),{kind:'theme',origin:{getBoundingClientRect:()=>({left:10,top:20,width:40,height:40})}});
 assert.deepEqual(updates,['drawer']);assert.equal(e.transitions[0].skipped,true);
 e.callbacks[1]();e.callbacks[0]();assert.deepEqual(updates,['drawer','theme']);
 assert.equal(e.properties.get('--theme-x'),'30px');assert.equal(e.properties.get('--theme-y'),'40px');
 assert.ok(Number.parseFloat(e.properties.get('--theme-radius'))>1200);
 e.transitions[0].finish();await Promise.resolve();assert.equal(e.root.dataset.motion,'theme');
 e.transitions[1].finish();await Promise.resolve();assert.equal(e.root.dataset.motion,undefined);
});

test('nested drawer navigation uses its existing commit and does not start overlapping snapshots',()=>{
 const e=environment(),updates=[];
 e.motion(()=>{updates.push('close');e.motion(()=>updates.push('open'),{kind:'drawer'});},{kind:'drawer'});
 assert.deepEqual(updates,['close','open']);assert.equal(e.transitions.length,0);
});

test('unsupported, hidden and reduced-motion environments preserve every action immediately',()=>{
 for(const options of [{native:false},{reduced:true},{hidden:true}]){
  const e=environment(options);let updated=0;e.motion(()=>updated++,{kind:'theme'});
  assert.equal(updated,1);assert.equal(e.transitions.length,0);
  e.timers.forEach(fn=>fn());assert.equal(e.root.dataset.motion,undefined);
 }
 const e=environment();let updated=0;e.doc.startViewTransition=()=>{throw Error('Snapshot unavailable');};
 e.motion(()=>updated++,{kind:'theme'});assert.equal(updated,1);assert.equal(e.root.dataset.motion,undefined);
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
 let updated=0;e.motion(()=>updated++,{kind:'records'});e.callbacks[0]();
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


function contentAnimationEnvironment(){
 const e=environment(),animations=[],selectors=[];
 const surface={dataset:{},animate(frames,options){
  let finish;const animation={frames,options,finished:new Promise(resolve=>finish=resolve),cancel(){this.cancelled=true;},finish};animations.push(animation);return animation;
 }};
 e.doc.querySelector=selector=>{selectors.push(selector);return surface;};
 e.doc.querySelectorAll=()=>[surface];
 return {...e,surface,animations,selectors};
}

test('sidebar navigation updates immediately and animates only content without any document snapshot',async()=>{
 const e=contentAnimationEnvironment();let page='Overview';
 e.motion(()=>{page='Enquiries';});
 assert.equal(page,'Enquiries');assert.equal(e.transitions.length,0);
 assert.deepEqual(e.selectors,['.workspace-shell .content']);
 assert.equal(e.animations[0].options.duration,240);assert.equal(e.surface.dataset.motionEntered,'true');
 e.motion(()=>{page='Leads';},{direction:'back'});
 assert.equal(page,'Leads');assert.equal(e.animations[0].cancelled,true);assert.equal(e.transitions.length,0);
 assert.match(e.animations[1].frames[0].transform,/-8px/);
 e.animations[0].finish();await Promise.resolve();assert.equal(e.root.dataset.motion,'page');
 e.animations[1].finish();await Promise.resolve();assert.equal(e.root.dataset.motion,undefined);
});

test('role changes crossfade in place and record tabs animate only their panel',()=>{
 const e=contentAnimationEnvironment();let role='CRM Executive';
 e.motion(()=>{role='Sales Executive';},{kind:'role'});
 assert.equal(role,'Sales Executive');assert.equal(e.transitions.length,0);
 assert.equal(e.animations[0].frames[0].transform,'translateX(0px)');
 e.motion(()=>{},{kind:'tab'});
 assert.equal(e.selectors.at(-1),'.record-drawer .record-tab-panel');
 assert.equal(e.transitions.length,0);
});

test('light expansion and dark retraction retain the same switch origin and pending theme updates',async()=>{
 const e=environment(),origin={getBoundingClientRect:()=>({left:50,top:100,width:40,height:30})};let theme='dark';
 e.motion(()=>{theme='light';},{kind:'theme',direction:'forward',origin});
 e.callbacks[0]();assert.equal(theme,'light');const x=e.properties.get('--theme-x'),y=e.properties.get('--theme-y');
 e.motion(()=>{theme='dark';},{kind:'theme',direction:'back',origin});
 assert.equal(e.transitions[0].skipped,true);e.callbacks[1]();
 assert.equal(theme,'dark');assert.equal(e.root.dataset.motionDirection,'back');
 assert.equal(e.properties.get('--theme-x'),x);assert.equal(e.properties.get('--theme-y'),y);
 e.transitions[0].finish();await Promise.resolve();assert.equal(e.root.dataset.motionDirection,'back');
 e.transitions[1].finish();await Promise.resolve();assert.equal(e.root.dataset.motion,undefined);
});


test('record changes target insert, removal and updates without adding selectors from record text',()=>{
 const rules=recordMotionRules(['record-row-old','record-row-stable'],['record-row-new','record-row-stable','bad){}']);
 assert.match(rules,/old\(record-row-old\).*record-row-remove/);
 assert.match(rules,/new\(record-row-new\).*record-row-insert/);
 assert.match(rules,/old\(record-row-stable\).*record-row-change-out/);
 assert.match(rules,/new\(record-row-stable\).*record-row-change-in/);
 assert.ok(!rules.includes('bad'));
});

test('saving and archiving snapshot only matching table rows and restore names/styles on completion',async()=>{
 const e=environment(),styles=[];
 const removed={dataset:{recordId:'e1',motionName:'record-row-before'},style:{viewTransitionName:''}};
 const inserted={dataset:{recordId:'e1',motionName:'record-row-after'},style:{viewTransitionName:''}};
 const other={dataset:{recordId:'e2',motionName:'record-row-other'},style:{viewTransitionName:''}};
 let rows=[removed,other];e.doc.querySelectorAll=selector=>selector==='[data-record-id]'?rows:[];
 e.doc.createElement=()=>({textContent:'',remove(){this.removed=true;}});e.doc.head={append:style=>styles.push(style)};
 e.motion(()=>{rows=[inserted,other];},{kind:'records',recordIds:['e1']});
 assert.equal(removed.style.viewTransitionName,'record-row-before');assert.equal(other.style.viewTransitionName,'');
 e.callbacks[0]();assert.equal(inserted.style.viewTransitionName,'record-row-after');assert.equal(styles.length,1);
 assert.match(styles[0].textContent,/record-row-remove/);assert.match(styles[0].textContent,/record-row-insert/);assert.ok(!styles[0].textContent.includes('record-row-other'));
 e.transitions[0].finish();await Promise.resolve();assert.equal(styles[0].removed,true);
 assert.equal(removed.style.viewTransitionName,'');assert.equal(inserted.style.viewTransitionName,'');
 assert.equal(e.root.dataset.motion,undefined);
});


test('expanded close restores the mounted panel before removal without snapshotting the page',async()=>{
 const e=fallbackPanelEnvironment({native:true}),updates=[];
 const close=async()=>{
  await e.motion(()=>updates.push('restore'),{kind:'resize',direction:'back'});
  await e.motion(()=>updates.push('close'),{kind:'drawer',direction:'back'});
 };
 const closing=close();
 assert.equal(e.transitions.length,0);assert.equal(e.animations.length,1);
 assert.deepEqual(updates,['restore']);
 e.animations[0].finish();await Promise.resolve();await Promise.resolve();
 assert.equal(e.animations.length,2);assert.deepEqual(updates,['restore']);
 assert.equal(e.transitions.length,0);
 e.animations[1].finish();await closing;
 assert.deepEqual(updates,['restore','close']);
 assert.equal(e.root.dataset.motion,undefined);
});

function fallbackPanelEnvironment({native=false}={}){
 const e=environment({native}),animations=[];
 let bounds={left:600,top:12,width:580,height:776};
 const panel={dataset:{},style:{},getBoundingClientRect:()=>bounds,animate(frames,options){
  let finish,reject;const animation={frames,options,finished:new Promise((resolve,fail)=>{finish=resolve;reject=fail;}),finish,cancel(){reject(new Error('cancelled'));}};
  animations.push(animation);return animation;
 }};
 e.doc.querySelector=()=>panel;e.doc.querySelectorAll=()=>[panel];
 return {...e,panel,animations,setBounds:next=>{bounds=next;}};
}

test('without snapshots resize animates geometry and close keeps the panel mounted until offscreen',async()=>{
 const e=fallbackPanelEnvironment();
 const resize=e.motion(()=>e.setBounds({left:16,top:16,width:1168,height:768}),{kind:'resize'});
 assert.equal(e.animations[0].options.duration,420);
 assert.equal(e.animations[0].frames[0].left,'600px');assert.equal(e.animations[0].frames[0].width,'580px');
 assert.equal(e.animations[0].frames[1].width,'1168px');assert.equal(e.animations[0].frames[0].transform,'none');
 e.animations[0].finish();await resize;
 assert.equal(e.panel.style.position,'');assert.equal(e.panel.style.width,'');
 let closed=false;const closing=e.motion(()=>{closed=true;},{kind:'drawer',direction:'back'});
 assert.equal(closed,false);assert.match(e.animations[1].frames.at(-1).transform,/translateX\(1208px\)/);
 e.animations[1].finish();await closing;
 assert.equal(closed,true);assert.equal(e.root.dataset.motion,undefined);
});

test('interrupted motion resolves waiters and reduced motion completes a close sequence immediately',async()=>{
 const e=fallbackPanelEnvironment();let closed=0;
 const closing=e.motion(()=>closed++,{kind:'drawer',direction:'back'});
 const resize=e.motion(()=>{}, {kind:'resize'});
 await closing;assert.equal(closed,1);
 e.animations[1].finish();await resize;
 assert.equal(closed,1);
 const reduced=environment({reduced:true});
 await reduced.motion(()=>closed++,{kind:'resize'});
 await reduced.motion(()=>closed++,{kind:'drawer',direction:'back'});
 assert.equal(closed,3);assert.equal(reduced.transitions.length,0);
});


test('record opens animate only the mounted panel even when document snapshots are supported',async()=>{
 const e=fallbackPanelEnvironment({native:true});let opened=0;
 const done=e.motion(()=>opened++,{kind:'drawer'});
 assert.equal(opened,1);assert.equal(e.transitions.length,0);
 assert.equal(e.animations.length,1);assert.match(e.animations[0].frames[0].transform,/translateX/);
 e.animations[0].finish();await done;
 assert.equal(e.root.dataset.motion,undefined);
 assert.equal(e.panel.dataset.motionEntered,'true');
});


test('resizing interpolates corner radius and an interrupted resize restores layout styles',async()=>{
 const e=fallbackPanelEnvironment({native:true});let radius='22px';
 e.panel.style.position='relative';e.panel.style.width='32rem';
 e.win.getComputedStyle=()=>({borderRadius:radius});
 const resizing=e.motion(()=>{radius='20px';e.setBounds({left:16,top:16,width:1168,height:768});},{kind:'resize'});
 assert.equal(e.animations[0].frames[0].borderRadius,'22px');
 assert.equal(e.animations[0].frames[1].borderRadius,'20px');
 assert.equal(e.panel.style.position,'fixed');
 const theme=e.motion(()=>{}, {kind:'theme'});
 await resizing;
 assert.equal(e.panel.style.position,'relative');assert.equal(e.panel.style.width,'32rem');
 assert.equal(e.animations.length,1);assert.equal(e.transitions.length,1);
 e.callbacks[0]();e.transitions[0].finish();await theme;
 assert.equal(e.root.dataset.motion,undefined);
});


test('finishing a drawer close cancels its forwards fill so a reused panel cannot stay invisible',async()=>{
 const e=fallbackPanelEnvironment();let cancels=0,reopened=false;const animate=e.panel.animate;e.panel.animate=(frames,options)=>{const animation=animate(frames,options),cancel=animation.cancel;animation.cancel=()=>{cancels++;cancel();};return animation;};
 const closing=e.motion(()=>{reopened=true;},{kind:'drawer',direction:'back'});assert.equal(reopened,false);e.animations[0].finish();await closing;assert.equal(reopened,true);assert.equal(cancels,1);assert.equal(e.root.dataset.motion,undefined);
});
