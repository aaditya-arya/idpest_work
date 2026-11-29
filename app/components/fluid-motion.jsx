'use client';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';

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

// Track the selected control as labels wrap, roles change and fonts finish loading.
export function useLiquidIndicator(container, signature) {
  const [position, setPosition] = useState(null);
  useLayoutEffect(() => {
    let alive = true;
    const element = container.current;
    if (!element) return;
    const measure = () => {
      if (!alive) return;
      const selected = element.querySelector('[aria-current="page"]');
      if (!selected) {setPosition(null); return;}
      const next = {left:selected.offsetLeft, top:selected.offsetTop, width:selected.offsetWidth, height:selected.offsetHeight, contentHeight:element.offsetHeight};
      setPosition(prior => prior && Object.keys(next).every(key => prior[key] === next[key]) ? prior : next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    element.querySelectorAll('button').forEach(button => observer.observe(button));
    window.addEventListener('resize',measure);
    document.fonts?.ready.then(measure);
    return () => {alive=false;observer.disconnect();window.removeEventListener('resize',measure);};
  }, [container,signature]);
  return position;
}

export function FluidNav({items, page, onNavigate}) {
  const nav = useRef(null);
  const pill = useLiquidIndicator(nav, page+'|'+items.map(([name,,label])=>name+label).join('|'));
  return <div className="nav-scroll-shell">
    <nav ref={nav} className="fluid-nav" aria-label="Main navigation" data-ready={!!pill}>
      {pill && <span className="nav-water-pill" aria-hidden="true" style={{width:pill.width,height:pill.height,transform:`translate3d(${pill.left}px,${pill.top}px,0)`}}/>}
      {items.map(([name, Icon, label]) => <button key={name} type="button" className={page === name ? 'active' : ''} aria-current={page === name ? 'page' : undefined} onClick={() => onNavigate(name)}>{Icon && <span className="nav-liquid-icon" aria-hidden="true"><Icon size={19}/></span>}<span>{label || name}</span></button>)}
    </nav>
  </div>;
}
