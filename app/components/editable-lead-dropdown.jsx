'use client';
import WorkspaceSelect from './workspace-select';
import {useId,useState} from 'react';
import FieldLabel from './field-label';

export default function EditableLeadDropdown({label,name,options,value='',required=false,onChange}) {
 const id=useId(),[choice,setChoice]=useState(value),[custom,setCustom]=useState(false);
 const choices=[...new Set([...options,...(value?[value]:[])])];
 return <div className="editable-lead-field"><label htmlFor={id}><FieldLabel label={label}/></label><WorkspaceSelect id={id} name={custom?undefined:name} value={custom?'__custom__':choice} required={!custom&&required} onChange={event=>{setCustom(event.target.value==='__custom__');if(event.target.value!=='__custom__')setChoice(event.target.value);onChange?.(event.target.value==='__custom__'?'':event.target.value)}}><option value="">Select {label.toLowerCase()}</option>{choices.map(option=><option key={option}>{option}</option>)}<option value="__custom__">Add another option...</option></WorkspaceSelect>{custom&&<input name={name} aria-label={`Custom ${label.toLowerCase()}`} placeholder={`Enter ${label.toLowerCase()}`} onChange={event=>onChange?.(event.target.value)} required={required} maxLength={120}/>}</div>;
}
