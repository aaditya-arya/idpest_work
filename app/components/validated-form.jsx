'use client';
import {useRef,useState} from 'react';

const fieldName=control=>control.getAttribute('aria-label')||control.labels?.[0]?.querySelector('.field-label')?.textContent?.replace(/\s*\*\s*$/,'').trim()||control.labels?.[0]?.childNodes?.[0]?.textContent?.trim()||control.name?.replace(/([A-Z])/g,' $1')||'This field';
function errorFor(control){
 const name=fieldName(control),validity=control.validity;
 if(validity.valueMissing)return `${name}: ${control.tagName==='SELECT'?'choose an option':'enter a value'}.`;
 if(validity.typeMismatch)return `${name}: enter a valid ${control.type==='email'?'email address':'value'}.`;
 if(validity.rangeUnderflow)return `${name}: enter ${control.min} or more.`;
 if(validity.rangeOverflow)return `${name}: enter ${control.max} or less.`;
 if(validity.stepMismatch)return `${name}: ${control.step==='1'?'enter a whole number':'use increments of '+control.step}.`;
 if(validity.patternMismatch)return `${name}: ${control.title||'check the required format'}.`;
 return `${name}: ${control.validationMessage||'check this value.'}`;
}

// Keep native constraints and show errors only after a failed validation.
// No sizing observers or layout measurements are needed.
export default function ValidatedForm({children,onSubmit,...props}){
 const ref=useRef(null),[errors,setErrors]=useState([]),[attempted,setAttempted]=useState(false);
 const controls=()=>Array.from(ref.current?.elements||[]).filter(control=>control.willValidate);
 const invalid=()=>controls().filter(control=>!control.validity.valid);
 const refresh=()=>{if(attempted)setErrors(invalid().map(errorFor));};
 return <form {...props} ref={ref} onInvalidCapture={event=>{setAttempted(true);setErrors(invalid().map(errorFor));event.target.setAttribute('aria-invalid','true');}} onInputCapture={event=>{if(event.target.validity?.valid)event.target.removeAttribute('aria-invalid');refresh();}} onChangeCapture={refresh} onSubmit={event=>{if(invalid().length){event.preventDefault();setAttempted(true);setErrors(invalid().map(errorFor));return;}setErrors([]);onSubmit?.(event);}}>
  {errors.length>0&&<div className="form-validation-errors" role="alert"><strong>Please check the following:</strong><ul>{errors.map((error,index)=><li key={index}>{error}</li>)}</ul></div>}
  {children}
 </form>;
}
