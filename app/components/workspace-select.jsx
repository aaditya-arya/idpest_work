'use client';
import {Children,isValidElement,useRef,useState} from 'react';
import {Select} from '@base-ui/react/select';
import {Check,ChevronDown} from 'lucide-react';

// A shared form control keeps native form values while styling the open menu.
export default function WorkspaceSelect({children,value,defaultValue='',onChange,name,id,required=false,disabled=false,className='',triggerContent,popupSide='bottom',popupClassName='',...props}) {
 const trigger=useRef(null),[local,setLocal]=useState(defaultValue),[container,setContainer]=useState(null);
 const selected=String(value??local??'');
 const read=nodes=>Children.toArray(nodes).filter(isValidElement).map(node=>node.type==='optgroup'?{label:node.props.label,group:read(node.props.children)}:{value:String(node.props.value??node.props.children??''),label:node.props.children,disabled:!!node.props.disabled});
 const groups=read(children),items=groups.flatMap(item=>item.group||[item]);
 if(selected&&!items.some(item=>item.value===selected)){const item={value:selected,label:selected};groups.push(item);items.push(item);}
 const placeholder=items.find(item=>item.value==='')?.label||'Select an option';
 const option=item=><Select.Item key={item.value} value={item.value||null} disabled={item.disabled||(!item.value&&required)} className="workspace-select-option"><Select.ItemText>{item.label}</Select.ItemText><Select.ItemIndicator><Check size={16}/></Select.ItemIndicator></Select.Item>;
 return <Select.Root name={name} required={required} disabled={disabled} value={selected||null} items={items.map(item=>({value:item.value||null,label:item.label}))} modal={false} onOpenChange={open=>{if(open)setContainer(trigger.current?.closest('.dialog')||document.body);}} onValueChange={next=>{const result=next??'';if(value===undefined)setLocal(result);onChange?.({target:{value:result},currentTarget:{value:result}});}}>
  <Select.Trigger {...props} type="button" id={id} ref={trigger} className={`workspace-select-trigger ${className}`}>{triggerContent??<Select.Value placeholder={placeholder}/>}<Select.Icon><ChevronDown size={17}/></Select.Icon></Select.Trigger>
  <Select.Portal container={container}><Select.Positioner className="workspace-select-positioner" side={popupSide} sideOffset={7} align="start" alignItemWithTrigger={false} collisionPadding={12} positionMethod="fixed" onClick={event=>event.stopPropagation()}><Select.Popup className={`workspace-select-popup ${popupClassName}`}><Select.List>{groups.map((item,index)=>item.group?<Select.Group key={index}><Select.GroupLabel className="workspace-select-group">{item.label}</Select.GroupLabel>{item.group.map(option)}</Select.Group>:option(item))}</Select.List></Select.Popup></Select.Positioner></Select.Portal>
 </Select.Root>;
}
