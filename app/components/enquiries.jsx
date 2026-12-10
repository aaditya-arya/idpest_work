'use client';
import WorkspaceDate from './workspace-date';
import ValidatedForm from './validated-form';
import WorkspaceSelect from './workspace-select';
import {useState} from 'react';
import ServiceFields from './service-fields';
import {isContainerService,serviceLabel} from '../service-catalog.mjs';
import {isFumigation,createFumigationDraft,sixMonthsFrom,quotationTotals} from '../fumigation-quotation.mjs';
import {FumigationQuotationEditor,FumigationQuotationPreview} from './fumigation-quotation';
import {PEST_FORMATS,PEST_CONTACT_FIELDS,createPestDraft,pestSubtotal,alignPestTerms} from '../pest-quotation.mjs';
import {PestQuotationEditor} from './pest-quotation';
import QuotationWizard from './quotation-wizard';
import {checkRate} from '../sales-pricing.mjs';
import EditableLeadDropdown from './editable-lead-dropdown';
import {LEAD_SOURCES,LEAD_TYPES} from '../lead-classification.mjs';
import WorkspaceRecordTable from './workspace-record-table';
import {RecordHero,RecordSection,RecordFields,RecordProgress,RecordNextStep} from './record-detail';
import FieldLabel from './field-label';
import {Building2, Phone, UserRound, CalendarDays} from 'lucide-react';
import {can,day,enquiryReason} from '../workspace-model.mjs';
import {customerType,UNRECORDED_TYPE} from '../customer-type.mjs';
import {applicableRates} from '../sales-pricing.mjs';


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
 const salesPeople=state.users.filter(person=>person.active&&person.role==='Sales'&&person.team===(enquiry?.team||user.team));
 const blocked=enquiryReason(state,user,enquiry);
 const decisionBlocked=blocked||(outcome==='Send to Sales'&&(!can(state,user,'create')||!can(state,user,'handoff'))?'Creating and handing off leads is disabled for this role.':'')||(outcome==='Send to Sales'&&!salesPeople.length?'An active salesperson is needed in this team.':'');
 if(type==='enquiryCreate'||type==='enquiryEdit')return <ValidatedForm onSubmit={event=>{event.preventDefault();onSave(type,{...Object.fromEntries(new FormData(event.currentTarget)),id:enquiry?.id})}}>
  <div className="formbody"><h3 className="form-section-title">Contact details</h3><p className="form-intro">Capture the conversation before deciding the next step.</p><div className="formgrid"><label><FieldLabel label="Person’s name"/><input name="person" required autoComplete="name" defaultValue={enquiry?.person}/></label><label><FieldLabel label="Phone number"/><input name="phone" type="tel" required autoComplete="tel" defaultValue={enquiry?.phone}/></label><label><FieldLabel label="Email address"/><input name="email" type="email" autoComplete="email" defaultValue={enquiry?.email}/></label><label><FieldLabel label="Enquiry source"/><WorkspaceSelect name="source" defaultValue={enquiry?.source||'Phone call'}>{['Phone call','Website','Referral','WhatsApp','Marketing','Walk-in','Other'].map(source=><option key={source}>{source}</option>)}</WorkspaceSelect></label></div>

   <fieldset className="compact-options"><legend>Speaking on behalf of</legend>{['Individual','Company'].map(value=><label key={value}><input type="radio" name="onBehalf" value={value} checked={behalf===value} onChange={()=>setBehalf(value)}/>{value==='Company'?<Building2 size={17}/>:<UserRound size={17}/>} {value}</label>)}</fieldset>
   {behalf==='Company'&&<label><FieldLabel label="Company name"/><input name="company" autoComplete="organization" required defaultValue={enquiry?.company}/></label>}
   <label><FieldLabel label="Address"/><span className="field-required">Required</span><textarea name="address" required autoComplete="street-address" defaultValue={enquiry?.address} placeholder="Site address, locality and city"/></label>
   <EditableLeadDropdown label="Enquiry type" name="leadType" options={LEAD_TYPES} value={enquiry?.leadType||'ENQUIRY'} required/>
   <h3 className="form-section-title">Service required</h3><ServiceFields record={enquiry}/>
   <label><FieldLabel label="Conversation notes (optional)"/><textarea name="message" defaultValue={enquiry?.message} placeholder="A short note from the conversation"/></label>
  </div><div className="formfooter"><button type="button" onClick={onCancel}>Cancel</button><button className="primary" disabled={!!blocked}>Save enquiry</button></div>
 </ValidatedForm>;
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
   {['Send to Sales','Follow up'].includes(outcome)&&<div className="formgrid">{outcome==='Send to Sales'&&<label><FieldLabel label="Sales"/><WorkspaceSelect name="salesOwner" defaultValue={salesPeople[0]?.id||''} required>{salesPeople.length?salesPeople.map(person=><option key={person.id} value={person.id}>{person.name}</option>):<option value="">No salesperson available</option>}</WorkspaceSelect></label>}<label><FieldLabel label="Interest level"/><WorkspaceSelect name="temperature" defaultValue={enquiry.temperature||'Warm'}>{['Hot','Warm','Cold'].map(value=><option key={value}>{value}</option>)}</WorkspaceSelect></label>{outcome==='Follow up'&&<label><FieldLabel label="Next follow-up"/><WorkspaceDate name="followUp" min={day()} required defaultValue={enquiry.followUp>=day()?enquiry.followUp:day(1)}/></label>}</div>}
   <label><FieldLabel label={['Not a lead','Close enquiry'].includes(outcome)?'Closure reason':'Conversation note'}/><textarea name="reason" required={['Not a lead','Close enquiry'].includes(outcome)} placeholder="Record the conversation or reason"/></label>{decisionBlocked&&<p className="error">{decisionBlocked}</p>}
  </div> </>;
 return enquiry.leadId?<div className="record-detail-view enquiry-review"><div className="drawer-form-content">{summary}</div><div className="formfooter drawer-actionbar"><button type="button" onClick={onCancel}>Close</button><button type="button" className="primary" onClick={()=>onOpen('detail',enquiry.leadId)}>Open linked lead</button></div></div>:<ValidatedForm className="enquiry-review" onSubmit={event=>{event.preventDefault();onSave('enquiryReview',{...Object.fromEntries(new FormData(event.currentTarget)),id:enquiry.id})}}><div className="drawer-form-content">{summary}{decision}</div><div className="formfooter"><button type="button" onClick={onCancel}>Cancel</button><button className="primary" disabled={!!decisionBlocked}>{outcome==='Send to Sales'?'Confirm & send to Sales':outcome==='Follow up'?'Save follow-up':'Close enquiry'}</button></div></ValidatedForm>;
}

export function LeadFields({lead,sales=false,showSalutation=false}){
 const [type,setType]=useState(lead?customerType(lead):'Company');
 const field=(label,name,props={})=><label><FieldLabel label={label}/>{props.type==='date'?<WorkspaceDate aria-label={label} name={name} defaultValue={lead?.[name]??''}/>:<input name={name} defaultValue={lead?.[name]??''} {...props}/>}</label>;
 return <>{lead?.customerId&&<input type="hidden" name="customerId" value={lead.customerId}/>}<h3 className="form-section-title">Contact details</h3><div className="formgrid">
 {showSalutation&&<label><FieldLabel label="Salutation"/><WorkspaceSelect name="salutation" defaultValue={lead?.salutation||''}><option value="">Select title (optional)</option>{['Mr.','Mrs.','Ms.','Miss','Dr.','Prof.','Mx.'].map(title=><option key={title}>{title}</option>)}</WorkspaceSelect></label>}
 {field(type==='Company'?'Company name':'Customer name','customer',{required:true})}
 <label><FieldLabel label="Individual or Company"/><WorkspaceSelect name="onBehalf" required value={type===UNRECORDED_TYPE?'':type} onChange={event=>setType(event.target.value)}><option value="" disabled>Select customer type</option><option>Individual</option><option>Company</option></WorkspaceSelect></label>
 {field('Contact person','contact')}{field('Phone number','phone',{type:'tel',required:true})}{field('Email address','email',{type:'email'})}
 {!sales&&lead&&['New','Contacted'].includes(lead.stage)&&<label><FieldLabel label="Status"/><WorkspaceSelect name="stage" defaultValue={lead.stage}><option>New</option><option>Contacted</option></WorkspaceSelect></label>}
 </div><label><FieldLabel label="Address"/><textarea name="address" required defaultValue={lead?.address}/></label>
 <h3 className="form-section-title">Lead details</h3><ServiceFields record={lead}/><div className="formgrid"><EditableLeadDropdown label="Lead source" name="source" options={LEAD_SOURCES} value={lead?.source||''} required/><EditableLeadDropdown label="Lead type" name="leadType" options={LEAD_TYPES} value={lead?.leadType||'OPPORTUNITY'} required/>{field('Next follow-up','followUp',{type:'date'})}</div>
 <label><FieldLabel label="Notes / remarks (optional)"/><textarea name="notes" defaultValue={lead?.notes||lead?.remarks}/></label>
 {sales&&<details className="record-options"><summary>Site visit details (optional)</summary><div className="formgrid">{field('Site type','siteType')}{field('Area (sq ft)','area',{type:'number',min:'0.01',step:'any'})}{field('Number of containers','quantity',{type:'number',min:1,step:1})}</div><label><FieldLabel label="Visit notes"/><textarea name="visitNotes" defaultValue={lead?.visitNotes}/></label></details>}
 </>;
}

export function QuotationFields({lead,owner,state,onSave,onCancel}){
 const [selection,setSelection]=useState({service:lead.service||'',serviceVariant:lead.serviceVariant||''});
 const [draft,setDraft]=useState(()=>createFumigationDraft(lead)),[draftTouched,setDraftTouched]=useState(false);
 const [discount,setDiscount]=useState(lead.quote?.discountValue??lead.quote?.discount??0),[expiry,setExpiry]=useState(lead.quote?.expiry||sixMonthsFrom(day())),[expiryTouched,setExpiryTouched]=useState(false);
 const [scope,setScope]=useState(lead.quote?.scope||lead.notes||serviceLabel(lead)),[address,setAddress]=useState(lead.quote?.recipient?.address||lead.address||'');
 const [format,setFormat]=useState(lead.quote?.pest?.format||(isFumigation(lead)?'fumigation':'exporter'));
 const [pestDrafts,setPestDrafts]=useState(()=>({exporter:createPestDraft(lead,'exporter'),detailed:createPestDraft(lead,'detailed')}));
 const fumigation=format==='fumigation',pest=pestDrafts[format];
 const [discountMode,setDiscountMode]=useState(lead.quote?.discountMode||'percentage');
 const subtotal=fumigation?quotationTotals(draft).subtotal:pestSubtotal(pest),discountPercent=fumigation||discountMode==='percentage'?Number(discount):subtotal>0?Number(discount)/subtotal*100:0;
 const [tax,setTax]=useState(lead.quote?.taxPercent??''),[extraCharges,setExtraCharges]=useState(lead.quote?.extraCharges||0);
 const allRates=state?applicableRates(state,lead,selection):[],customerRates=allRates.filter(rate=>rate.customerId),rates=customerRates.length?customerRates:allRates;
 const lineTaxes=[...new Set((fumigation?draft.lines:[]).map(line=>rates.find(rate=>rate.id===line.rateId)?.tax).filter(value=>value!==null&&value!==undefined))];
 const pestTaxes=[...new Set((pest?.treatments||[]).map(line=>rates.find(rate=>rate.id===line.rateId)?.tax).filter(value=>value!==null&&value!==undefined))];
 const configuredTax=(lineTaxes.length===1?lineTaxes[0]:pestTaxes.length===1?pestTaxes[0]:null),displayTax=configuredTax??tax;
 const container=isContainerService(selection)||(!selection.service&&lead.siteType==='Container');
 const changeService=value=>{setSelection(value);if(format==='fumigation'&&!isFumigation(value))setFormat('exporter');if(!draftTouched&&!lead.quote?.fumigation)setDraft(createFumigationDraft({...lead,...value,quote:null}));if(!expiryTouched&&!lead.quote)setExpiry(sixMonthsFrom(day()));};
 const [containers,setContainers]=useState(lead.quantity||'');
 const [paymentTerms,setPaymentTerms]=useState(lead.quote?.paymentTerms||''),[advance,setAdvance]=useState(lead.quote?.advance||0);
 const previewQuote={...lead.quote,fumigation:fumigation?draft:undefined,pest:fumigation?undefined:alignPestTerms(pest,{taxPercent:displayTax===''?null:Number(displayTax),advance,paymentTerms}),discount:discountPercent,discountMode:fumigation?'percentage':discountMode,discountValue:Number(discount),amount:subtotal,expiry,scope:fumigation?scope:pest.subject,status:'Draft',taxPercent:displayTax===''?null:Number(displayTax),extraCharges:Number(extraCharges),paymentTerms,advance:Number(advance),issuedOn:lead.quote?.issuedOn||day(),recipient:{...lead,address}};
 const chooseFormat=value=>{if(value==='fumigation'&&discountMode==='fixed'){setDiscount(discountPercent);setDiscountMode('percentage');}if(pest&&value!=='fumigation')setPestDrafts(previous=>({...previous,[value]:{...previous[value],...Object.fromEntries(PEST_CONTACT_FIELDS.map(key=>[key,pest[key]])),...(pest.signatory.trim().toLowerCase()!=='dushyant tyagi'?{includeSignature:false}:{})}}));setFormat(value);};
 const payload={service:selection.service,serviceVariant:selection.serviceVariant,discount:discountPercent,...(!fumigation?{discountMode,discountValue:discount}:{}),expiry,taxPercent:displayTax,extraCharges,advance,paymentTerms,scope:fumigation?scope:pest.subject,...(fumigation?{address,fumigationQuotation:JSON.stringify(draft)}:{pestQuotation:JSON.stringify(previewQuote.pest)}),amount:subtotal,...(!fumigation&&container&&containers!==''?{quantity:containers}:{})};
 const validatePricing=target=>{
  const lines=fumigation?draft.lines:pest.treatments;
  if(target==='services'){
   for(const line of lines){if(customerRates.length&&!customerRates.some(rate=>rate.id===line.rateId))return 'Select the approved customer-specific rate for each service.';if(line.rateId){const error=checkRate(rates,line.rateId,line.quantity,line.rate,fumigation?line.ratePer:line.unit);if(error)return error;}}
   if(!(subtotal>0))return 'Enter service charges above zero before continuing.';
  }
  if(lineTaxes.length>1||pestTaxes.length>1)return 'Use separate quotations for services with different configured tax percentages.';
  return null;
 };
 return <QuotationWizard quote={previewQuote} dirtyValue={JSON.stringify(payload)} onSave={()=>onSave(payload)} onCancel={onCancel} validatePricing={validatePricing}>{step=><>
  <section className="quote-customer-setup" data-quote-step="customer" hidden={step!=='customer'}><label className="quotation-template-picker"><FieldLabel label="Company quotation format"/><WorkspaceSelect aria-label="Company quotation format" value={format} onChange={event=>chooseFormat(event.target.value)}>{PEST_FORMATS.map(([id,label])=><option key={id} value={id}>{label}</option>)}<option value="fumigation" disabled={!isFumigation(selection)}>Fumigation service schedule</option></WorkspaceSelect></label><ServiceFields record={lead} onChange={changeService}/>
   {fumigation&&<><div className="quote-known-customer"><strong>{lead.customer}</strong><span>{[lead.contact,lead.phone,lead.email].filter(Boolean).join(' ? ')}</span></div><label><FieldLabel label="Service address"/><textarea name="address" required value={address} onChange={event=>setAddress(event.target.value)}/></label></>}
  </section>
  <section className="quote-commercial-fields" data-quote-step="pricing" hidden={step!=='pricing'}><div className="formgrid">{!fumigation&&<label><FieldLabel label="Discount type"/><WorkspaceSelect name="discountMode" value={discountMode} onChange={event=>{setDiscountMode(event.target.value);setDiscount(0);}}><option value="percentage">Percentage (%)</option><option value="fixed">Amount (INR)</option></WorkspaceSelect></label>}<label><FieldLabel label={!fumigation&&discountMode==='fixed'?'Combination discount (INR)':'Discount (%)'}/><input name={fumigation?'discount':'discountValue'} type="number" min="0" max={!fumigation&&discountMode==='fixed'?subtotal:100} step="0.01" required value={discount} onChange={event=>setDiscount(event.target.value)}/></label><label><FieldLabel label="Valid until"/><WorkspaceDate name="expiry" min={day()} required value={expiry} onChange={event=>{setExpiry(event.target.value);setExpiryTouched(true);}}/></label>{!fumigation&&container&&<label><FieldLabel label="Number of containers"/><input name="quantity" type="number" min="1" step="1" value={containers} onChange={event=>setContainers(event.target.value)}/></label>}
   <label><FieldLabel label="Tax (%)"/><input name="taxPercent" type="number" min="0" max="100" step="0.01" value={displayTax} readOnly={configuredTax!==null&&configuredTax!==undefined} onChange={event=>setTax(event.target.value)}/></label><label><FieldLabel label="Additional charges (INR)"/><input name="extraCharges" type="number" min="0" step="0.01" value={extraCharges} onChange={event=>setExtraCharges(event.target.value)}/></label><label><FieldLabel label="Advance payment (%)"/><input name="advance" type="number" min="0" max="100" step="0.01" value={advance} onChange={event=>setAdvance(event.target.value)}/></label><label><FieldLabel label="Payment terms"/><input name="paymentTerms" value={paymentTerms} onChange={event=>setPaymentTerms(event.target.value)}/></label></div></section>
  {fumigation?<><section data-quote-step="services" hidden={step!=='services'}><label><FieldLabel label="Work to be quoted"/><textarea name="scope" required value={scope} onChange={event=>setScope(event.target.value)}/></label></section><FumigationQuotationEditor wizard step={step} draft={draft} rates={rates} onChange={value=>{setDraft(value);setDraftTouched(true);}} discount={discountPercent} preview={<FumigationQuotationPreview lead={lead} quote={previewQuote} owner={owner}/>}/></>:<PestQuotationEditor key={format} wizard step={step} draft={previewQuote.pest} rates={rates} onChange={value=>setPestDrafts(previous=>({...previous,[format]:value}))} quote={previewQuote} lead={lead}/>}
 </>}</QuotationWizard>;
}
