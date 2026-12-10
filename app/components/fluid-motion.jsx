'use client';

import {useEffect} from 'react';

// Track input modality without measuring or adding animated feedback layers.
export function useFluidFeedback() {
  useEffect(() => {
    // Restoring focus after a pointer-opened panel must not leave a keyboard ring.
    // Keep focus itself intact so Tab and Escape still return to the record.
    const root=document.documentElement;
    const pointer=()=>{root.dataset.inputModality='pointer';};
    const keyboard=event=>{if(!event.metaKey&&!event.ctrlKey&&!event.altKey)root.dataset.inputModality='keyboard';};
    document.addEventListener('pointerdown',pointer,true);
    document.addEventListener('keydown',keyboard,true);
    return () => {
      document.removeEventListener('pointerdown',pointer,true);
      document.removeEventListener('keydown',keyboard,true);
      delete root.dataset.inputModality;
    };
  }, []);

  useEffect(() => {
    const dismiss = event => document.querySelectorAll('.account-menu[open]').forEach(menu => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !menu.contains(event.target)) {
        menu.open = false;
        if (event.type === 'keydown') menu.querySelector('summary')?.focus();
      }
    });
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('keydown', dismiss);
    return () => {document.removeEventListener('pointerdown', dismiss); document.removeEventListener('keydown', dismiss);};
  }, []);
}
