'use client';
import {forwardRef,useContext} from 'react';
import {RecordPanelContext} from './record-panel-context';
import {ClipboardList,Check,Clock3,ArrowUpRight} from 'lucide-react';
import FieldLabel from './field-label';

export function RecordHero({reference,status,subtitle,amount,caption,Icon=ClipboardList}) {
 const panel=useContext(RecordPanelContext),normalize=value=>String(value||'').trim().toLowerCase();
 const repeated=!!subtitle&&[panel.title,panel.subtitle].some(value=>normalize(value)===normalize(subtitle));
 return <div className="record-hero"><span className="record-hero-icon"><Icon size={25} strokeWidth={1.6}/></span><div className="record-hero-copy"><span className="record-reference" title={reference}>{reference||'Customer record'}</span>{subtitle&&!repeated&&<p>{subtitle}</p>}<span className={'badge '+String(status||'').toLowerCase().replaceAll(' ','-')}>{status||'Open'}</span></div>{amount&&<div className="record-hero-value"><strong>{amount}</strong><span>{caption}</span></div>}</div>;
}
export function RecordSection({title,description,children,action}) {
 return <section className="record-section"><div className="record-section-heading"><div><h3>{title}</h3>{description&&<p>{description}</p>}</div>{action}</div>{children}</section>;
}
export function RecordFields({fields}) {
 return <dl className="record-fields" style={{'--record-field-columns':Math.max(1,Math.min(fields.length,4)),'--record-wide-span':Math.max(1,Math.min(fields.length,2))}}>{fields.map(([label,value])=><div key={label} data-field={label} className={String(value??'').length>85?'field-wide':undefined}><dt><FieldLabel label={label}/></dt><dd>{value===null||value===undefined||value===''?<span className="muted">Not captured</span>:value}</dd></div>)}</dl>;
}
export function RecordProgress({steps,current}) {
 return <ol className="record-progress" aria-label="Current progress">{steps.map((label,index)=><li key={label} className={index<current?'done':index===current?'current':''} aria-current={index===current?'step':undefined}><span>{index<current?<Check size={13}/>:index===current?<Clock3 size={13}/>:<i/>}</span><strong>{label}</strong></li>)}</ol>;
}
export function RecordNextStep({children}) {
 return <div className="record-next-step"><ArrowUpRight size={19}/><div><strong>Next step</strong><p>{children}</p></div></div>;
}

// The summary and details share one viewport; actions remain outside it.
export const RecordScrollArea=forwardRef(function RecordScrollArea({children,...props},ref){
 return <div ref={ref} className="record-overview-scroll" {...props}>{children}</div>;
});
