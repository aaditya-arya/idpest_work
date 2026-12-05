'use client';

// The name remains a native keyboard button; pointer clicks can use any cell.
export default function RecordRow({onOpen,children,className='',...props}) {
 return <tr {...props} className={`record-row ${className}`} onClick={event=>{
  if(event.target.closest('button,a,input,select,textarea,label,summary,[role="button"],.actionwrap'))return;
  if(window.getSelection()?.toString())return;
  event.stopPropagation();event.currentTarget.querySelector('button.record,button')?.focus({preventScroll:true});onOpen();
 }}>{children}</tr>;
}
