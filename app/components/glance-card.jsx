'use client';
import RecordRow from './record-row';

const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
const shortDate=value=>value?new Date(value.length===10?`${value}T12:00:00+05:30`:value).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short'}):'Not scheduled';
export const previewColumn=context=>({overdue:'Follow-up',today:'Follow-up',visits:'Visit',expiring:'Expiry',awaiting:'Expiry',pipeline:'Value',approvals:'Discount'}[context]||'Status');

// Callers supply records from the same scoped collection used for the total.
export function workspacePreview(record, context) {
  const enquiry=record.kind==='enquiry';
  const detail=context==='visits'?`Visit ${shortDate(record.visit)}`
    :context==='expiring'?`Expires ${shortDate(record.quote?.expiry)}`
    :['overdue','today'].includes(context)?`Follow-up ${shortDate(record.followUp)}`
    :enquiry?[record.person,record.source].filter(Boolean).join(' · ')
    :[record.contact,record.service].filter(Boolean).join(' · ');
  const trailing=context==='pipeline'?money(record.quote?record.quote.amount*(1-record.quote.discount/100):record.value||0)
    :context==='approvals'?`${record.quote?.discount || 0}% discount`
    :context==='visits'?shortDate(record.visit)
    :['awaiting','expiring'].includes(context)?shortDate(record.quote?.expiry)
    :['overdue','today'].includes(context)?shortDate(record.followUp)
    :record.quote?.status || record.status || record.stage;
  return {id:`${record.kind || 'lead'}-${record.id}`,title:record.customer||record.company||record.person,detail:detail||record.phone,trailing,record};
}

export default function GlanceCard({title,value,hint,Icon,rows=[],onOpen,onOpenRow,className='',selected,children,columnLabel='Status',empty='Nothing waiting in this view.'}) {
  return <section className={`glance-card ${className}`} aria-label={title} data-selected={selected || undefined} onClick={event=>{if(!event.target.closest('button,a,input,select,textarea,summary,tr'))onOpen()}}>
    <button type="button" className="glance-open" onClick={onOpen} aria-pressed={selected}>
      <span className="glance-symbol" aria-hidden="true"><Icon size={30}/></span><span className="glance-title">{title}</span>
      <strong className="glance-value">{value}</strong><span className="glance-hint">{hint}</span>
    </button>
    {children || <div className="glance-preview">{!!rows.length&&<table aria-label={`${title} preview`}><thead><tr><th scope="col">Customer</th><th scope="col">{columnLabel}</th></tr></thead><tbody>{rows.slice(0,5).map(row=>{const description=[row.title,row.detail,row.trailing].filter(Boolean).join(' · ');return <RecordRow recordId={row.record.id} key={row.id} onOpen={()=>onOpenRow(row.record)}><td><button type="button" title={description} aria-label={description} onClick={()=>onOpenRow(row.record)}>{row.title}</button></td><td><span className="glance-stage" data-stage={row.trailing}>{row.trailing||'—'}</span></td></RecordRow>})}</tbody></table>}{!rows.length&&<p className="glance-empty">{empty}</p>}</div>}
    {!!rows.length&&<button type="button" className="glance-all" onClick={onOpen}><span>{rows.length>5?`Showing 5 of ${rows.length}`:`${rows.length} ${rows.length===1?'record':'records'}`}</span><strong>View all</strong></button>}
  </section>;
}
