'use client';

import {useEffect,useState,useRef} from 'react';

import {transitionWorkspace} from '../workspace-motion.mjs';

const KEY='idpest-appearance';
const resolveTheme=value=>value==='dark'||value==='light'?value:window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';

export default function useWorkspaceTheme() {
  const [theme,setTheme]=useState('light'),desired=useRef('light');
  useEffect(()=>{
    let saved;
    try{saved=localStorage.getItem(KEY)}catch{}
    const apply=value=>{const next=resolveTheme(value);document.documentElement.dataset.theme=next;desired.current=next;setTheme(next)};
    apply(saved);
    const sync=event=>{if(event.key===KEY||event.key===null)apply(event.newValue)};
    window.addEventListener('storage',sync);
    return()=>window.removeEventListener('storage',sync);
  },[]);
  const toggleTheme=event=>{
    const next=desired.current==='dark'?'light':'dark';desired.current=next;
    transitionWorkspace(()=>{
      document.documentElement.dataset.theme=next;setTheme(next);
      try{localStorage.setItem(KEY,next)}catch{}
    },{kind:'theme',direction:next==='light'?'forward':'back',origin:event?.currentTarget});
  };
  return {theme,toggleTheme};
}
