'use client';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {ChevronLeft, ChevronRight} from 'lucide-react';

// These layers live outside React's control trees so feedback never interrupts
// a button's action, a form's focus or the browser's native select behavior.
export function useFluidFeedback() {
  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const layers = new Set();
    const clear = () => {layers.forEach(layer => layer.remove()); layers.clear();};
    const ripple = event => {
      if (reducedMotion.matches || event.button > 0 || (event.type === 'click' && event.detail !== 0)) return;
      const control = event.target.closest?.('button, summary, select, input[type="checkbox"]');
      if (!control || control.disabled || !control.closest('.app, .overlay')) return;
      const bounds = control.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      const keyboard = event.type === 'click';
      const x = keyboard ? bounds.width / 2 : event.clientX - bounds.left;
      const y = keyboard ? bounds.height / 2 : event.clientY - bounds.top;
      const diameter = Math.hypot(Math.max(x, bounds.width - x), Math.max(y, bounds.height - y)) * 2;
      const layer = document.createElement('span');
      const ring = document.createElement('span');
      layer.className = 'water-surface';
      layer.setAttribute('aria-hidden', 'true');
      Object.assign(layer.style, {left: `${bounds.left}px`, top: `${bounds.top}px`, width: `${bounds.width}px`, height: `${bounds.height}px`, borderRadius: getComputedStyle(control).borderRadius});
      ring.className = 'water-ring';
      Object.assign(ring.style, {left: `${x - diameter / 2}px`, top: `${y - diameter / 2}px`, width: `${diameter}px`, height: `${diameter}px`});
      layer.append(ring);
      document.body.append(layer);
      layers.add(layer);
      const remove = () => {layer.remove(); layers.delete(layer);};
      ring.addEventListener('animationend', remove, {once: true});
      // Bound the layer lifetime even if styles change or the tab is suspended.
      window.setTimeout(remove, 1400);
    };
    const onMotionChange = () => {if (reducedMotion.matches) clear();};
    document.addEventListener('pointerdown', ripple, {passive: true});
    document.addEventListener('click', ripple, {passive: true});
    window.addEventListener('scroll', clear, true);
    window.addEventListener('resize', clear);
    reducedMotion.addEventListener('change', onMotionChange);
    return () => {
      document.removeEventListener('pointerdown', ripple);
      document.removeEventListener('click', ripple);
      window.removeEventListener('scroll', clear, true);
      window.removeEventListener('resize', clear);
      reducedMotion.removeEventListener('change', onMotionChange);
      clear();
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

export function FluidNav({items, page, onNavigate}) {
  const nav = useRef(null);
  const [pill, setPill] = useState(null);
  const [edges, setEdges] = useState({left: false, right: false});
  const itemNames = items.map(([name, , label]) => `${name}:${label}`).join('|');

  useLayoutEffect(() => {
    let alive = true;
    const element = nav.current;
    const measure = () => {
      if (!alive) return;
      const nextEdges = {left: element.scrollLeft > 2, right: element.scrollLeft + element.clientWidth < element.scrollWidth - 2};
      setEdges(prior => prior.left === nextEdges.left && prior.right === nextEdges.right ? prior : nextEdges);
      const selected = element.querySelector('[aria-current="page"]');
      if (!selected) {setPill(null); return;}
      const next = {left: selected.offsetLeft, top: selected.offsetTop, width: selected.offsetWidth, height: selected.offsetHeight};
      setPill(prior => prior && Object.keys(next).every(key => prior[key] === next[key]) ? prior : next);
    };
    measure();
    const selected = element.querySelector('[aria-current="page"]');
    if (selected) {
      const left = selected.offsetLeft, right = left + selected.offsetWidth;
      const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
      if (left < element.scrollLeft) element.scrollTo({left: Math.max(0, left - 8), behavior});
      else if (right > element.scrollLeft + element.clientWidth) element.scrollTo({left: right - element.clientWidth + 8, behavior});
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.querySelectorAll('button').forEach(button => observer.observe(button));
    element.addEventListener('scroll', measure, {passive: true});
    element.addEventListener('transitionend', measure);
    document.fonts?.ready.then(measure);
    return () => {alive = false; observer.disconnect(); element.removeEventListener('scroll', measure); element.removeEventListener('transitionend', measure);};
  }, [page, itemNames]);

  const scroll = direction => nav.current?.scrollBy({left: direction * nav.current.clientWidth * .7, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  return <div className="nav-scroll-shell" data-overflow={edges.left || edges.right}>
    {edges.left && <button className="nav-scroll-control" aria-label="Scroll navigation left" onClick={() => scroll(-1)}><ChevronLeft size={18}/></button>}
    <nav ref={nav} className="fluid-nav" aria-label="Main navigation" data-ready={!!pill}>
    {pill && <span className="nav-water-pill" aria-hidden="true" style={{width: pill.width, height: pill.height, transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`}}/>}
    {items.map(([name, Icon, label]) => <button key={name} className={page === name ? 'active' : ''} aria-current={page === name ? 'page' : undefined} onClick={() => onNavigate(name)}>{Icon && <Icon size={18} aria-hidden="true"/>}<span>{label || name}</span></button>)}
    </nav>
    {edges.right && <button className="nav-scroll-control" aria-label="Scroll navigation right" onClick={() => scroll(1)}><ChevronRight size={18}/></button>}
  </div>;
}
