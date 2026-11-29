'use client';
import React, {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {X} from 'lucide-react';

// Compare actual form values: opening a form, or restoring its original values,
// must not cause an unsaved-change warning. Hidden conditional fields are included
// only when they are part of the active form.
export function formSnapshot(root) {
  return JSON.stringify([...root.querySelectorAll('form')].map(form => [...new FormData(form)].map(([key, value]) => [key, String(value)]).sort(([a], [b]) => a.localeCompare(b))));
}

export default function WorkspaceDialog({title, wide, error, onClose, children}) {
  const box = useRef(null), original = useRef(null), keepEditing = useRef(null), pending = useRef(null);
  const [confirm, setConfirm] = useState(false);
  const confirmRef = useRef(false);
  confirmRef.current = confirm;
  useLayoutEffect(() => {original.current = formSnapshot(box.current);}, []);

  function requestLeave(action = onClose) {
    if (confirmRef.current) return;
    if (formSnapshot(box.current) !== original.current) {pending.current = action; setConfirm(true);}
    else action();
  }
  const closeRef = useRef(null);
  closeRef.current = () => requestLeave();
  useEffect(() => {
    const prior = document.activeElement;
    const background = document.querySelector('.app');
    const priorInert = background?.inert, priorOverflow = document.body.style.overflow;
    if (background) background.inert = true;
    document.body.style.overflow = 'hidden';
    const controls = () => [...box.current.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]')].filter(element => element.getClientRects().length);
    box.current?.focus({preventScroll: true});
    const keyboard = event => {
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
      if (prior?.isConnected) prior.focus();
    };
  }, []);
  const editedFocus = useRef(null);
  useEffect(() => {
    if (confirm) {editedFocus.current = document.activeElement; keepEditing.current?.focus();}
    else if (editedFocus.current?.isConnected) editedFocus.current.focus();
  }, [confirm]);

  return <div className="overlay" onClick={() => requestLeave()}>
    <section ref={box} tabIndex={-1} className={`dialog${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={confirm ? 'Discard unsaved changes?' : title} onClick={event => event.stopPropagation()}>
      <div className="dialog-content" hidden={confirm}>
        <div className="panelhead"><h2>{title}</h2><button className="icon" aria-label="Close dialog" onClick={() => requestLeave()}><X/></button></div>
        {error && <div role="alert" className="error">{error}</div>}
        {children({onCancel: () => requestLeave(), onLeave: requestLeave})}
      </div>
      {confirm && <div className="unsaved-confirm" role="alertdialog" aria-modal="true" aria-labelledby="unsaved-title" aria-describedby="unsaved-message"><h2 id="unsaved-title">Discard unsaved changes?</h2><p id="unsaved-message">You have edited this form. Keep editing, or discard your changes and close it.</p><div className="actions"><button ref={keepEditing} className="primary" onClick={() => setConfirm(false)}>Keep editing</button><button onClick={() => {const action = pending.current; setConfirm(false); action?.();}}>Discard changes</button></div></div>}
    </section>
  </div>;
}
