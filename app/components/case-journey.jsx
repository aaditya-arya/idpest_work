'use client';
import {useEffect,useRef} from 'react';
import {ArrowUp, Phone, ClipboardCheck, FileText, PackageCheck, MapPin, Building2, UserRound, Check} from 'lucide-react';
import {MORBI_CASE,can,visible,visibleEnquiry,enquiryReason,missing,reason,net} from '../workspace-model.mjs';

const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
function Stage({name,department,status,label,icon:Icon,children}){
 return <details className={`journey-stage ${status}`} open={status==='current'}><summary><span className="journey-icon">{status==='done'?<Check size={21}/>:<Icon size={21}/>}</span><span className="journey-stage-title"><small>{department}</small><strong>{name}</strong></span><span className={'badge '+status}>{label}</span></summary><div className="journey-stage-body">{children}</div></details>;
}
export default function CaseJourney({state,user,onOpen,onRun,onSwitch}){
 const flow=useRef(null),previousStep=useRef(null);
 const enquiry=state.enquiries.find(e=>e.caseId===MORBI_CASE);
 const lead=state.leads.find(l=>l.enquiryId===enquiry?.id&&!l.deleted);
 const canReadLead=lead&&visible(state,user,lead);
 const canReadEnquiry=enquiry&&(visibleEnquiry(state,user,enquiry)||canReadLead);
 const order=state.orders.find(o=>o.id===lead?.orderId&&o.status!=='Withdrawn');
 const handed=lead?.stage==='Handed off';
 const accepted=lead?.quote?.status==='Accepted';
 const stepKey=[enquiry?.status,lead?.stage,lead?.quote?.status,order?.id].join('|');
 useEffect(()=>{
  if(previousStep.current!==null&&previousStep.current!==stepKey){
   const currentStage=flow.current?.querySelector('.journey-stage.current');
   currentStage?.scrollIntoView({block:'center',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }
  previousStep.current=stepKey;
 },[stepKey]);
 const names=id=>state.users.find(u=>u.id===id)?.name||'Unassigned';
 const salesUser=state.users.find(u=>u.id===lead?.salesOwner)||state.users.find(u=>u.id==='se');
 const crmUser=state.users.find(u=>u.id===enquiry?.owner)||state.users.find(u=>u.id==='ce');
 const salesAccess=handed&&canReadLead&&can(state,user,'quote');
 const crmAccess=canReadLead&&can(state,user,'handoff');
 const changeRole=(person,label)=>!person?<span className="stage-hint">No {label} is assigned. Review Team &amp; access.</span>:person.id===user.id?<span className="stage-hint">Your current permissions do not allow this step. Review Team &amp; access.</span>:<button onClick={()=>onSwitch(person.id)}>Continue as {label}</button>;
 const context=<p className="stage-hint">The next owner receives the same customer and requirement details. Nothing is re-entered.</p>;
 return <div className="journey-layout"><section ref={flow} className="journey-flow" aria-label="Customer workflow, starting at the bottom">
  <div className="journey-direction"><ArrowUp size={18}/><span>Read from the bottom: enquiry intake to service order</span></div>
  <Stage name="Confirmed service order" department="Operations" icon={PackageCheck} status={order?'current':'waiting'} label={order?'Order received':'Awaiting Sales'}>
   {order&&canReadLead?<><div className="service-order-title"><strong>{order.number}</strong><span className="badge handed-off">{order.status}</span></div><h3>{order.customer}</h3><div className="journey-facts"><span><small>Requirement</small><strong>{order.quantity||'—'} {order.unit}</strong></span><span><small>Location</small><strong>{order.address}</strong></span><span><small>Accepted value</small><strong>{money(order.value)}</strong></span></div><p>Customer approval created this order and passed its details to Operations. Planning and technician execution come after this handoff.</p><button onClick={()=>onOpen('detail',lead.id)}>View source quotation</button></>:<p>When the customer approves, a confirmed service order is created here with the accepted scope, customer, quantity and location.</p>}
  </Stage>
  <div className="journey-connector" aria-hidden="true"><ArrowUp size={18}/><span>Customer accepts quotation</span></div>
  <Stage name="Visit & quotation" department="Sales" icon={FileText} status={accepted?'done':handed?'current':'waiting'} label={lead?.quote?.status||'Awaiting CRM'}>
   {!handed?<p>Sales receives the opportunity only after CRM completes its check and assigns a salesperson.</p>:!canReadLead?<p>This opportunity is assigned to {names(lead.salesOwner)}. {changeRole(salesUser,'Sales Executive')}</p>:<><p><strong>{lead.customer}</strong> · {lead.quantity||20} containers · Morbi</p><p>Assigned to {names(lead.salesOwner)}. Schedule the visit, confirm the scope and prepare a quotation.</p>{lead.quote&&<div className="journey-quote"><strong>{money(net(lead))}</strong><span>{lead.quote.discount}% discount · valid until {lead.quote.expiry}</span></div>}
    <div className="journey-actions">{!salesAccess?changeRole(salesUser,'Sales Executive'):!lead.quote?<button className="primary" onClick={()=>onOpen('quote',lead.id)}>Prepare quotation</button>:lead.quote.status==='Pending approval'?can(state,user,'approve')?<button className="primary" onClick={()=>onRun('approve',{id:lead.id})}>Approve discount</button>:<><p>A discount above 10% needs Sales Manager approval.</p>{changeRole(state.users.find(u=>u.role==='Sales Manager'&&u.team===lead.team),'Sales Manager')}</>:lead.quote.status==='Draft'?<button className="primary" onClick={()=>onRun('send',{id:lead.id})}>Mark quotation sent</button>:lead.quote.status==='Awaiting customer'?<button className="primary" onClick={()=>onRun('accept',{id:lead.id})}>Record customer approval</button>:<span>Customer approval is recorded.</span>}<button onClick={()=>onOpen('detail',lead.id)}>Open sales record</button></div></>}
  </Stage>
  <div className="journey-connector" aria-hidden="true"><ArrowUp size={18}/><span>Validated handoff with a named Sales owner</span></div>
  <Stage name="Confirm the requirement" department="CRM" icon={ClipboardCheck} status={handed?'done':lead?'current':'waiting'} label={lead?.stage||'Not a lead yet'}>
   {!lead?<p>A conversation becomes a lead only after CRM confirms a genuine requirement. Not-a-lead calls stay in Enquiries.</p>:!canReadLead?<p>The CRM owner is reviewing this requirement. {changeRole(crmUser,'CRM Executive')}</p>:<><h3>{lead.customer}</h3><p>Requirement: container fumigation for 20 containers at Morbi. Complete the service details before handing it to Sales.</p><div className="journey-facts"><span><small>Interest</small><strong>{lead.temperature||'Warm'}</strong></span><span><small>CRM owner</small><strong>{names(lead.owner)}</strong></span><span><small>Sales owner</small><strong>{handed?names(lead.salesOwner):'Assigned at handoff'}</strong></span></div>{!handed&&<p className={missing(lead).length?'readiness missing':'readiness'}>{missing(lead).length?`Still needed: ${missing(lead).join(', ')}.`:'All required information is ready for Sales.'}</p>}
    <div className="journey-actions">{!handed&&(crmAccess?<><button className={missing(lead).length?'primary':''} onClick={()=>onOpen('edit',lead.id)} disabled={!!reason(state,user,'edit',lead)}>Complete requirement</button><button className={!missing(lead).length?'primary':''} disabled={!!reason(state,user,'handoff',lead)} title={reason(state,user,'handoff',lead)||undefined} onClick={()=>onOpen('handoff',lead.id)}>Hand off to Sales</button></>:changeRole(crmUser,'CRM Executive'))}<button onClick={()=>onOpen('detail',lead.id)}>Open CRM record</button></div>{handed&&<p className="stage-hint">CRM details are locked. Ownership is now with {names(lead.salesOwner)}.</p>}</>}
  </Stage>
  <div className="journey-connector" aria-hidden="true"><ArrowUp size={18}/><span>Genuine enquiry becomes a lead</span></div>
  <Stage name="Capture & review the enquiry" department="Marketing / enquiry intake" icon={Phone} status={lead?'done':'current'} label={enquiry?.status||'New'}>
   {!canReadEnquiry?<><p>CRM captures calls and reviews enquiries from the existing website. Contact details are visible to their assigned owner.</p>{changeRole(crmUser,'CRM Executive')}</>:<><div className="journey-start">Start here</div><div className="contact-summary"><span className="avatar">HP</span><div><h3>{enquiry.person}</h3><p>{enquiry.company} · {enquiry.source}</p></div></div><div className="journey-facts"><span><small>Phone</small><strong>{enquiry.phone}</strong></span><span><small>Email</small><strong>{enquiry.email}</strong></span><span><small>Address</small><strong>{enquiry.address}</strong></span></div><p>{enquiry.message}</p>{enquiry.status==='Follow-up'&&<p className="readiness">{enquiry.temperature} interest · Next follow-up {enquiry.followUp}. This has not entered the lead pipeline.</p>}{enquiry.status==='Closed'&&<p className="readiness missing">{enquiry.closedAs}: {enquiry.closedReason}. No lead was created.</p>}<div className="journey-actions">{!lead&&(!enquiryReason(state,user,enquiry)?<button className="primary" onClick={()=>onOpen('enquiryReview',enquiry.id)}>Review enquiry</button>:changeRole(crmUser,'CRM Executive'))}<button onClick={()=>onOpen(lead?'detail':'enquiryReview',lead?.id||enquiry.id)}>{lead?'View linked lead':'View contact & history'}</button></div></>}
  </Stage>
 </section><aside className="journey-sidebar"><section className="panel"><div className="panelhead"><h2>One connected case</h2></div><div className="case-summary"><span className="case-location"><MapPin size={18}/>Morbi, Gujarat</span><h3>Container fumigation</h3><strong className="case-quantity">20 <small>containers</small></strong><p>Follow the same contact through the first stages of the ID Pest business platform.</p><div className="case-principle"><Building2 size={18}/><span>Keep the person and the company separate.</span></div><div className="case-principle"><UserRound size={18}/><span>CRM records phone calls. Existing website submissions arrive with contact fields filled.</span></div><div className="case-principle"><ClipboardCheck size={18}/><span>A cold enquiry can still be genuine. Follow up before closing it.</span></div>{context}</div></section><section className="journey-legend"><strong>Your current perspective</strong><p>{user.name}<br/>{user.role}</p><small>Use “Viewing as” to see the next owner’s work.</small></section></aside></div>;
}
