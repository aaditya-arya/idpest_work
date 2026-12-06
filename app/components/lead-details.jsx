'use client';
import {transitionWorkspace} from '../workspace-motion.mjs';
import {leadOwnership} from '../lead-ownership.mjs';
import {serviceLabel,isContainerService} from '../service-catalog.mjs';
import {useId,useRef,useState,useLayoutEffect} from 'react';
import {LockKeyhole,FileText,History,ClipboardList,PackageCheck} from 'lucide-react';
import {RecordHero,RecordSection,RecordFields,RecordProgress,RecordNextStep,RecordScrollArea} from './record-detail';
import {CustomerTypeBadge} from './customer-type-controls';
import {activityText,isBusinessActivity,can,missing,net} from '../workspace-model.mjs';
import {FumigationQuotationPreview} from './fumigation-quotation';

const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
const stamp=value=>new Date(value).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});

export default function LeadDetails({lead,state,user,actions,Action,onOpen,onRun,onClose,initialTab='details'}) {
 const [tab,setTab]=useState(initialTab),id=useId(),scroll=useRef(null),pendingTabScroll=useRef(false);
 const owner=value=>state.users.find(person=>person.id===value)?.name||'Unassigned';
 const events=state.audit.filter(event=>isBusinessActivity(event)&&[lead.id,lead.enquiryId].filter(Boolean).includes(event.recordId));
 const ownership=leadOwnership(state,lead);
 const tabs=[['details','Details',ClipboardList],['quotation','Quotation',FileText],['activity','Activity',History]];
 const quote=lead.quote,order=state.orders.find(record=>record.id===lead.orderId);
 const primary=actions.primary.filter(action=>tab!=='activity'&&(tab==='quotation'?action.id==='quote':true));
 const quoteAction=tab==='quotation'&&quote?.status==='Draft'&&can(state,user,'quote')?{cap:'quote',action:'send',label:'Mark quote as sent'}:tab==='quotation'&&quote?.status==='Pending approval'&&can(state,user,'approve')?{cap:'approve',action:'approve',label:'Approve discount'}:tab==='quotation'&&quote?.status==='Awaiting customer'&&can(state,user,'quote')?{cap:'quote',action:'accept',label:'Customer accepted quote'}:null;
 useLayoutEffect(()=>{if(pendingTabScroll.current){scroll.current?.scrollTo({top:scroll.current?.querySelector('.record-detail-body')?.offsetHeight||0,behavior:'instant'});pendingTabScroll.current=false;}},[tab]);
 const selectTab=(_,value)=>{if(value===tab)return;transitionWorkspace(()=>{pendingTabScroll.current=true;setTab(value);},{kind:'tab',direction:tabs.findIndex(([key])=>key===value)<tabs.findIndex(([key])=>key===tab)?'back':'forward'});};
 const moveTab=event=>{const index=tabs.findIndex(([value])=>value===tab);const next=event.key==='ArrowRight'?(index+1)%tabs.length:event.key==='ArrowLeft'?(index+tabs.length-1)%tabs.length:event.key==='Home'?0:event.key==='End'?tabs.length-1:null;if(next===null)return;event.preventDefault();selectTab(event,tabs[next][0]);document.getElementById(`${id}-${tabs[next][0]}`)?.focus()};
 return <div className="record-detail-view"><RecordScrollArea ref={scroll}><div className="record-detail-body">
  <RecordHero reference={lead.id} status={lead.deleted?'Archived':lead.stage} subtitle={serviceLabel(lead)||'Service requirements pending'} amount={quote?money(net(lead)):lead.value?money(lead.value):undefined} caption={quote?'Quotation after discount':'Estimated value'}/>
  {lead.stage!=='Lost'&&<RecordProgress steps={['CRM','Sales','Operations']} current={order?2:lead.stage==='Handed off'?1:0}/>}
  {lead.stage==='Handed off'&&<div className="record-ownership"><LockKeyhole size={16}/><span>{user.role.startsWith('Sales')?`Sales owner: ${owner(lead.salesOwner)}`:`Read-only for CRM / Sales owner: ${owner(lead.salesOwner)}`}<small>Handed off {stamp(lead.handedAt)}</small></span></div>}
 </div>
 <div className="record-tabs" role="tablist" aria-label="Lead information">{tabs.map(([value,label,Icon])=><button key={value} type="button" role="tab" id={`${id}-${value}`} aria-controls={`${id}-panel`} aria-selected={tab===value} tabIndex={tab===value?0:-1} onKeyDown={moveTab} onClick={event=>selectTab(event,value)}><Icon size={16}/>{label}{value==='activity'&&<span>{events.length}</span>}</button>)}</div>
 <div id={`${id}-panel`} role="tabpanel" tabIndex={0} aria-labelledby={`${id}-${tab}`} className="record-tab-panel" data-view={tab}>
 {tab==='details'&&<>
  <RecordSection title="Ownership" description="Assigned team and latest update" action={user.role==='Admin'&&lead.stage!=='Lost'&&<Action cap="assign" l={lead} label="Change owner" onClick={()=>onOpen('assign',lead.id)}/>}><RecordFields fields={[["Lead owner",ownership.current?.name||'Unassigned'],["Responsible team",ownership.department],["CRM owner",ownership.crm?.name||'Unassigned'],[lead.stage==='Handed off'?"Assigned Sales":"Planned Sales assignment",ownership.sales?.name||'Unassigned'],...(ownership.lastUpdate?[["Last updated by",ownership.lastUpdate.actor],["Last updated",stamp(ownership.lastUpdate.at)]]:[])]}/>{ownership.history.length>0&&<details className="record-options"><summary>Assignment history ({ownership.history.length})</summary><ol className="record-timeline">{ownership.history.map(event=><li key={event.id}><span className="timeline-mark"><History size={14}/></span><div><strong>{activityText(event.action)}</strong>{event.assignment&&<p>{event.assignment.fromName} → {event.assignment.toName}</p>}<p>{event.detail}</p><small>{event.actor} / {stamp(event.at)}</small></div></li>)}</ol></details>}</RecordSection>
  <RecordSection title="Customer" description="Contact information and the service location"><RecordFields fields={[["Contact",lead.contact||lead.customer],["Phone",lead.phone],["Email",lead.email],["Customer type",<CustomerTypeBadge record={lead}/>],["Address",lead.address],...[['Salutation',lead.salutation],['Gender',lead.gender],['Locality',lead.locality],['City',lead.city],['State',lead.region],['Pincode',lead.pincode]].filter(([,value])=>value)]}/></RecordSection>
  <RecordSection title="Lead details" action={<Action cap={user.role.startsWith('Sales')?'salesEdit':'edit'} l={lead} label="Edit source" onClick={()=>onOpen('source',lead.id)}/>}><RecordFields fields={[["Lead source",lead.source],["Lead type",lead.leadType],["Follow-up",lead.followUp]]}/>{lead.remarks&&<div className="record-note"><strong>Remarks</strong><p>{lead.remarks}</p></div>}</RecordSection>
  <RecordSection title="Site & visit"><RecordFields fields={[["Service",serviceLabel(lead)],["Site type",lead.siteType],[(isContainerService(lead)||lead.siteType==='Container')?"Containers":"Area (sq ft)",(isContainerService(lead)||lead.siteType==='Container')?lead.quantity:lead.area],["Site visit",lead.visit?stamp(lead.visit):null]]}/>{lead.notes&&<div className="record-note"><strong>Requirement</strong><p>{lead.notes}</p></div>}{lead.visitNotes&&<div className="record-note"><strong>Visit notes</strong><p>{lead.visitNotes}</p></div>}</RecordSection>
  {lead.stage!=='Handed off'&&missing(lead).length>0&&<RecordNextStep>Before sending to Sales, complete: {missing(lead).join(', ')}.</RecordNextStep>}
  {lead.stage==='Lost'&&<RecordNextStep>{lead.lostReason||'This lead is closed as lost.'}</RecordNextStep>}
  {order&&<div className="record-order"><PackageCheck size={21}/><div><strong>{order.number}</strong><p>Confirmed service order sent to Operations</p><span className="badge">{order.status}</span></div></div>}
  {actions.secondary.length>0&&<details className="record-options record-secondary"><summary>Other options</summary><div className="record-action-list">{actions.secondary.map(item=><Action key={item.id} cap={item.cap} action={item.action} l={lead} label={item.label} description={item.description} onClick={()=>onOpen(item.id,lead.id)}/>)}</div></details>}
 </>}
 {tab==='quotation'&&(quote?<>
  {quote.fumigation?<FumigationQuotationPreview lead={lead} quote={quote} owner={owner(lead.salesOwner)}/>:<RecordSection title="Quotation" description="Current commercial details"><div className="record-quote-total"><strong>{money(net(lead))}</strong><span className={'badge '+quote.status.toLowerCase().replaceAll(' ','-')}>{quote.status}</span></div><RecordFields fields={[["Before discount",money(quote.amount)],["Discount",`${quote.discount}%`],["Valid until",quote.expiry],["Sales owner",owner(lead.salesOwner)]]}/><div className="record-note"><strong>Scope of work</strong><p>{quote.scope}</p></div></RecordSection>}
  <RecordNextStep>{quote.status==='Pending approval'?'A Sales Manager must approve the discount before this quotation can be sent.':quote.status==='Draft'?'Share the approved quotation with the customer, then mark it as sent.':quote.status==='Awaiting customer'?'Waiting for the customer decision. Confirm acceptance to create the service order.':'Customer accepted. The service order is with Operations.'}</RecordNextStep>
 </>:<div className="record-empty"><FileText size={30}/><h3>No quotation yet</h3><p>{lead.stage==='Handed off'?'Sales can prepare a quotation using the confirmed site requirements.':'Send this lead to Sales when the required contact details are complete.'}</p></div>)}
 {tab==='activity'&&<RecordSection title="Activity" description="Most recent changes first"><ol className="record-timeline">{events.map(event=><li key={event.id}><span className="timeline-mark"><History size={14}/></span><div><strong>{activityText(event.action)}</strong><p>{event.actor} / {event.role}</p><time dateTime={event.at}>{stamp(event.at)}</time>{event.detail&&<details><summary>View details</summary><p>{activityText(event.detail)}</p></details>}</div></li>)}</ol>{!events.length&&<p className="muted">No activity recorded for this lead.</p>}</RecordSection>}
 </div>
 </RecordScrollArea>
 <div className="formfooter drawer-actionbar"><button type="button" onClick={onClose}>Close</button>{primary.map(item=><Action key={item.id} cap={item.cap} l={lead} label={item.label} primary={item.id==='quote'||item.id==='handoff'} onClick={()=>onOpen(item.id,lead.id)}/>)}{quoteAction&&<Action cap={quoteAction.cap} action={quoteAction.action==='accept'?'accept':''} l={lead} label={quoteAction.label} primary onClick={()=>onRun(quoteAction.action,{id:lead.id})}/>}</div>
 </div>;
}
