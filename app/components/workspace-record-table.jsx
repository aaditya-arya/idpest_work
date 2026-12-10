'use client';
import {useState} from 'react';
import {CustomerTypeBadge,CustomerTypeFilter} from './customer-type-controls';
import {day,net} from '../workspace-model.mjs';
import {filterCustomerType} from '../customer-type.mjs';
import {recordKind,recordOwner,recordStatus,recordDate,filterRecords,expiryContext,visitContext} from '../record-filters.mjs';
import TableFilters from './table-filters';
import RecordRow from './record-row';
const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
const dateText=value=>value?new Date(value.length===10?`${value}T12:00:00+05:30`:value).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',year:'numeric',...(value.length>10?{hour:'2-digit',minute:'2-digit'}:{})}):'—';

// Filter only the records the caller has already scoped to this role.
export default function WorkspaceRecordTable({records=[],users=[],role='',context='',onOpen,label='Customer records',empty='No records in this view.',renderAction,limit,selectedId,status:controlledStatus,onStatusChange}) {
 const [query,setQuery]=useState(''),[localStatus,setLocalStatus]=useState('All'),[type,setType]=useState('All'),[owner,setOwner]=useState('All'),[source,setSource]=useState('All'),[date,setDate]=useState('All'),[leadType,setLeadType]=useState('All');
 const status=controlledStatus??localStatus,setStatus=onStatusChange??setLocalStatus;
 const options={role,context},today=day(),sales=role.startsWith('Sales'),manager=role==='Admin'||role.endsWith('Manager');
 const showSalesAssignment=role==='Admin'&&context!=='enquiries';
 const expiry=expiryContext(context),visits=visitContext(role,context),handoff=['handed','sales'].includes(context);
 const showValue=sales||['pipeline','leads','quotations'].includes(context),dateLabel=expiry?'Quote expiry':visits?'Visit':handoff?'Handed off':'Follow-up';
 const filters={query,status,type,owner,source,date,today,leadType};
 const matching=filterRecords(records,{...filters,type:'All'},options),filtered=filterCustomerType(matching,type);
 const preview=limit?filtered.slice(0,limit):filtered;
 const statuses=['All',...(sales?['Needs quotation','Draft','Pending approval','Awaiting customer','Negotiation','Rejected','Expired','Accepted']:[...new Set(records.filter(record=>!record.deleted).map(record=>recordStatus(record,options)))]),...(!sales&&context==='leads'?['Overdue']:[]),...(records.some(record=>record.deleted)?['Archived']:[])];
 if(!statuses.includes(status))statuses.push(status);
 const ownerIds=[...new Set(records.map(recordOwner).filter(Boolean))];
 const selects=[{label:'Status',value:status,values:statuses,onChange:setStatus},...(manager?[{label:'Owner',value:owner,values:[{value:'All',label:'All owners'},...ownerIds.map(id=>({value:id,label:users.find(user=>user.id===id)?.name||'Unassigned'}))],onChange:setOwner}]:[]),{label:'Source',value:source,values:['All',...new Set(records.map(record=>record.source).filter(Boolean))],onChange:setSource},{label:'Type',value:leadType,values:['All',...new Set(records.map(record=>record.leadType||(recordKind(record)==='enquiry'?'ENQUIRY':'')).filter(Boolean))],onChange:setLeadType},{label:dateLabel,value:date,values:['All','Today','Overdue','Next 7 days','Not scheduled'],onChange:setDate}];
 const reset=()=>{setQuery('');setStatus('All');setType('All');setOwner('All');setSource('All');setDate('All');setLeadType('All')};
 return <div className="record-table-section"><TableFilters query={query} onQuery={setQuery} searchLabel={context==='enquiries'?'Search enquiries':'Search records'} selects={selects} active={!!query||[status,type,owner,source,date,leadType].some(value=>value!=='All')} onReset={reset} count={filtered.length} total={records.length}><CustomerTypeFilter records={matching} value={type} onChange={setType}/></TableFilters><div className="tablewrap workspace-record-table"><table aria-label={label}>
  <thead><tr><th scope="col">Customer</th><th scope="col">Phone number</th><th scope="col">Customer type</th><th scope="col">Type</th><th scope="col">Status</th>{context==='approvals'&&<th scope="col">Discount</th>}<th scope="col">Source</th><th scope="col">{dateLabel}</th>{showValue&&<th scope="col">{sales||expiry?'Quotation / value':'Estimated value'}</th>}{manager&&<th scope="col">{context==='enquiries'?'Owner':'Lead owner'}</th>}{showSalesAssignment&&<th scope="col">Sales assignment</th>}{renderAction&&<th scope="col">Action</th>}</tr></thead>
  <tbody>{preview.map(record=>{
   const enquiry=recordKind(record)==='enquiry',status=recordStatus(record,options),date=recordDate(record,options);
   const late=!record.deleted&&!expiry&&!visits&&!handoff&&date&&date<today&&(enquiry?['New','Follow-up'].includes(record.status):['New','Contacted','Qualified'].includes(record.stage));
   const owner=users.find(person=>person.id===recordOwner(record))?.name||'Unassigned';
   const open=()=>onOpen(enquiry?'enquiryReview':'detail',record);
   return <RecordRow recordId={record.id} key={`${recordKind(record)}-${record.id}`} data-selected={record.id===selectedId||undefined} onOpen={open}><td><button type="button" className="record" onClick={open}>{record.customer||record.company||record.person}{record.example&&<small className="example-badge">Sample</small>}</button></td><td>{record.phone||'—'}</td><td><CustomerTypeBadge record={record}/></td><td>{record.leadType||(enquiry?'ENQUIRY':'Not set')}</td><td><span className={`badge ${status.toLowerCase().replaceAll(' ','-')}`}>{status}</span></td>{context==='approvals'&&<td>{record.quote?.discount||0}%</td>}<td>{record.source||'—'}</td><td className={late?'red':undefined}>{dateText(date)}</td>{showValue&&<td>{record.quote?money(net(record)):record.value?money(record.value):'—'}</td>}{manager&&<td>{owner}</td>}{showSalesAssignment&&<td>{enquiry?'—':users.find(person=>person.id===record.salesOwner)?.name||'Unassigned'}{!enquiry&&record.salesOwner&&record.stage!=='Handed off'&&<small className="muted">Planned</small>}</td>}{renderAction&&<td>{renderAction(record)}</td>}</RecordRow>;
  })}</tbody>
 </table>{!filtered.length&&<p className="emptytext">{empty}</p>}{!!limit&&filtered.length>limit&&<p className="table-preview-caption">Showing {limit} of {filtered.length} matching records</p>}</div></div>;
}
