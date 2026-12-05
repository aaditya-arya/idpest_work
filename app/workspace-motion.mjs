import {flushSync} from 'react-dom';

// Finish pending updates before replacing their animation. Rapid navigation must
// neither replay an old destination nor discard a theme or close action.
export function createWorkspaceMotion({getDocument=()=>globalThis.document,getWindow=()=>globalThis.window,commit=flushSync}={}) {
 let active=null,inCommit=false;
 return function motion(update,{kind='page',direction='forward',origin}={}) {
  if(inCommit){update();return;}
  if(active){active.apply();active.transition?.skipTransition();active.clean();active=null;}
  const doc=getDocument(),win=getWindow();
  if(!doc||!win||doc.visibilityState==='hidden'||win.matchMedia('(prefers-reduced-motion: reduce)').matches){inCommit=true;try{commit(update);}finally{inCommit=false;}return;}
  const root=doc.documentElement;
  let applied=false,native=false;
  const entry={apply:()=>{if(!applied){applied=true;inCommit=true;try{commit(update);if(native)for(const element of doc.querySelectorAll?.('.content,.master-view,.record-drawer.dialog,.record-tab-panel')||[])element.dataset.motionEntered='true';}finally{inCommit=false;}}},clean:()=>{
   if(active!==entry)return;
   delete root.dataset.motion;delete root.dataset.motionDirection;delete root.dataset.motionFallback;
   active=null;
  }};
  active=entry;root.dataset.motion=kind;root.dataset.motionDirection=direction;
  const bounds=origin?.getBoundingClientRect?.();
  const x=bounds?bounds.left+bounds.width/2:win.innerWidth/2;
  const y=bounds?bounds.top+bounds.height/2:win.innerHeight/2;
  root.style.setProperty('--theme-x',`${x}px`);root.style.setProperty('--theme-y',`${y}px`);
  root.style.setProperty('--theme-radius',`${Math.hypot(Math.max(x,win.innerWidth-x),Math.max(y,win.innerHeight-y))}px`);
  if(typeof doc.startViewTransition!=='function'){
   root.dataset.motionFallback=kind;entry.apply();
   win.setTimeout(entry.clean,720);return;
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
