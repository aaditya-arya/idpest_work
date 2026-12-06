'use client';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {X,PanelRight,Maximize2,Minimize2} from 'lucide-react';
import {transitionWorkspace} from '../workspace-motion.mjs';
import {createPortal} from 'react-dom';
import {RecordPanelContext} from './record-panel-context';

// Compare actual form values: opening a form, or restoring its original values,
// must not cause an unsaved-change warning. Hidden conditional fields are included
// only when they are part of the active form.
export function formSnapshot(root) {
  return JSON.stringify([...root.querySelectorAll('form')].map(form => [...new FormData(form)].map(([key, value]) => [key, String(value)]).sort(([a], [b]) => a.localeCompare(b))));
}

export default function WorkspaceDialog({title,subtitle='Record workspace',wide,error,onClose,children,variant='drawer'}) {
  const box = useRef(null), original = useRef(null), keepEditing = useRef(null), pending = useRef(null);
  const [confirm, setConfirm] = useState(false),[maximized,setMaximized]=useState(false);
  const leaving=useRef(false),resizing=useRef(false),resizeTask=useRef(null),mounted=useRef(true),expanded=useRef(maximized);
  expanded.current=maximized;
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
  const scrollPositions=useRef(null);
  const confirmRef = useRef(false);
  confirmRef.current = confirm;
  useLayoutEffect(() => {original.current = formSnapshot(box.current);}, []);

  async function toggleMaximized() {
    if(leaving.current||resizing.current)return;
    resizing.current=true;
    scrollPositions.current=[...box.current.querySelectorAll('.record-overview-scroll,.formbody,.drawer-form-content')].map(element=>{
      const bounds=element.getBoundingClientRect();
      const tabsHeight=element.querySelector('.record-tabs')?.getBoundingClientRect().height||0;
      const anchor=element.scrollTop>0?[...element.querySelectorAll('.record-section,.form-section-title,label')].find(item=>{const rect=item.getBoundingClientRect();return rect.bottom>bounds.top+tabsHeight+2&&rect.top<bounds.bottom;}):null;
      return {element,top:element.scrollTop,left:element.scrollLeft,anchor,offset:anchor?anchor.getBoundingClientRect().top-bounds.top:0};
    });
    const next=!maximized;
    try{resizeTask.current=transitionWorkspace(()=>setMaximized(next),{kind:'resize'});await resizeTask.current;}
    finally{resizing.current=false;}
  }
  useLayoutEffect(()=>{
    for(const {element,top,left,anchor,offset}of scrollPositions.current||[]){
      if(!element.isConnected)continue;
      element.scrollLeft=left;
      element.scrollTop=anchor?.isConnected?element.scrollTop+anchor.getBoundingClientRect().top-element.getBoundingClientRect().top-offset:top;
    }
    scrollPositions.current=null;
  },[maximized]);

  async function leave(action) {
    if(leaving.current)return;
    leaving.current=true;
    // Keep the same record mounted until it has folded back to the side.
    if(resizing.current)await resizeTask.current;
    if(!mounted.current)return;
    if(expanded.current)await transitionWorkspace(()=>setMaximized(false),{kind:'resize',direction:'back'});
    if(mounted.current)await transitionWorkspace(action,{kind:'drawer',direction:'back'});
    leaving.current=false;
  }
  function requestLeave(action = onClose) {
    if (confirmRef.current||leaving.current) return;
    if (formSnapshot(box.current) !== original.current) {pending.current = action; setConfirm(true);}
    else leave(action);
  }
  const closeRef = useRef(null);
  closeRef.current = () => requestLeave();
  useEffect(() => {
    const prior = document.activeElement;
    const background = document.querySelector('.app');
    const priorInert = background?.inert, priorOverflow = document.body.style.overflow, priorPadding=document.body.style.paddingRight;
    const scrollbar=window.innerWidth-document.documentElement.clientWidth;
    if(scrollbar>0)document.body.style.paddingRight=`${scrollbar}px`;
    if (background) background.inert = true;
    document.body.style.overflow = 'hidden';
    const controls = () => [...box.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]')].filter(element => element.getClientRects().length);
    box.current?.focus({preventScroll: true});
    const keyboard = event => {
      if(event.defaultPrevented||box.current.querySelector('.workspace-select-popup[data-open]'))return;
      if (event.key === 'Escape') {event.preventDefault(); if (confirmRef.current) setConfirm(false); else closeRef.current();}
      if (event.key !== 'Tab') return;
      const items = controls(), first = items[0], last = items.at(-1);
      if (event.shiftKey && (document.activeElement === first || document.activeElement === box.current)) {event.preventDefault(); last?.focus();}
      else if (!event.shiftKey && document.activeElement === last) {event.preventDefault(); first?.focus();}
    };
    document.addEventListener('keydown', keyboard);
    return () => {
      document.removeEventListener('keydown', keyboard);
      if (background) background.inert = priorInert;
      document.body.style.overflow = priorOverflow;
      document.body.style.paddingRight=priorPadding;
      if(prior?.isConnected&&prior!==document.body)prior.focus({preventScroll:true});
      else document.querySelector('.app .role-rail [aria-current="page"]')?.focus({preventScroll:true});
    };
  }, []);
  const editedFocus = useRef(null);
  useEffect(() => {
    if (confirm) {editedFocus.current = document.activeElement; keepEditing.current?.focus();}
    else if (editedFocus.current?.isConnected) editedFocus.current.focus();
  }, [confirm]);

  const content=<RecordPanelContext.Provider value={{title,subtitle}}><div className={`overlay ${variant==='drawer'?'drawer-overlay':'confirmation-overlay'}${maximized?' is-maximized':''}`} onClick={() => requestLeave()}>
    <section ref={box} tabIndex={-1} className={`dialog ${variant==='drawer'?'record-drawer':'confirmation-dialog'}${wide ? ' wide' : ''}${maximized?' is-maximized':''}`} role="dialog" aria-modal="true" aria-label={confirm ? 'Discard unsaved changes?' : title} onClick={event => event.stopPropagation()}>
      <div className="dialog-content" hidden={confirm}>
        <div className="panelhead drawer-heading"><div className="drawer-heading-copy"><span className="drawer-context"><PanelRight size={15}/>{subtitle}</span><h2>{title}</h2></div><div className="drawer-heading-actions">{variant==='drawer'&&<button type="button" className="icon" aria-label={maximized?'Restore side panel':'Maximize details'} title={maximized?'Restore side panel':'Maximize details'} aria-pressed={maximized} onClick={toggleMaximized}>{maximized?<Minimize2 size={19}/>:<Maximize2 size={19}/>}</button>}<button type="button" className="icon" aria-label="Close dialog" onClick={() => requestLeave()}><X/></button></div></div>
        <div className="drawer-scroll">{error && <div role="alert" className="error">{error}</div>}
        {children({onCancel: () => requestLeave(), onLeave: requestLeave})}</div>
      </div>
      {confirm && <div className="unsaved-confirm" role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" aria-describedby="unsaved-message"><h2 id="unsaved-title">Discard unsaved changes?</h2><p id="unsaved-message">You have edited this form. Keep editing, or discard your changes and close it.</p><div className="actions"><button ref={keepEditing} className="primary" onClick={() => setConfirm(false)}>Keep editing</button><button onClick={() => {const action = pending.current; setConfirm(false); if(action)leave(action);}}>Discard changes</button></div></div>}
    </section>
  </div></RecordPanelContext.Provider>;
  return typeof document==='undefined'?content:createPortal(content,document.body);
}
