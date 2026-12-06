'use client';
import {useId} from 'react';

// The name remains a native keyboard button; pointer clicks can use any cell.
export default function RecordRow({onOpen,children,className='',recordId,...props}) {
 const motionName='record-row-'+useId().replace(/[^a-zA-Z0-9_-]/g,'');
 return <tr {...props} data-record-id={recordId} data-motion-name={motionName} className={`record-row ${className}`} onClick={event=>{
  if(event.target.closest('button,a,input,select,textarea,label,summary,[role="button"],.actionwrap'))return;
  const selection=window.getSelection();
  if(selection?.toString()&&(event.currentTarget.contains(selection.anchorNode)||event.currentTarget.contains(selection.focusNode)))return;
  event.stopPropagation();onOpen();
 }}>{children}</tr>;
}
