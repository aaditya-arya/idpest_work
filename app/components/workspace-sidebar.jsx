'use client';

import {useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Search, Monitor, Tablet} from 'lucide-react';
import {useLiquidIndicator} from './fluid-motion';

export function DeviceNotice() {
  return <section className="device-notice" aria-labelledby="device-notice-title">
    <div className="device-notice-card"><span className="device-notice-icons" aria-hidden="true"><Monitor size={40}/><Tablet size={30}/></span><h1 id="device-notice-title">Use in Desktop or Tablet Devices</h1><strong>NOT Made for Phone</strong><p>Open ID Pest on a desktop or tablet to use the workspace.</p></div>
  </section>;
}

export default function WorkspaceSidebar({items, page, user, onNavigate, onSearch}) {
  const nav=useRef(null),scroll=useRef(null),tipId=useId();
  const [tooltip,setTooltip]=useState(null);
  const signature=page+'|'+items.map(([name,,label])=>name+label).join('|');
  const glow=useLiquidIndicator(nav,signature);
  const showTip=element=>{const bounds=element.getBoundingClientRect();setTooltip({label:element.getAttribute('aria-label'),left:bounds.right+17,top:bounds.top+bounds.height/2})};
  const hideTip=()=>setTooltip(null);
  useEffect(()=>{hideTip();const selected=nav.current?.querySelector('[aria-current="page"]');if(selected&&scroll.current){const top=selected.offsetTop,bottom=top+selected.offsetHeight;if(top<scroll.current.scrollTop)scroll.current.scrollTop=top;else if(bottom>scroll.current.scrollTop+scroll.current.clientHeight)scroll.current.scrollTop=bottom-scroll.current.clientHeight;}},[signature]);
  useEffect(()=>{const clear=()=>hideTip();window.addEventListener('scroll',clear,true);window.addEventListener('resize',clear);return()=>{window.removeEventListener('scroll',clear,true);window.removeEventListener('resize',clear)}},[]);
  const hoverProps={onPointerEnter:event=>showTip(event.currentTarget),onPointerLeave:hideTip,onFocus:event=>showTip(event.currentTarget),onBlur:hideTip,onKeyDown:event=>{if(event.key==='Escape')hideTip()}};
  return <><aside className="utility-rail role-rail" aria-label={`${user.role} shortcuts`} style={glow?{height:glow.contentHeight+81}:undefined}>
    <div className="rail-scroll" ref={scroll}><nav ref={nav} aria-label="Quick navigation" data-glow={!!glow}>{glow&&<span className="rail-glow" aria-hidden="true" style={{width:glow.width,height:glow.height,transform:`translate3d(${glow.left}px,${glow.top}px,0)`}}/>}{items.map(([name, Icon, label]) => <button key={name} type="button" className={page === name ? 'active' : ''} aria-current={page === name ? 'page' : undefined} aria-label={label || name} aria-describedby={tooltip?.label===(label||name)?tipId:undefined} {...hoverProps} onClick={() => onNavigate(name)}><Icon size={21} aria-hidden="true"/></button>)}</nav></div>
    <div className="rail-search"><button type="button" {...hoverProps} onClick={onSearch} aria-label="Find a customer" aria-describedby={tooltip?.label==='Find a customer'?tipId:undefined}><Search size={21} aria-hidden="true"/></button></div>
  </aside>{tooltip&&createPortal(<div id={tipId} className="rail-tooltip" role="tooltip" style={{left:tooltip.left,top:tooltip.top}}>{tooltip.label}</div>,document.body)}</>;
}
