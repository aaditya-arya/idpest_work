'use client';
import WorkspaceSelect from './workspace-select';
import {useState} from 'react';
import ServiceFields from './service-fields';
import {isContainerService,serviceLabel} from '../service-catalog.mjs';
import {isFumigation,createFumigationDraft,sixMonthsFrom,quotationTotals,quotationMoney} from '../fumigation-quotation.mjs';
import {FumigationQuotationEditor,FumigationQuotationPreview} from './fumigation-quotation';
import EditableLeadDropdown from './editable-lead-dropdown';
import {LEAD_SOURCES,LEAD_TYPES} from '../lead-classification.mjs';
import WorkspaceRecordTable from './workspace-record-table';
import {RecordHero,RecordSection,RecordFields,RecordProgress,RecordNextStep} from './record-detail';
import FieldLabel from './field-label';
import {Building2, Phone, UserRound, CalendarDays} from 'lucide-react';
import {can,day,enquiryReason} from '../workspace-model.mjs';
import {customerType,UNRECORDED_TYPE} from '../customer-type.mjs';

const Status=({value})=><span className={'badge '+value.toLowerCase().replaceAll(' ','-')}>{value}</span>;

export function Enquiries({state,user,records,onOpen,selectedId}){
 const overdue=records.filter(e=>e.status==='Follow-up'&&e.followUp<day());
 return <section className="panel enquiry-inbox"><div className="panelhead"><div><h2>Inbox</h2></div><span className="muted">{records.length} enquiries</span></div>
  {overdue.length>0&&<div className="intake-attention"><CalendarDays size={18}/>{overdue.length} enquiry follow-up{overdue.length===1?' is':'s are'} overdue.</div>}
  <WorkspaceRecordTable records={records.map(record=>({...record,kind:'enquiry'}))} users={state.users} role={user.role} selectedId={selectedId} context="enquiries" onOpen={(type,record)=>onOpen(type,record.id)} label="Enquiry inbox" empty="No enquiries match this view."/>
 </section>;
}

export function EnquiryDialog({type,enquiry,state,user,onSave,onOpen,onCancel}){
 const [behalf,setBehalf]=useState(enquiry?.onBehalf||'Individual');
 const [outcome,setOutcome]=useState(enquiry?.status==='Follow-up'?'Follow up':'Send to Sales');
 const salesPeople=state.users.filter(person=>person.active&&person.role==='Sales Executive'&&person.team===(enquiry?.team||user.team));
 const blocked=enquiryReason(state,user,enquiry);
 const decisionBlocked=blocked||(outcome==='Send to Sales'&&(!can(state,user,'create')||!can(state,user,'handoff'))?'Creating and handing off leads is disabled for this role.':'')||(outcome==='Send to Sales'&&!salesPeople.length?'An active Sales Executive is needed in this team.':'');
 if(type==='enquiryCreate'||type==='enquiryEdit')return <form onSubmit={event=>{event.preventDefault();onSave(type,{...Object.fromEntries(new FormData(event.currentTarget)),id:enquiry?.id})}}>
  <div className="formbody"><h3 className="form-section-title">Contact details</h3><p className="form-intro">Capture the conversation before deciding the next step.</p><div className="formgrid"><label><FieldLabel label="Person’s name"/><input name="person" required autoComplete="name" defaultValue={enquiry?.person}/></label><label><FieldLabel label="Phone number"/><input name="phone" type="tel" required autoComplete="tel" defaultValue={enquiry?.phone}/></label><label><FieldLabel label="Email address"/><input name="email" type="email" autoComplete="email" defaultValue={enquiry?.email}/></label><label><FieldLabel label="Enquiry source"/><WorkspaceSelect name="source" defaultValue={enquiry?.source||'Phone call'}>{['Phone call','Website','Referral','WhatsApp','Marketing','Walk-in','Other'].map(source=><option key={source}>{source}</option>)}</WorkspaceSelect></label></div>

   <fieldset className="compact-options"><legend>Speaking on behalf of</legend>{['Individual','Company'].map(value=><label key={value}><input type="radio" name="onBehalf" value={value} checked={behalf===value} onChange={()=>setBehalf(value)}/>{value==='Company'?<Building2 size={17}/>:<UserRound size={17}/>} {value}</label>)}</fieldset>
   {behalf==='Company'&&<label><FieldLabel label="Company name"/><input name="company" autoComplete="organization" required defaultValue={enquiry?.company}/></label>}
   <label><FieldLabel label="Address"/><span className="field-required">Required</span><textarea name="address" required autoComplete="street-address" defaultValue={enquiry?.address} placeholder="Site address, locality and city"/></label>
   <EditableLeadDropdown label="Enquiry type" name="leadType" options={LEAD_TYPES} value={enquiry?.leadType||'ENQUIRY'} required/>
   <h3 className="form-section-title">Service required</h3><ServiceFields record={enquiry}/>
   <label><FieldLabel label="Conversation notes (optional)"/><textarea name="message" defaultValue={enquiry?.message} placeholder="A short note from the conversation"/></label>
  </div><div className="formfooter"><button type="button" onClick={onCancel}>Cancel</button><button className="primary" disabled={!!blocked}>Save enquiry</button></div>
 </form>;
 if(!enquiry)return <p className="emptytext">This enquiry is no longer available.</p>;
 const summary=<> <div className="record-detail-body"><RecordHero reference={enquiry.id} status={enquiry.status} subtitle={enquiry.onBehalf==='Company'?enquiry.company:enquiry.person} Icon={Phone}/>{enquiry.status!=='Closed'&&<RecordProgress steps={['Received','CRM review','Sales']} current={enquiry.leadId?2:1}/>} </div>
  <div className="record-tab-panel" data-view="details"><RecordSection title="Customer" action={!enquiry.leadId&&<button type="button" className="textbutton" disabled={!!blocked} onClick={()=>onOpen('enquiryEdit',enquiry.id)}>Edit enquiry</button>}><RecordFields fields={[["Contact",enquiry.person],["Customer type",enquiry.onBehalf],["Company",enquiry.company],["Phone",enquiry.phone],["Email",enquiry.email],["Address",enquiry.address],["Source",enquiry.source],["Enquiry type",enquiry.leadType||'ENQUIRY'],["Captured by",enquiry.capturedBy?state.users.find(person=>person.id===enquiry.capturedBy)?.name:'Existing website form']].filter(([label,value])=>label!=='Company'||value)}/>{enquiry.message&&<div className="record-note"><strong>Conversation</strong><p>{enquiry.message}</p></div>}</RecordSection>
  <RecordSection title="Service required"><RecordFields fields={[["Service",enquiry.service],["Service option",enquiry.serviceVariant]].filter(([label,value])=>label==='Service'||value)}/></RecordSection>
  {enquiry.status==='Closed'&&<RecordNextStep>Closed: {enquiry.closedReason}. Review again if the customer returns.</RecordNextStep>}
  {!!enquiry.reviews.length&&<details className="record-options"><summary>Conversation history ({enquiry.reviews.length})</summary><ol className="record-timeline">{enquiry.reviews.map((review,index)=><li key={index}><span className="timeline-mark"><CalendarDays size={14}/></span><div><strong>{review.outcome}</strong><p>{review.note||review.temperature+' interest'}</p>{review.followUp&&<p>Next call: {review.followUp}</p>}<small>{review.actor} / {new Date(review.at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})}</small></div></li>)}</ol></details>}
  {enquiry.leadId&&<RecordNextStep>The enquiry is linked to a lead. Continue there for Sales, quotation and service details.</RecordNextStep>}
  </div>
 </>;
 const decision=<> <div className="review-decision"><h3 className="form-section-title">Next step</h3><label className="decision-select"><FieldLabel label="What should happen next?"/><WorkspaceSelect name="outcome" value={outcome} onChange={event=>setOutcome(event.target.value)}><option value="Send to Sales">Confirm & send to Sales</option><option value="Follow up">Follow up</option><option value="Not a lead">Not a lead</option><option value="Close enquiry">Close enquiry</option></WorkspaceSelect></label><p className="decision-help">{outcome==='Send to Sales'?'Choose the salesperson who will receive this requirement.':outcome==='Follow up'?'Set the next call date. Interest can be hot, warm or cold.':outcome==='Not a lead'?'Keep the conversation on record without creating a lead.':'Close the conversation and record why.'}</p>
   {['Send to Sales','Follow up'].includes(outcome)&&<div className="formgrid">{outcome==='Send to Sales'&&<label><FieldLabel label="Sales Executive"/><WorkspaceSelect name="salesOwner" defaultValue={salesPeople[0]?.id||''} required>{salesPeople.length?salesPeople.map(person=><option key={person.id} value={person.id}>{person.name}</option>):<option value="">No salesperson available</option>}</WorkspaceSelect></label>}<label><FieldLabel label="Interest level"/><WorkspaceSelect name="temperature" defaultValue={enquiry.temperature||'Warm'}>{['Hot','Warm','Cold'].map(value=><option key={value}>{value}</option>)}</WorkspaceSelect></label>{outcome==='Follow up'&&<label><FieldLabel label="Next follow-up"/><input name="followUp" type="date" min={day()} required defaultValue={enquiry.followUp>=day()?enquiry.followUp:day(1)}/></label>}</div>}
   <label><FieldLabel label={['Not a lead','Close enquiry'].includes(outcome)?'Closure reason':'Conversation note'}/><textarea name="reason" required={['Not a lead','Close enquiry'].includes(outcome)} placeholder="Record the conversation or reason"/></label>{decisionBlocked&&<p className="error">{decisionBlocked}</p>}
  </div> </>;
 return enquiry.leadId?<div className="record-detail-view enquiry-review"><div className="drawer-form-content">{summary}</div><div className="formfooter drawer-actionbar"><button type="button" onClick={onCancel}>Close</button><button type="button" className="primary" onClick={()=>onOpen('detail',enquiry.leadId)}>Open linked lead</button></div></div>:<form className="enquiry-review" onSubmit={event=>{event.preventDefault();onSave('enquiryReview',{...Object.fromEntries(new FormData(event.currentTarget)),id:enquiry.id})}}><div className="drawer-form-content">{summary}{decision}</div><div className="formfooter"><button type="button" onClick={onCancel}>Cancel</button><button className="primary" disabled={!!decisionBlocked}>{outcome==='Send to Sales'?'Confirm & send to Sales':outcome==='Follow up'?'Save follow-up':'Close enquiry'}</button></div></form>;
}

export function LeadFields({lead,sales=false}){
 const [type,setType]=useState(lead?customerType(lead):'Individual');
 const field=(label,name,props={})=><label><FieldLabel label={label}/><input name={name} defaultValue={lead?.[name]??''} {...props}/></label>;
 return <>
  <h3 className="form-section-title">Customer details</h3>
  <div className="formgrid">
   {sales&&<label><FieldLabel label="Salutation"/><WorkspaceSelect name="salutation" defaultValue={lead?.salutation||''}><option value="">Not specified</option>{['Mr','Ms','Mrs','Dr','Mx'].map(value=><option key={value}>{value}</option>)}</WorkspaceSelect></label>}
   {field(type==='Company'?'Company / organization name':'Customer name','customer',{required:true})}
   <label><FieldLabel label="Customer type"/><WorkspaceSelect name="onBehalf" required value={type===UNRECORDED_TYPE?'':type} onChange={event=>setType(event.target.value)}><option value="" disabled>Select customer type</option><option>Individual</option><option>Company</option></WorkspaceSelect></label>
   {field('Contact name','contact')}
   {field('Mobile number','phone',{type:'tel',required:true,autoComplete:'tel'})}
   {sales&&<label><FieldLabel label="Gender"/><WorkspaceSelect name="gender" defaultValue={lead?.gender||''}><option value="">Not specified</option>{['Female','Male','Other','Prefer not to say'].map(value=><option key={value}>{value}</option>)}</WorkspaceSelect></label>}
   {sales&&field('Email address','email',{type:'email',autoComplete:'email'})}
  </div>
  <label><FieldLabel label="Address"/><textarea name="address" autoComplete="street-address" defaultValue={lead?.address}/></label>
  {sales&&<div className="formgrid">{field('Locality','locality')}{field('City','city',{autoComplete:'address-level2'})}{field('State','region',{autoComplete:'address-level1'})}{field('Pincode','pincode',{inputMode:'numeric',pattern:'[0-9]{6}',maxLength:6,autoComplete:'postal-code'})}</div>}
  <h3 className="form-section-title">Lead classification</h3><div className="formgrid"><EditableLeadDropdown label="Lead source" name="source" options={LEAD_SOURCES} value={lead?.source||''} required/><EditableLeadDropdown label="Lead type" name="leadType" options={LEAD_TYPES} value={lead?.leadType||''} required/></div>
  <label><FieldLabel label="Remarks (optional)"/><textarea name="remarks" defaultValue={lead?.remarks} placeholder="Add any additional remarks"/></label>
  <h3 className="form-section-title">Service required</h3><ServiceFields record={lead}/>
  {sales&&<><h3 className="form-section-title">Site & visit details</h3><div className="formgrid">{field('Site type','siteType',{placeholder:'Warehouse, hospital, container...'})}{field('Area (sq ft)','area',{type:'number',min:'0.01',step:'any'})}{field('Number of containers','quantity',{type:'number',min:1,step:1})}{field('Estimated value (₹)','value',{type:'number',min:0})}{field('Next follow-up','followUp',{type:'date'})}</div><label><FieldLabel label="Visit notes"/><textarea name="visitNotes" defaultValue={lead?.visitNotes}/></label></>}
  <label><FieldLabel label="Requirement notes"/><textarea name="notes" defaultValue={lead?.notes}/></label>
  {!sales&&<details className="record-options"><summary>Optional details</summary><div className="formgrid">{field('Email address','email',{type:'email'})}{field('Next follow-up','followUp',{type:'date',defaultValue:lead?.followUp||day()})}{field('Estimated value (₹)','value',{type:'number',min:0})}</div></details>}
  <p className="form-intro">{sales?'Save the details gathered during the visit. Existing quotations keep their current price, discount and scope.':'Confirm the contact and send to Sales. Sales collects site and quotation details.'}</p>
 </>;
}

export function QuotationFields({lead,owner}){
 const [selection,setSelection]=useState({service:lead.service||'',serviceVariant:lead.serviceVariant||''});
 const [draft,setDraft]=useState(()=>createFumigationDraft(lead)),[draftTouched,setDraftTouched]=useState(false);
 const [discount,setDiscount]=useState(lead.quote?.discount||0),[expiry,setExpiry]=useState(lead.quote?.expiry||(isFumigation(lead)?sixMonthsFrom(day()):day(7))),[expiryTouched,setExpiryTouched]=useState(false);
 const [scope,setScope]=useState(lead.quote?.scope||lead.notes||serviceLabel(lead)),[address,setAddress]=useState(lead.quote?.recipient?.address||lead.address||'');
 const fumigation=isFumigation(selection);
 const container=isContainerService(selection)||(!selection.service&&lead.siteType==='Container');
 const changeService=value=>{setSelection(value);if(!draftTouched&&!lead.quote?.fumigation)setDraft(createFumigationDraft({...lead,...value,quote:null}));if(!expiryTouched&&!lead.quote)setExpiry(isFumigation(value)?sixMonthsFrom(day()):day(7));};
 const previewQuote={...lead.quote,fumigation:draft,discount:Number(discount),amount:quotationTotals(draft).subtotal,expiry,scope,status:'Draft',recipient:{...lead,address}};
 return <><h3 className="form-section-title">Quotation details</h3><ServiceFields record={lead} onChange={changeService}/>
  {fumigation&&<p className="quotation-format-hint"><strong>Fumigation format selected</strong>Complete the service lines below. Rates are entered manually.</p>}
  {fumigation&&lead.quote&&!lead.quote.fumigation&&<p className="form-intro">Existing quotation: {quotationMoney(lead.quote.amount)} before discount. Enter its line rates to save it in this format. Cancel keeps the existing quotation.</p>}
  <div className="formgrid">{!fumigation&&<label><FieldLabel label="Quotation amount (₹)"/><input name="amount" type="number" min="1" required defaultValue={lead.quote?.amount||lead.value||''}/></label>}<label><FieldLabel label="Discount (%)"/><input name="discount" type="number" min="0" max="100" step="0.1" required value={discount} onChange={event=>setDiscount(event.target.value)}/></label><label><FieldLabel label="Valid until"/><input name="expiry" type="date" min={day()} required value={expiry} onChange={event=>{setExpiry(event.target.value);setExpiryTouched(true);}}/></label>{!fumigation&&container&&<label><FieldLabel label="Number of containers"/><input name="quantity" type="number" min="1" step="1" defaultValue={lead.quantity}/></label>}</div>
  <label><FieldLabel label="Work to be quoted"/><textarea name="scope" required value={scope} onChange={event=>setScope(event.target.value)}/></label><label><FieldLabel label="Service address"/><textarea name="address" required={fumigation} value={address} onChange={event=>setAddress(event.target.value)}/></label>
  {fumigation&&<FumigationQuotationEditor draft={draft} onChange={value=>{setDraft(value);setDraftTouched(true);}} discount={discount} preview={<FumigationQuotationPreview lead={lead} quote={previewQuote} owner={owner}/>}/>}
  <p>Discounts above 10% need Sales Manager approval.</p><small>Sales owner: {owner}</small></>;
}
