'use client';
import {useState} from 'react';
import {Plus,Pencil,Trash2} from 'lucide-react';

function Condition({term,index,onChange,onRemove}){
 const [editing,setEditing]=useState(!term.text);
 return <div className={'quote-term-row'+(!term.selected?' is-excluded':'')}><label className="pest-check"><input type="checkbox" checked={term.selected} aria-label={`Include condition ${index+1}`} onChange={event=>onChange({...term,selected:event.target.checked})}/><span>{index+1}.</span></label><div><p>{term.text||'Write your condition below.'}</p><details className="quote-condition-edit" open={editing} onToggle={event=>setEditing(event.currentTarget.open)}><summary><Pencil size={13}/>Edit wording</summary><textarea aria-label={`Condition ${index+1}`} rows={3} maxLength={4000} value={term.text} required={term.selected} onChange={event=>onChange({...term,text:event.target.value,managedBy:''})}/></details></div><button type="button" aria-label={`Remove condition ${index+1}`} onClick={onRemove}><Trash2 size={15}/></button></div>;
}
export default function QuotationConditions({terms,onChange,max=60}){
 return <section className="quote-conditions-editor"><header><h4>Included conditions <span>{terms.filter(term=>term.selected).length}</span></h4><button type="button" disabled={terms.length>=max} onClick={()=>onChange([...terms,{id:crypto.randomUUID(),text:'',selected:true}])}><Plus size={15}/>Add condition</button></header>{terms.map((term,index)=><Condition key={term.id} term={term} index={index} onChange={value=>onChange(terms.map((item,i)=>i===index?value:item))} onRemove={()=>onChange(terms.filter(item=>item.id!==term.id))}/>)}</section>;
}
