import {SERVICE_OPTIONS,serviceValues,isContainerService} from './service-catalog.mjs';

export const SALES_STAGES=['New','Contacted','Requirement understood','Quotation sent','Negotiation','Won','Lost'];
export const BUSINESS_CATEGORIES=['Exporter','Importer','Freight forwarder','CHA','Shipping company','Manufacturer','Other'];
export const ACTIVITY_TYPES=['Call','Meeting','Email','WhatsApp','Reminder','Task','Note'];
export const SALES_NAV=[['Overview','Sales Dashboard','Pending work and sales performance'],['Leads','Leads','Requirements, customer details and follow-ups'],['Quotations','Quotations','Pricing and commercial proposals'],['Sales Orders','Sales Orders','Confirmed business and Operations handover'],['Sales Reports','Sales Reports','Employee reports and Excel exports']];
export const SALES_PROGRESS_STAGES=['Requirement received','Under review','Quotation preparation','Quotation sent','Negotiation','Customer accepted','Handed to Operations'];
export function salesProgressStage(lead){if(lead.salesStage==='Lost')return 'Lost';if(lead.orderId)return 'Handed to Operations';if(lead.quote?.status==='Accepted')return 'Customer accepted';if(lead.quote?.status==='Negotiation')return 'Negotiation';if(lead.quote?.status==='Awaiting customer')return 'Quotation sent';if(lead.quote)return 'Quotation preparation';return ['Under review','Contacted','Requirement understood'].includes(lead.salesStage)?'Under review':lead.salesStage==='Quotation preparation'?'Quotation preparation':'Requirement received';}
export const emptySales=()=>({customers:[],activities:[],rates:[],contracts:[],stages:[...SALES_STAGES]});
export function ensureSales(state){state.sales??=emptySales();for(const key of ['customers','activities','rates','contracts'])if(!Array.isArray(state.sales[key]))state.sales[key]=[];if(!Array.isArray(state.sales.stages)||!state.sales.stages.length)state.sales.stages=[...SALES_STAGES];return state.sales;}
export function migrateSalesCaptures(s){
 for(const e of s.enquiries||[]){
  if(e.department!=='Sales'||e.leadId||e.status==='Closed')continue;
  const now=e.receivedAt||new Date().toISOString();
  const lead={...structuredClone(e),id:crypto.randomUUID(),originDepartment:'Sales',customer:e.company||e.person,contact:e.person,enquiryId:e.id,salesOwner:e.salesOwner||e.owner,stage:'Handed off',salesStage:'New',createdAt:now,handedAt:now,deleted:false,quote:null,notes:e.message||'',value:Number(e.value)||0};
  lead.attachments=(e.attachments||[]).map(file=>({name:file.name,size:file.size,type:file.type}));s.leads.unshift(lead);e.leadId=lead.id;e.status='Converted';
 }
}
export const salesRecordVisible=(user,record)=>user.role==='Admin'||user.role==='Sales'&&record.team===user.team;
export const opportunityStage=lead=>lead.quote?.status==='Accepted'?'Won':lead.salesStage==='Lost'?'Lost':lead.quote?.status==='Negotiation'?'Negotiation':lead.quote?.status==='Awaiting customer'?'Quotation sent':lead.salesStage|| (lead.quote?'Requirement understood':'New');
export const quotationStatus=(lead,today)=>lead.quote?.status!=='Accepted'&&lead.quote?.expiry<today?'Expired':lead.quote?.status||'Needs quotation';
export function salesData(state,user){
 const sales=state.sales||emptySales();
 const leads=state.leads.filter(l=>!l.deleted&&l.stage==='Handed off'&&salesRecordVisible(user,l));
 const enquiries=state.enquiries.filter(e=>e.department==='Sales'&&salesRecordVisible(user,e)||e.leadId&&leads.some(l=>l.id===e.leadId));
 const customers=sales.customers.filter(r=>salesRecordVisible(user,r));
 return {leads,enquiries,customers,activities:sales.activities.filter(r=>salesRecordVisible(user,r)),rates:sales.rates.filter(r=>r.team===user.team||user.role==='Admin').filter(r=>!r.customerId||customers.some(c=>c.id===r.customerId)),contracts:sales.contracts.filter(r=>salesRecordVisible(user,r)),orders:(state.orders||[]).filter(r=>salesRecordVisible(user,r)),stages:sales.stages};
}
export const catalogue=()=>Object.entries(SERVICE_OPTIONS).flatMap(([service,variants])=>(variants.length?variants:['']).map(variant=>({service,serviceVariant:variant})));
const text=value=>String(value??'').trim();
const iso=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const number=(value,min=0,max=Number.MAX_SAFE_INTEGER)=>value!==''&&Number.isFinite(Number(value))&&Number(value)>=min&&Number(value)<=max;
const email=value=>!value||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const label=record=>({...record,customer:record.customer||record.company||record.person||record.name||record.title});
export function applySales(s,u,action,p,{can,log,day}){
 const deny=message=>({state:s,error:message});
 if(!u.role.startsWith('Sales')&&!(u.role==='Admin'&&action==='salesRateSave'))return deny('This action belongs to the Sales department.');
 const data=salesData(s,u),sales=ensureSales(s),manager=u.role==='Admin'||u.role==='Sales';
 if(!can(s,u,['salesRateSave','salesStages'].includes(action)?u.role==='Admin'?'users':'approve':'salesEdit'))return deny('This Sales capability is disabled for your role.');
 const id=p.id,now=new Date().toISOString(),owner=value=>s.users.find(person=>person.id===value&&person.active&&person.role.startsWith('Sales')&&person.team===u.team&&(manager||person.id===u.id));
 const record=collection=>collection.find(r=>r.id===id);
 const recordLog=(message,r,detail='',metadata={})=>log(s,u,message,label(r),detail,metadata);
 if(action==='salesLeadStage'){
  const lead=record(data.leads);if(!lead)return deny('Lead is outside your Sales team.');
  if(!SALES_PROGRESS_STAGES.slice(0,3).includes(p.salesStage))return deny('Later Sales stages follow quotation decisions and Operations handover.');
  if(lead.quote&&['Awaiting customer','Negotiation','Accepted'].includes(lead.quote.status)||lead.orderId)return deny('Use the quotation workflow to change this commercial stage.');
  lead.salesStage=p.salesStage;recordLog('Sales stage updated',lead,p.salesStage);return {state:s,id:lead.id,entity:'lead'};
 }
 if(action==='salesLeadContactSave'){
  const lead=record(data.leads);if(!lead)return deny('Lead is outside your Sales team.');
  if(!text(p.name)||!email(p.email))return deny('Contact name and a valid email when supplied are required.');
  let account=sales.customers.find(c=>c.id===lead.customerId);
  if(!account){account=sales.customers.find(c=>c.team===lead.team&&c.name===lead.customer&&c.phone===lead.phone);}
  if(!account){account={id:crypto.randomUUID(),name:lead.customer,onBehalf:lead.onBehalf||'Company',phone:lead.phone,email:lead.email,address:lead.address,billingAddress:lead.billingAddress||lead.address,crmOwner:lead.originDepartment==='Sales'?null:lead.owner,salesOwner:lead.salesOwner,team:lead.team,contacts:[],createdAt:now};sales.customers.unshift(account);}
  lead.customerId=account.id;account.contacts??=[];account.contacts.push({id:crypto.randomUUID(),name:text(p.name),role:text(p.role),phone:text(p.phone),email:text(p.email)});
  recordLog('Customer contact added',lead,`${text(p.name)} / shared account ${account.name}`);return {state:s,id:lead.id,entity:'lead'};
 }
 if(action==='salesLeadSave'){
  let lead=record(data.leads);if(id&&!lead)return deny('Lead is outside your Sales team.');if(lead?.quote?.status==='Accepted')return deny('Accepted leads are locked.');
  if(!text(p.customer)||!text(p.phone)||!text(p.address)||!text(p.source))return deny('Customer name, phone, address and lead source are required.');
  if(!['Individual','Company'].includes(p.onBehalf)||!email(p.email))return deny('Choose Individual or Company and enter a valid email when supplied.');
  if(p.followUp&&!iso(p.followUp))return deny('Choose a valid follow-up date.');
  if(p.customerId&&!data.customers.some(c=>c.id===p.customerId))return deny('Customer is outside your Sales team.');
  if(!lead){lead={id:crypto.randomUUID(),originDepartment:'Sales',owner:u.id,salesOwner:u.id,team:u.team,stage:'Handed off',salesStage:'New',createdAt:now,handedAt:now,deleted:false,quote:null,value:0};s.leads.unshift(lead);}
  Object.assign(lead,{customer:text(p.customer),contact:text(p.contact),phone:text(p.phone),email:text(p.email),onBehalf:p.onBehalf,company:p.onBehalf==='Company'?text(p.customer):'',address:text(p.address),source:text(p.source),leadType:text(p.leadType)||'OPPORTUNITY',followUp:p.followUp||'',notes:text(p.notes)},serviceValues(lead,p));
  if(p.customerId)lead.customerId=p.customerId;
  recordLog(id?'Sales lead details updated':'Sales lead created',lead);return {state:s,id:lead.id,entity:'lead'};
 }
 if(action==='salesEnquirySave'){
  let e=record(data.enquiries);if(id&&!e)return deny('Enquiry is outside your assigned records or team.');
  if(e?.leadId)return deny('This enquiry already has an opportunity. Update the linked opportunity.');
  const assigned=owner(p.salesOwner||e?.salesOwner||u.id);if(!assigned)return deny('Select an active salesperson in your team.');
  const account=p.customerId?data.customers.find(c=>c.id===p.customerId):null;if(p.customerId&&!account)return deny('Customer is outside your assigned records.');
  const fields=['person','company','phone','email','address','billingAddress','gstin','businessCategory','commodity','containerType','location','country','shipmentType','vessel','containerNumbers','packing','booking','certification','specialRequirements','source','priority','competitor','message','leadType'];
  const values=Object.fromEntries(fields.map(key=>[key,text(p[key]??e?.[key])]));
  if(!values.person||!values.phone||!values.address||!values.source||!text(p.service??e?.service))return deny('Contact, phone, service address, service and lead source are required.');
  if(!email(values.email))return deny('Enter a valid email address.');
  if(!['Individual','Company'].includes(p.onBehalf))return deny('Select Individual or Company.');
  if(p.onBehalf==='Company'&&!values.company)return deny('Company name is required.');
  if(values.businessCategory&&!BUSINESS_CATEGORIES.includes(values.businessCategory))return deny('Choose a customer business category.');
  for(const key of ['budget','value','quantity','probability'])if(p[key]!==''&&p[key]!==undefined&&!number(p[key],0,key==='probability'?100:Number.MAX_SAFE_INTEGER))return deny('Budget, value, quantity and probability must be valid non-negative numbers; probability cannot exceed 100.');
  if(p.quantity!==''&&p.quantity!==undefined&&isContainerService(serviceValues(e,p))&&(!Number.isInteger(Number(p.quantity))||Number(p.quantity)<1))return deny('Enter a positive whole number of containers.');
  for(const key of ['requiredDate','followUp'])if(p[key]&&!iso(p[key]))return deny('Choose a valid completion or follow-up date.');
  const attachments=p.attachments??e?.attachments??[];
  if(!Array.isArray(attachments)||attachments.length>5||attachments.some(f=>!text(f.name)||!number(f.size,0,512000)||!/^data:[^,]*;base64,[A-Za-z0-9+/=]*$/.test(f.data||'')))return deny('Attach up to five files, no larger than 500 KB each.');
  const stored=s.enquiries.filter(r=>r.id!==id).flatMap(r=>r.attachments||[]).concat(attachments).reduce((sum,f)=>sum+f.data.length,0);if(stored>2000000)return deny('The browser document allowance is full. Remove an attachment before adding another.');
  if(!e){e={id:crypto.randomUUID(),department:'Sales',owner:assigned.id,team:u.team,capturedBy:u.id,receivedAt:now,status:'New',temperature:'Warm',reviews:[],leadId:null};s.enquiries.unshift(e);}
  Object.assign(e,values,serviceValues(e,p),{salesOwner:assigned.id,customerId:account?.id||null,onBehalf:p.onBehalf,company:p.onBehalf==='Company'?values.company:'',attachments,requiredDate:p.requiredDate||'',followUp:p.followUp||day(),budget:Number(p.budget)||0,value:Number(p.value)||0,quantity:Number(p.quantity)||null,probability:p.probability===''||p.probability===undefined?null:Number(p.probability)});
  recordLog(id?'Sales enquiry updated':'Sales enquiry captured',e);return {state:s,id:e.id,entity:'enquiry'};
 }
 if(action==='salesConvert'){
  const e=record(data.enquiries);if(!e)return deny('Enquiry is outside your assigned records.');if(e.leadId)return {state:s,id:e.leadId,entity:'lead'};
  if(e.department!=='Sales')return deny('CRM must confirm this enquiry before Sales can pursue it.');
  const lead={...structuredClone(e),id:crypto.randomUUID(),originDepartment:'Sales',customer:e.company||e.person,contact:e.person,enquiryId:e.id,owner:e.owner,salesOwner:e.salesOwner,stage:'Handed off',salesStage:'New',opportunityName:p.name||`${e.company||e.person} · ${e.service}`,handedAt:now,createdAt:now,deleted:false,quote:null,notes:e.message||'',area:'',siteType:'',source:e.source};
  // Keep file bytes once, on the linked enquiry, rather than tripling browser storage.
  lead.attachments=(e.attachments||[]).map(file=>({name:file.name,size:file.size,type:file.type}));
  s.leads.unshift(lead);e.leadId=lead.id;e.status='Converted';recordLog('Sales opportunity created',lead,`Linked enquiry ${e.id}`);return {state:s,id:lead.id,entity:'lead'};
 }
 if(action==='salesOpportunitySave'){
  const lead=record(data.leads);if(!lead)return deny('Opportunity is outside your assigned records.');if(lead.quote?.status==='Accepted')return deny('Accepted opportunities are locked.');
  if(!text(p.opportunityName)||!data.stages.includes(p.salesStage))return deny('Opportunity name and a configured pipeline stage are required.');
  if(p.salesStage==='Won')return deny('Record customer acceptance on the quotation to mark an opportunity Won.');
  if(p.salesStage==='Lost'&&!text(p.lostReason))return deny('Enter a reason for losing the opportunity.');
  if(!number(p.value)||!number(p.probability,0,100)||p.closeDate&&!iso(p.closeDate))return deny('Enter a valid value, probability from 0 to 100 and closing date.');
  if(!owner(p.salesOwner))return deny('Select an active salesperson in your team.');
  const previous=s.users.find(person=>person.id===lead.salesOwner);
  for(const key of ['opportunityName','salesStage','closeDate','competitor','nextAction','recurring','lostReason','salesOwner'])lead[key]=text(p[key]);lead.value=Number(p.value);lead.probability=Number(p.probability);
  if(previous?.id!==lead.salesOwner){const next=owner(lead.salesOwner);const enquiry=s.enquiries.find(e=>e.id===lead.enquiryId);if(enquiry?.department==='Sales')enquiry.salesOwner=next.id;recordLog('Owner reassigned',lead,`Sales: ${previous?.name||'Unassigned'} -> ${next.name}`,{assignment:{department:'Sales',fromId:previous?.id||null,fromName:previous?.name||'Unassigned',toId:next.id,toName:next.name}});}
  recordLog('Opportunity updated',lead,`${lead.salesStage} · next: ${lead.nextAction||'Not scheduled'}`);return {state:s,id:lead.id,entity:'lead'};
 }
 if(action==='salesStages'){
  if(!manager)return deny('Only the Sales can configure stages.');
  const stages=String(p.stages||'').split('\n').map(text).filter(Boolean);if(stages.length<3||stages.length>15||new Set(stages).size!==stages.length||!stages.includes('Won')||!stages.includes('Lost'))return deny('Use 3–15 unique stages, including Won and Lost.');
  if(s.leads.some(l=>l.salesStage&&!stages.includes(l.salesStage)))return deny('Move existing opportunities before removing their stage.');sales.stages=stages;recordLog('Sales pipeline configured',{title:'Sales stages',team:u.team});return {state:s};
 }
 if(action==='salesActivitySave'||action==='salesActivityComplete'){
  let activity=record(data.activities);if(id&&!activity)return deny('Activity is outside your assigned records.');
  if(action==='salesActivityComplete'){activity.status=activity.status==='Done'?'Pending':'Done';activity.completedAt=activity.status==='Done'?now:null;recordLog('Sales activity updated',activity,activity.status);return {state:s,id:activity.id};}
  if(!text(p.title)||!ACTIVITY_TYPES.includes(p.type)||!owner(p.salesOwner)||!iso(p.due))return deny('Title, activity type, owner and a valid due date are required.');
  const related=[...data.leads,...data.enquiries,...data.customers].find(r=>r.id===p.recordId);if(!related)return deny('Select a customer, enquiry or opportunity within your scope.');
  if(!activity){activity={id:crypto.randomUUID(),team:u.team,status:'Pending',createdAt:now};sales.activities.unshift(activity);}
  Object.assign(activity,{title:text(p.title),type:p.type,salesOwner:p.salesOwner,recordId:related.id,customer:related.customer||related.company||related.person||related.name,due:p.due,notes:text(p.notes)});recordLog('Sales activity saved',activity,`${activity.type} · ${activity.due}`);return {state:s,id:activity.id};
 }
 if(action==='salesCustomerSave'){
  let customer=record(data.customers);if(id&&!customer)return deny('Customer is outside your assigned records.');
  if(!text(p.name)||!owner(p.salesOwner)||!email(p.email))return deny('Customer name, an assigned salesperson and a valid email are required.');
  if(!['Individual','Company'].includes(p.onBehalf))return deny('Select Individual or Company.');
  const contacts=p.contacts||[];if(!Array.isArray(contacts)||contacts.some(c=>!text(c.name)||!email(c.email)))return deny('Each contact needs a name and a valid email when supplied.');
  const origin=p.originLeadId?data.leads.find(l=>l.id===p.originLeadId):null;if(p.originLeadId&&!origin)return deny('Original customer lead is outside your assigned records.');
  if(!customer){customer={id:crypto.randomUUID(),team:u.team,createdAt:now};sales.customers.unshift(customer);}
  Object.assign(customer,{name:text(p.name),onBehalf:p.onBehalf,salesOwner:p.salesOwner,address:text(p.address),billingAddress:text(p.billingAddress),gstin:text(p.gstin),businessCategory:text(p.businessCategory),phone:text(p.phone),email:text(p.email),contacts:contacts.map(c=>({id:c.id||crypto.randomUUID(),name:text(c.name),role:text(c.role),phone:text(c.phone),email:text(c.email)}))});
  if(origin){origin.customerId=customer.id;for(const order of data.orders)if(order.leadId===origin.id)order.customerId=customer.id;}
  recordLog('Customer account saved',customer);return {state:s,id:customer.id};
 }
 if(action==='salesRateSave'){
  if(!manager)return deny('Only the Sales can approve rate cards.');
  let rate=record(sales.rates.filter(r=>r.team===u.team||u.role==='Admin'));if(id&&!rate)return deny('Rate card not found in your team.');
  if(!text(p.code)||!Object.hasOwn(SERVICE_OPTIONS,p.service)||!text(p.unit)||!number(p.rate,0.01)||!number(p.minimum,1)||p.tax!==''&&p.tax!==undefined&&!number(p.tax,0,100))return deny('Enter a service code, catalogue service, pricing unit, positive rate and minimum quantity; tax must be 0–100 when configured.');
  if(p.customerId&&!data.customers.some(c=>c.id===p.customerId))return deny('Select a customer in your team.');
  const rateTeam=rate?.team||data.customers.find(c=>c.id===p.customerId)?.team||u.team;
  if(p.customerId&&!data.customers.some(c=>c.id===p.customerId&&c.team===rateTeam))return deny('Choose a customer in the rate card team.');
  if(sales.rates.some(r=>r.id!==id&&r.team===rateTeam&&r.code===text(p.code)))return deny('Service code already exists in this team.');
  if(!rate){rate={id:crypto.randomUUID(),team:rateTeam};sales.rates.unshift(rate);}
  Object.assign(rate,{code:text(p.code),...serviceValues({},p),description:text(p.description),unit:text(p.unit),rate:Number(p.rate),minimum:Number(p.minimum),tax:p.tax===''||p.tax===undefined?null:Number(p.tax),locations:text(p.locations),additionalCharges:text(p.additionalCharges),customerId:p.customerId||null,active:p.active!=='false',approvedBy:u.name,approvedAt:now});
  recordLog('Sales rate approved',rate,rate.code);return {state:s,id:rate.id};
 }
 if(action==='salesContractSave'){
  let contract=record(data.contracts);if(id&&!contract)return deny('Agreement is outside your assigned records.');if(!manager)return deny('Only the Sales can approve agreements.');
  if(!text(p.title)||!data.customers.some(c=>c.id===p.customerId)||!iso(p.start)||!iso(p.end)||p.end<p.start||!text(p.terms))return deny('Title, customer, valid start/end dates and commercial terms are required.');
  if(p.rateId&&!data.rates.some(r=>r.id===p.rateId&&r.active&&(!r.customerId||r.customerId===p.customerId)))return deny('Select an active rate for this customer.');
  if(!['Draft','Active','Closed'].includes(p.status)||!owner(p.salesOwner))return deny('Select a status and salesperson.');
  if(!contract){contract={id:crypto.randomUUID(),team:u.team,number:`AGR-${String(sales.contracts.length+1).padStart(4,'0')}`};sales.contracts.unshift(contract);}
  Object.assign(contract,{title:text(p.title),customerId:p.customerId,rateId:p.rateId||null,rateSnapshot:p.rateId?structuredClone(data.rates.find(rate=>rate.id===p.rateId)):null,start:p.start,end:p.end,terms:text(p.terms),status:p.status,salesOwner:p.salesOwner,approvedBy:u.name});recordLog('Sales agreement saved',contract);return {state:s,id:contract.id};
 }
 if(action==='salesRevise'){
  const lead=record(data.leads);if(!lead?.quote)return deny('Quotation not found.');if(!can(s,u,'quote'))return deny('Quotation editing is disabled.');if(lead.quote.status==='Accepted')return deny('Accepted quotations cannot be revised.');if(!text(p.reason))return deny('Enter a revision reason.');
  lead.quoteHistory??=[];lead.quoteHistory.unshift({quote:structuredClone(lead.quote),at:now,by:u.name,reason:text(p.reason)});lead.quote={...lead.quote,status:Number(lead.quote.discount)>10?'Pending approval':'Draft',revision:(lead.quote.revision||1)+1};delete lead.quote.approvedBy;recordLog('Quotation revision started',lead,p.reason);return {state:s,id:lead.id,entity:'lead'};
 }
 if(action==='salesQuoteOutcome'){
  const lead=record(data.leads);if(!lead?.quote||!can(s,u,'quote'))return deny('Quotation is outside your access.');
  if(!['Awaiting customer','Negotiation'].includes(lead.quote.status)||!['Negotiation','Rejected'].includes(p.status)||!text(p.reason))return deny('Record a customer discussion / rejection reason on a sent quotation.');
  lead.quote.status=p.status;if(p.status==='Negotiation')lead.salesStage='Negotiation';recordLog('Customer quotation response',lead,`${p.status}: ${text(p.reason)}`);return {state:s,id:lead.id,entity:'lead'};
 }
 if(action==='salesOrderSave'){
  const order=record(data.orders);if(!order)return deny('Sales order is outside your assigned records.');
  if(order.status==='Withdrawn')return deny('Withdrawn sales orders cannot be changed.');
  if(!text(p.poNumber)||!text(p.billingAddress)||!text(p.paymentTerms)||!iso(p.requiredDate))return deny('Customer confirmation / PO reference, billing address, payment terms and required date are required.');
  Object.assign(order,{poNumber:text(p.poNumber),billingAddress:text(p.billingAddress),paymentTerms:text(p.paymentTerms),requiredDate:p.requiredDate,instructions:text(p.instructions),commercialVerifiedBy:u.name,commercialVerifiedAt:now});recordLog('Sales order commercial details verified',order);return {state:s,id:order.id};
 }
 return deny('Unknown Sales action.');
}
