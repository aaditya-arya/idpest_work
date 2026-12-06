'use client';
import WorkspaceSelect from './workspace-select';

import {useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Search, Monitor, Tablet, PanelLeftOpen, PanelLeftClose, UserRound, Info, RotateCcw, Sun, Moon} from 'lucide-react';
import {useLiquidIndicator} from './fluid-motion';

export function DeviceNotice() {
  return <section className="device-notice" aria-labelledby="device-notice-title">
    <div className="device-notice-card"><span className="device-notice-icons" aria-hidden="true"><Monitor size={40}/><Tablet size={30}/></span><h1 id="device-notice-title">Use in Desktop or Tablet Devices</h1><strong>NOT Made for Phone</strong><p>Open ID Pest on a desktop or tablet to use the workspace.</p></div>
  </section>;
}

export default function WorkspaceSidebar({items, page, user, users, expanded, theme, onToggleTheme, onToggle, onNavigate, onSearch, onSwitchRole, onRules, onReset}) {
  const nav=useRef(null),scroll=useRef(null),tipId=useId(),navId=useId();
  const [tooltip,setTooltip]=useState(null);
  const signature=expanded+'|'+page+'|'+items.map(([name,,label])=>name+label).join('|');
  const glow=useLiquidIndicator(nav,signature);
  const showTip=element=>{if(expanded)return;const bounds=element.getBoundingClientRect();setTooltip({label:element.getAttribute('aria-label'),left:bounds.right+17,top:bounds.top+bounds.height/2})};
  const hideTip=()=>setTooltip(null);
  useEffect(()=>{hideTip();const selected=nav.current?.querySelector('[aria-current="page"]');if(selected&&scroll.current){const top=selected.offsetTop,bottom=top+selected.offsetHeight;if(top<scroll.current.scrollTop)scroll.current.scrollTop=top;else if(bottom>scroll.current.scrollTop+scroll.current.clientHeight)scroll.current.scrollTop=bottom-scroll.current.clientHeight;}},[signature]);
  useEffect(()=>{const clear=()=>hideTip();window.addEventListener('scroll',clear,true);window.addEventListener('resize',clear);return()=>{window.removeEventListener('scroll',clear,true);window.removeEventListener('resize',clear)}},[]);
  const hoverProps={onPointerEnter:event=>showTip(event.currentTarget),onPointerLeave:hideTip,onFocus:event=>showTip(event.currentTarget),onBlur:hideTip,onKeyDown:event=>{if(event.key==='Escape')hideTip()}};
  const ToggleIcon=expanded?PanelLeftClose:PanelLeftOpen,ThemeIcon=theme==='dark'?Moon:Sun;
  // Navigation preserves the open state on desktop and tablet alike.
  const activate=action=>action();
  return <><aside className="utility-rail role-rail" aria-label={`${user.role} navigation`}>
    <div className="sidebar-heading"><button type="button" className="sidebar-toggle" onClick={onToggle} aria-label={expanded?'Collapse sidebar':'Expand sidebar'} aria-expanded={expanded} aria-controls={navId} aria-keyshortcuts="Control+B Meta+B" title={`${expanded?'Collapse':'Expand'} sidebar (Ctrl+B)`}><ToggleIcon size={23} aria-hidden="true"/></button><span className="sidebar-label">Navigation</span></div>
    <div className="sidebar-role">{expanded?<><label><span>Viewing as</span><WorkspaceSelect aria-label="Viewing as" value={user.role} onChange={event=>onSwitchRole(event.target.value)}>{[['Management',['Admin']],['Sales',['Sales Manager','Sales Executive']],['CRM intake',['CRM Manager','CRM Executive']]].map(([label,roles])=><optgroup key={label} label={label}>{roles.map(role=><option key={role} disabled={!users.some(person=>person.active&&person.role===role)}>{role}</option>)}</optgroup>)}</WorkspaceSelect></label><small>{user.name}</small></>:<button type="button" aria-label={`Viewing as ${user.role}. Expand to change role`} {...hoverProps} onClick={onToggle}><UserRound size={22} aria-hidden="true"/></button>}</div>
    <div className="rail-scroll" ref={scroll}><nav id={navId} ref={nav} aria-label="Main navigation" data-glow={!!glow}>{glow&&<span className="rail-glow" aria-hidden="true" style={{width:glow.width,height:glow.height,transform:`translate3d(${glow.left}px,${glow.top}px,0)`}}/>}{items.map(([name, Icon, label]) => <button key={name} type="button" className={page === name ? 'active' : ''} aria-current={page === name ? 'page' : undefined} aria-label={label || name} aria-describedby={tooltip?.label===(label||name)?tipId:undefined} {...hoverProps} onClick={() => activate(()=>onNavigate(name))}><Icon size={21} aria-hidden="true"/><span className="sidebar-label">{label || name}</span></button>)}</nav></div>
    <div className="rail-search"><button type="button" {...hoverProps} onClick={()=>activate(onSearch)} aria-label="Find a customer" aria-describedby={tooltip?.label==='Find a customer'?tipId:undefined}><Search size={21} aria-hidden="true"/><span className="sidebar-label">Find a customer</span></button><button type="button" {...hoverProps} onClick={()=>activate(onRules)} aria-label="Workflow rules" title="Workflow rules"><Info size={21} aria-hidden="true"/><span className="sidebar-label">Rules</span></button><button type="button" {...hoverProps} onClick={()=>activate(onReset)} aria-label="Reset workspace" title="Reset workspace"><RotateCcw size={21} aria-hidden="true"/><span className="sidebar-label">Reset</span></button><button type="button" className="sidebar-theme-toggle" role="switch" aria-checked={theme==='dark'} aria-label="Dark mode" title="Toggle light / dark appearance" {...hoverProps} onClick={onToggleTheme}><ThemeIcon key={theme} size={21} aria-hidden="true"/><span className="sidebar-label">Dark mode</span><span className="theme-switch sidebar-label" aria-hidden="true"/></button><span className="sidebar-shortcut sidebar-label"><kbd>Ctrl</kbd> + <kbd>B</kbd> to toggle</span></div>
  </aside>{tooltip&&createPortal(<div id={tipId} className="rail-tooltip" role="tooltip" style={{left:tooltip.left,top:tooltip.top}}>{tooltip.label}</div>,document.body)}</>;
}
