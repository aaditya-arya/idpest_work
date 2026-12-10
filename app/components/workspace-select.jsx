'use client';
import {Children,isValidElement,useEffect,useId,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,ChevronDown} from 'lucide-react';

function choicesFrom(children,group='',disabled=false){
 const result=[];Children.forEach(children,node=>{if(!isValidElement(node))return;
  if(node.type==='option')result.push({value:String(node.props.value??node.props.children),label:node.props.children,disabled:disabled||!!node.props.disabled,group});
  else result.push(...choicesFrom(node.props.children,node.type==='optgroup'?node.props.label:group,disabled||!!node.props.disabled));
 });return result;
}

// Position once on opening: no floating sizing engine or ResizeObserver.
// The native select retains submission and required-field validation.
export default function WorkspaceSelect({children,value,defaultValue='',onChange,name,id,required=false,disabled=false,className='',triggerContent,...props}){
 delete props.popupSide;delete props.popupClassName;
 const generated=useId(),controlId=id||generated,menuId=generated+'-menu',native=useRef(null),trigger=useRef(null),popup=useRef(null),typeahead=useRef({text:'',time:0});
 const options=choicesFrom(children),[local,setLocal]=useState(()=>String(defaultValue||options[0]?.value||'')),chosen=String(value??local);
 if(chosen&&!options.some(option=>option.value===chosen))options.push({value:chosen,label:chosen,disabled:false,group:''});
 const selected=options.find(option=>option.value===chosen)||options[0],selectedIndex=options.indexOf(selected);
 const [open,setOpen]=useState(false),[highlight,setHighlight]=useState(0),[position,setPosition]=useState(null),[invalid,setInvalid]=useState(false);
 const close=()=>setOpen(false);
 const show=()=>{if(disabled)return;const bounds=trigger.current.getBoundingClientRect(),margin=8,below=window.innerHeight-bounds.bottom-margin,above=bounds.top-margin,up=below<180&&above>below,width=Math.min(Math.max(bounds.width,180),window.innerWidth-16);
  setPosition({left:Math.max(margin,Math.min(bounds.left,window.innerWidth-width-margin)),width,maxHeight:Math.max(90,Math.min(320,up?above-6:below-6)),...(up?{bottom:window.innerHeight-bounds.top+6}:{top:bounds.bottom+6})});setHighlight(Math.max(0,selectedIndex));setOpen(true);
 };
 const choose=index=>{const option=options[index];if(disabled||!option||option.disabled)return;native.current.value=option.value;native.current.dispatchEvent(new Event('change',{bubbles:true}));setOpen(false);trigger.current.focus();};
 const scrollTo=index=>{popup.current?.querySelector(`[data-option-index="${index}"]`)?.scrollIntoView?.({block:'nearest'});};
 const move=step=>{let next=open?highlight:selectedIndex;for(let count=0;count<options.length;count++){next=(next+step+options.length)%options.length;if(!options[next].disabled)break;}setHighlight(next);scrollTo(next);};
 const keyDown=event=>{
  if(['ArrowDown','ArrowUp','Home','End','Enter',' '].includes(event.key)){event.preventDefault();event.stopPropagation();if(!open){show();return;}if(event.key==='ArrowDown'||event.key==='ArrowUp')move(event.key==='ArrowDown'?1:-1);else if(event.key==='Home'||event.key==='End'){const indices=options.map((o,i)=>!o.disabled?i:-1).filter(i=>i>=0),index=event.key==='Home'?indices[0]:indices.at(-1);setHighlight(index);scrollTo(index);}else choose(highlight);}
  else if(event.key==='Escape'&&open){event.preventDefault();event.stopPropagation();close();}
  else if(event.key==='Tab')close();
  else if(event.key.length===1&&!event.ctrlKey&&!event.metaKey&&!event.altKey){const now=Date.now(),previous=typeahead.current;const text=now-previous.time<700?previous.text+event.key:event.key;typeahead.current={text,time:now};const index=options.findIndex(o=>!o.disabled&&String(o.label).toLowerCase().startsWith(text.toLowerCase()));if(index>=0){event.preventDefault();if(!open)show();setHighlight(index);scrollTo(index);}}
 };
 useEffect(()=>{if(!open)return;popup.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({block:'nearest'});const outside=event=>{if(!popup.current?.contains(event.target)&&!trigger.current?.contains(event.target))setOpen(false);},scroll=event=>{if(!popup.current?.contains(event.target))setOpen(false);},resize=()=>setOpen(false);
  document.addEventListener('pointerdown',outside);window.addEventListener('scroll',scroll,true);window.addEventListener('resize',resize);return()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('scroll',scroll,true);window.removeEventListener('resize',resize);};
 },[open]);
 return <span className="workspace-select-field">
  <select {...props} ref={native} hidden tabIndex={-1} aria-hidden="true" id={controlId+'-value'} name={name} required={required} disabled={disabled} value={chosen} onInvalid={event=>{event.preventDefault();setInvalid(true);trigger.current.focus();}} onChange={event=>{if(value===undefined)setLocal(event.target.value);setInvalid(false);onChange?.(event);}}>{children}{chosen&&!choicesFrom(children).some(o=>o.value===chosen)&&<option value={chosen}>{chosen}</option>}</select>
  <button type="button" ref={trigger} id={controlId} role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={open?menuId:undefined} aria-activedescendant={open?menuId+'-'+highlight:undefined} aria-required={required||undefined} aria-invalid={invalid||undefined} aria-label={props['aria-label']} aria-labelledby={props['aria-labelledby']} aria-describedby={invalid?controlId+'-error':props['aria-describedby']} title={props.title} disabled={disabled} className={['workspace-select-trigger',className,triggerContent?'workspace-select-icon-only':''].filter(Boolean).join(' ')} onClick={()=>open?close():show()} onKeyDown={keyDown}><span className="workspace-select-label">{triggerContent||selected?.label||'Select an option'}</span><ChevronDown className="workspace-select-arrow" size={16} aria-hidden="true"/></button>
  {invalid&&<span className="workspace-field-error" id={controlId+'-error'}>Choose an option to continue.</span>}
  {open&&position&&createPortal(<div ref={popup} id={menuId} role="listbox" aria-label={props['aria-label']||name||'Options'} className="workspace-select-popup" data-open="true" style={position} onPointerDown={event=>event.preventDefault()} onClick={event=>event.stopPropagation()}>{options.map((option,index)=><div key={option.value+'-'+index}>{option.group&&option.group!==options[index-1]?.group&&<div className="workspace-select-group" aria-hidden="true">{option.group}</div>}<div role="option" id={menuId+'-'+index} data-option-index={index} aria-selected={chosen===option.value} aria-disabled={option.disabled||undefined} className="workspace-select-option" data-highlighted={index===highlight||undefined} onPointerMove={()=>!option.disabled&&setHighlight(index)} onClick={()=>choose(index)}><span>{option.label}</span>{chosen===option.value&&<Check size={15} aria-hidden="true"/>}</div></div>)}</div>,document.body)}
 </span>;
}
