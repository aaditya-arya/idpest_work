import {flushSync} from 'react-dom';

// Only themes and record drawers need document snapshots. Navigation animates
// the content surface in place, leaving the sidebar continuously rendered.
export function createWorkspaceMotion({getDocument=()=>globalThis.document,getWindow=()=>globalThis.window,commit=flushSync}={}) {
 let active=null,inCommit=false;
 return function motion(update,{kind='page',direction='forward',origin}={}) {
  if(inCommit){update();return;}
  if(active){active.apply();active.transition?.skipTransition();active.animation?.cancel();active.clean();active=null;}
  const doc=getDocument(),win=getWindow();
  if(!doc||!win||doc.visibilityState==='hidden'||win.matchMedia('(prefers-reduced-motion: reduce)').matches){inCommit=true;try{commit(update);}finally{inCommit=false;}return;}
  const root=doc.documentElement;
  let applied=false,native=false;
  const markEntered=()=>{for(const element of doc.querySelectorAll?.('.content,.master-view,.record-drawer.dialog,.record-tab-panel,.sidebar-theme-toggle>svg')||[])element.dataset.motionEntered='true';};
  const entry={apply:()=>{if(!applied){applied=true;inCommit=true;try{commit(update);if(native)markEntered();}finally{inCommit=false;}}},clean:()=>{
   if(active!==entry)return;
   delete root.dataset.motion;delete root.dataset.motionDirection;delete root.dataset.motionFallback;
   active=null;
  }};
  active=entry;root.dataset.motion=kind;root.dataset.motionDirection=direction;
  if(!['theme','drawer'].includes(kind)){
   // No fullscreen snapshot, no sidebar remount, and no delayed navigation.
   root.dataset.motionFallback=kind;entry.apply();
   const surface=doc.querySelector?.(kind==='tab'?'.record-drawer .record-tab-panel':'.workspace-shell .content');
   if(typeof surface?.animate!=='function'){win.setTimeout(entry.clean,320);return;}
   delete root.dataset.motionFallback;markEntered();
   const distance=kind==='role'?0:kind==='tab'?3:8;
   const transform=kind==='tab'?`translateY(${distance}px)`:`translateX(${direction==='back'?-distance:distance}px)`;
   try{
    entry.animation=surface.animate([{opacity:kind==='role'?.65:.78,transform},{opacity:1,transform:'none'}],{duration:kind==='tab'?180:kind==='role'?260:240,easing:'cubic-bezier(.22,.72,.18,1)'});
    entry.animation.finished.then(entry.clean,entry.clean);
   }catch{entry.clean();}
   return;
  }
  if(kind==='theme'){
   const bounds=origin?.getBoundingClientRect?.();
   const x=bounds?bounds.left+bounds.width/2:win.innerWidth/2;
   const y=bounds?bounds.top+bounds.height/2:win.innerHeight/2;
   root.style.setProperty('--theme-x',`${x}px`);root.style.setProperty('--theme-y',`${y}px`);
   root.style.setProperty('--theme-radius',`${Math.ceil(Math.hypot(Math.max(x,win.innerWidth-x),Math.max(y,win.innerHeight-y)))+2}px`);
  }
  if(typeof doc.startViewTransition!=='function'){
   root.dataset.motionFallback=kind;entry.apply();
   win.setTimeout(entry.clean,660);return;
  }
  try{
   native=true;entry.transition=doc.startViewTransition(entry.apply);
   entry.transition.ready.catch(()=>{});
   entry.transition.updateCallbackDone.catch(()=>{});
   entry.transition.finished.then(entry.clean,entry.clean);
  }catch{native=false;entry.apply();entry.clean();}
 };
}
export const transitionWorkspace=createWorkspaceMotion();
