'use client';

import {CustomerTypeBadge} from './customer-type-controls';
import {day} from '../workspace-model.mjs';

const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
const kind=record=>record.kind || (record.person && !record.stage?'enquiry':'lead');
const dateText=value=>value?new Date(value.length===10?`${value}T12:00:00+05:30`:value).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',...(value.length>10?{hour:'2-digit',minute:'2-digit'}:{})}):'—';

// No searching or filtering happens here: every caller passes its permitted rows.
export default function WorkspaceRecordTable({records=[],users=[],role='',context='',onOpen,label='Customer records',empty='No records in this view.',renderAction}) {
  const sales=role.startsWith('Sales'),manager=role==='Admin'||role.endsWith('Manager');
  const expiry=['quotations','pipeline','expiring','awaiting','approvals'].includes(context);
  const visits=context==='visits'||sales&&context==='leads';
  const handoff=['handed','sales'].includes(context);
  const value=sales||['pipeline','leads','quotations'].includes(context);
  const dateLabel=expiry?'Quote expiry':visits?'Visit':handoff?'Handed off':'Follow-up';
  return <div className="tablewrap workspace-record-table"><table aria-label={label}>
    <thead><tr><th scope="col">#</th><th scope="col">Customer</th><th scope="col">Phone number</th><th scope="col">Customer type</th><th scope="col">Record</th><th scope="col">Status</th>{context==='approvals'&&<th scope="col">Discount</th>}{context==='enquiries'&&<th scope="col">Source</th>}<th scope="col">{dateLabel}</th>{value&&<th scope="col">{sales||expiry?'Quotation / value':'Estimated value'}</th>}{manager&&<th scope="col">Owner</th>}{renderAction&&<th scope="col">Action</th>}</tr></thead>
    <tbody>{records.map((record,index)=>{
      const enquiry=kind(record)==='enquiry',quoteStatus=sales||expiry||handoff;
      const status=record.deleted?'Archived':enquiry?record.status:quoteStatus?record.quote?.status||record.stage:record.stage;
      const date=expiry?record.quote?.expiry:visits?record.visit:handoff?record.handedAt:record.followUp;
      const late=!record.deleted&&!expiry&&!visits&&!handoff&&date&&date<day()&&(enquiry?['New','Follow-up'].includes(record.status):['New','Contacted','Qualified'].includes(record.stage));
      const owner=users.find(person=>person.id===(!enquiry&&record.stage==='Handed off'?record.salesOwner:record.owner))?.name||'Unassigned';
      return <tr key={`${kind(record)}-${record.id}`}><td className="row-number">{index+1}</td><td><button type="button" className="record" onClick={()=>onOpen(enquiry?'enquiryReview':'detail',record)}>{record.customer||record.company||record.person}</button></td><td>{record.phone||'—'}</td><td><CustomerTypeBadge record={record}/></td><td>{enquiry?'Enquiry':'Lead'}</td><td><span className={`badge ${(status||'').toLowerCase().replaceAll(' ','-')}`}>{status||'Not set'}</span></td>{context==='approvals'&&<td>{record.quote?.discount||0}%</td>}{context==='enquiries'&&<td>{record.source||'—'}</td>}<td className={late?'red':undefined}>{dateText(date)}</td>{value&&<td>{record.quote?money(record.quote.amount*(1-record.quote.discount/100)):record.value?money(record.value):'—'}</td>}{manager&&<td>{owner}</td>}{renderAction&&<td>{renderAction(record)}</td>}</tr>;
    })}</tbody>
  </table>{!records.length&&<p className="emptytext">{empty}</p>}</div>;
}
