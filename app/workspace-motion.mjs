import {flushSync} from 'react-dom';
import {recordMotionRules} from './record-motion.mjs';

// Only theme changes and saved record rows need document snapshots.
// Panels and navigation animate their mounted surface; the page stays live.
export function createWorkspaceMotion({getDocument=()=>globalThis.document,getWindow=()=>globalThis.window,commit=flushSync}={}) {
 let active=null,inCommit=false;
 return function motion(update,{kind='page',direction='forward',origin,recordIds=[]}={}) {
  if(inCommit){update();return Promise.resolve();}
  if(active){active.apply();active.transition?.skipTransition();active.animation?.cancel();active.clean();active=null;}
  const doc=getDocument(),win=getWindow();
  if(!doc||!win||doc.visibilityState==='hidden'||win.matchMedia('(prefers-reduced-motion: reduce)').matches){inCommit=true;try{commit(update);}finally{inCommit=false;}return Promise.resolve();}
  const root=doc.documentElement;
  let applied=false,native=false,recordStyle=null,previousRows=[],restoreSurface=null;
  const targets=new Set(recordIds.filter(Boolean)),namedRows=new Map();
  const prepareRows=()=>{
   const names=[];
   for(const row of doc.querySelectorAll?.('[data-record-id]')||[]){
    if(!targets.has(row.dataset.recordId)||!/^record-row-[a-zA-Z0-9_-]+$/.test(row.dataset.motionName||''))continue;
    if(!namedRows.has(row))namedRows.set(row,row.style.viewTransitionName||'');
    row.style.viewTransitionName=row.dataset.motionName;names.push(row.dataset.motionName);
   }
   return names;
  };
  const markEntered=()=>{for(const element of doc.querySelectorAll?.('.content,.master-view,.record-drawer.dialog,.record-tab-panel,.crm-profile-panel,.sidebar-theme-toggle>svg')||[])element.dataset.motionEntered='true';};
  let complete;const done=new Promise(resolve=>{complete=resolve;});
  const entry={apply:()=>{if(!applied){applied=true;inCommit=true;try{commit(update);
    // Pointer feedback belongs to its old control, never the newly opened view.
    for(const ripple of doc.querySelectorAll?.('.water-surface')||[])ripple.remove?.();
    if(native){markEntered();if(kind==='records'){
    const nextRows=prepareRows();
    if(doc.createElement){recordStyle=doc.createElement('style');recordStyle.textContent=recordMotionRules(previousRows,nextRows);doc.head.append(recordStyle);}
   }}}finally{inCommit=false;}}},clean:()=>{
   if(active!==entry)return;
   entry.animation?.cancel();restoreSurface?.();recordStyle?.remove();for(const [row,prior]of namedRows)row.style.viewTransitionName=prior;
   delete root.dataset.motion;delete root.dataset.motionDirection;delete root.dataset.motionFallback;
   active=null;complete();
  }};
  active=entry;root.dataset.motion=kind;root.dataset.motionDirection=direction;
  if(!['theme','drawer','records','resize'].includes(kind)){
   // No fullscreen snapshot, no sidebar remount, and no delayed navigation.
   root.dataset.motionFallback=kind;entry.apply();
   const selector=kind==='tab'?'.record-drawer .record-tab-panel':kind==='module'?'.admin-sales-body':kind==='collection'?'.sales-table-results':kind==='chart'?'.sales-history-chart':'.workspace-shell .content';
   const crmSurface=kind==='tab'?'.record-drawer .crm-profile-panel':kind==='module'?'.crm-experience':null;
   const surface=doc.querySelector?.(selector)||(crmSurface&&doc.querySelector?.(crmSurface))||doc.querySelector?.('.workspace-shell .content');
   if(typeof surface?.animate!=='function'){win.setTimeout(entry.clean,320);return done;}
   delete root.dataset.motionFallback;markEntered();
   const distance=kind==='role'?0:kind==='tab'?3:kind==='collection'?12:8;
   const transform=kind==='tab'?`translateY(${distance}px)`:`translateX(${direction==='back'?-distance:distance}px)`;
   try{
    entry.animation=surface.animate([{opacity:kind==='role'?.65:kind==='collection'?.25:.78,transform},{opacity:1,transform:'none'}],{duration:kind==='tab'?180:kind==='role'?260:kind==='module'?360:kind==='collection'?280:240,easing:'cubic-bezier(.22,.72,.18,1)'});
    entry.animation.finished.then(entry.clean,entry.clean);
   }catch{entry.clean();}
   return done;
  }
  if(kind==='theme'){
   const bounds=origin?.getBoundingClientRect?.();
   const x=bounds?bounds.left+bounds.width/2:win.innerWidth/2;
   const y=bounds?bounds.top+bounds.height/2:win.innerHeight/2;
   root.style.setProperty('--theme-x',`${x}px`);root.style.setProperty('--theme-y',`${y}px`);
   root.style.setProperty('--theme-radius',`${Math.ceil(Math.hypot(Math.max(x,win.innerWidth-x),Math.max(y,win.innerHeight-y)))+2}px`);
  }
  if(['drawer','resize'].includes(kind)||typeof doc.startViewTransition!=='function'){
   root.dataset.motionFallback=kind;
   // Never snapshot the background when inspecting a record. Transparent page
   // surfaces otherwise composite the old dashboard and a new table together.
   // For close, commit removal only after the panel has left the viewport.
   const surface=doc.querySelector?.('.record-drawer.dialog');
   if(kind==='drawer'&&direction==='back'&&typeof surface?.animate==='function'){
    markEntered();
    try{
     const distance=win.innerWidth-surface.getBoundingClientRect().left+24;
     entry.animation=surface.animate([{transform:'none',opacity:1},{transform:'translateX(-12px)',opacity:1,offset:.15},{transform:`translateX(${distance}px)`,opacity:0}],{duration:360,easing:'cubic-bezier(.32,0,.2,1)',fill:'forwards'});
     entry.animation.finished.then(()=>{entry.apply();entry.clean();},()=>{entry.apply();entry.clean();});
    }catch{entry.apply();entry.clean();}
    return done;
   }
   const before=kind==='resize'?surface?.getBoundingClientRect():null;
   const beforeRadius=before?win.getComputedStyle?.(surface).borderRadius:undefined;
   entry.apply();
   const next=doc.querySelector?.('.record-drawer.dialog');
   if(['resize','drawer'].includes(kind)&&typeof next?.animate==='function'){
    markEntered();
    const after=next.getBoundingClientRect();
    let frames=[{transform:`translateX(${win.innerWidth-after.left+24}px)`,opacity:0},{transform:'none',opacity:1}];
    try{
     if(before){
      // Interpolate bounds instead of scaling the text inside the panel.
      const fixed={position:'fixed',margin:'0',maxWidth:'none',left:`${after.left}px`,top:`${after.top}px`,width:`${after.width}px`,height:`${after.height}px`};
      const prior=Object.fromEntries(Object.keys(fixed).map(key=>[key,next.style[key]||'']));
      restoreSurface=()=>Object.assign(next.style,prior);
      Object.assign(next.style,fixed);
      const bounds=rect=>({left:`${rect.left}px`,top:`${rect.top}px`,width:`${rect.width}px`,height:`${rect.height}px`,transform:'none',opacity:1});
      const afterRadius=win.getComputedStyle?.(next).borderRadius;
      frames=[{...bounds(before),...(beforeRadius?{borderRadius:beforeRadius}:{})},{...bounds(after),...(afterRadius?{borderRadius:afterRadius}:{})}];
     }
     entry.animation=next.animate(frames,{duration:420,easing:kind==='resize'?'cubic-bezier(.2,.8,.2,1)':'cubic-bezier(.22,.72,.18,1)',composite:'replace'});
     entry.animation.finished.then(entry.clean,entry.clean);
    }catch{entry.clean();}
    return done;
   }
   win.setTimeout(entry.clean,kind==='theme'?660:0);return done;
  }
  try{
   if(kind==='records')previousRows=prepareRows();
   native=true;entry.transition=doc.startViewTransition(entry.apply);
   entry.transition.ready.catch(()=>{});
   entry.transition.updateCallbackDone.catch(()=>{});
   entry.transition.finished.then(entry.clean,entry.clean);
  }catch{native=false;entry.apply();entry.clean();}
  return done;
 };
}
export const transitionWorkspace=createWorkspaceMotion();
