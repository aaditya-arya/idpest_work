'use client';
import {useId} from 'react';

// The name remains a native keyboard button; pointer clicks can use any cell.
export default function RecordRow({onOpen,children,className='',recordId,...props}) {
 const motionName='record-row-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
 return <tr {...props} data-record-id={recordId} data-motion-name={motionName} className={`record-row ${className}`} onClick={event=>{
  if(event.target.closest('button,a,input,select,textarea,label,summary,[role="button"],.actionwrap'))return;
  if(window.getSelection()?.toString())return;
  event.stopPropagation();event.currentTarget.querySelector('button.record,button')?.focus({preventScroll:true});onOpen();
 }}>{children}</tr>;
}
