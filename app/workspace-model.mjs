import {serviceValues,isContainerService,serviceLabel} from './service-catalog.mjs';
import {CUSTOMER_TYPES,customerType} from './customer-type.mjs';
import {isFumigation,parseFumigationQuotation} from './fumigation-quotation.mjs';
import {parsePestQuotation,pestDiscount,alignPestTerms} from './pest-quotation.mjs';
import {commercialTotals,applicableRates,checkRate} from './sales-pricing.mjs';
import {emptySales,ensureSales,applySales,salesRecordVisible,migrateSalesCaptures} from './sales-domain.mjs';
import {ensureCRM,applyCRM,crmData} from './crm-domain.mjs';
import {migrateSalesRole} from './workspace-roles.mjs';
export const ROLES=['Admin','CRM Manager','CRM Executive','Sales'];
export const STAGES=['New','Contacted','Qualified','Handed off','Lost'];
export const FIELDS={customer:'Customer name',phone:'Phone',source:'Source'};
export const CAPS={intake:'Capture / review enquiries',create:'Create leads',edit:'Edit open CRM leads',salesEdit:'Edit Sales lead details',handoff:'Hand off to Sales',quote:'Create / edit quotations',approve:'Approve discounts above 10%',assign:'Reassign owner',reopen:'Reopen handed-off leads',users:'Manage users / roles',archive:'Archive / restore'};
// Keep stored audit history intact while using the current wording on screen.
export const activityText=value=>String(value||'')
 .replaceAll('Quotation sent (simulated)','Quotation marked sent')
 .replaceAll('Customer approval recorded (simulated)','Customer approval recorded')
 .replaceAll('current demo permissions','current permissions')
 .replaceAll('Select an active demo user.','Select an active user.')
 .replaceAll('Keep one Admin in the demo.','Keep one active Admin in the workspace.');
export const isBusinessActivity=event=>!/^Viewing role switched$/i.test(String(event.action||''));
export const day=(offset=0)=>{const date=new Date();date.setDate(date.getDate()+offset);return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(date)};
export const USERS=[{id:'admin',name:'Aditi Shah',role:'Admin',team:'West',active:true},{id:'cm',name:'Meera Desai',role:'CRM Manager',team:'West',active:true},{id:'ce',name:'Riya Patel',role:'CRM Executive',team:'West',active:true},{id:'ce2',name:'Arjun Mehta',role:'CRM Executive',team:'West',active:true},{id:'sm',name:'Vikram Rao',role:'Sales',team:'West',active:true},{id:'se',name:'Karan Shah',role:'Sales',team:'West',active:true},{id:'se2',name:'Neha Joshi',role:'Sales',team:'West',active:true},{id:'ce3',name:'Pooja Iyer',role:'CRM Executive',team:'South',active:true},{id:'se3',name:'Rahul Nair',role:'Sales',team:'South',active:true}];
const rows=[
 ['Shreeji Logistics Godown','Mahesh Patel','Godown',24000,'Warehouse fumigation','Referral',85000,'Contacted','ce','se',-2],
 ['Saffron Table Restaurants','Ananya Shah','Restaurant chain',18000,'Integrated pest management','Website',72000,'New','ce','se',-1],
 ['Patel Agro Exports','Nilesh Patel','Grain exporter',42000,'Export fumigation','Trade fair',145000,'Qualified','ce','se',0],
 ['Sanjivani Multispeciality Hospital','Dr. Kavita Desai','Hospital',32000,'Preventive pest control','Referral',96000,'Handed off','ce','se',1],
 ['Narmada Rice Mills','Suresh Parmar','Rice mill',56000,'Grain fumigation','Phone enquiry',180000,'Handed off','ce2','se',1],
 ['Bluebay Cold Storage','Prakash Shah','Cold storage',28000,'Rodent management','Website',65000,'Handed off','ce','se',2],
 ['Surya Food Processing','Deepa Trivedi','Food factory',48000,'Food-safe pest management','Marketing',125000,'Handed off','ce2','se2',3],
 ['Heritage Stay Hotels','Amit Bhat','Hotel',22000,'Integrated pest management','Referral',78000,'Contacted','ce2','se2',-3],
 ['Gujarat Cotton Warehousing','Bhavesh Solanki','Warehouse',65000,'Warehouse fumigation','Trade fair',210000,'New','ce2','se2',0],
 ['Greenfield International School','Priya Kapoor','School',16000,'Termite treatment','Website',54000,'Qualified','ce2','se2',1],
 ['Annapurna Grain Traders','Rajesh Shah','Grain depot',36000,'Grain fumigation','Referral',112000,'Lost','ce','se',-5],
 ['Lotus Retail Distribution','Sneha Vyas','Distribution centre',31000,'Rodent management','Marketing',88000,'Contacted','ce','se',0],
 ['Coastal Spice Exporters','Sanjay Menon','Grain exporter',38000,'Export fumigation','Trade fair',132000,'Handed off','ce3','se3',2],
 ['Malabar Supermarkets','Lakshmi Nair','Retail chain',26000,'Integrated pest management','Website',92000,'New','ce3','se3',-1],
 ['Royal Orchid Banquets','Harsh Modi','Banquet venue',14000,'Preventive pest control','Phone enquiry',45000,'Lost','ce2','se2',-4]
];
export function seed(){
 const permissions=Object.fromEntries(ROLES.map(role=>[role,Object.fromEntries(Object.keys(CAPS).map(cap=>[cap,({intake:['Admin','CRM Manager','CRM Executive'],create:['Admin','CRM Manager','CRM Executive'],edit:['Admin','CRM Manager','CRM Executive'],salesEdit:['Sales'],handoff:['Admin','CRM Manager','CRM Executive'],quote:['Sales'],approve:['Sales'],assign:['Admin','CRM Manager','Sales'],reopen:['Admin','CRM Manager'],users:['Admin'],archive:['Admin']}[cap]).includes(role)]))]));
 const leads=rows.map((r,i)=>({id:`L${1001+i}`,customer:r[0],onBehalf:'Company',company:r[0],contact:r[1],phone:`98${(51002000+i*1037)}`,siteType:r[2],area:r[3],service:r[4],source:r[5],value:r[6],stage:r[7],owner:r[8],salesOwner:r[9],followUp:day(r[10]),team:r[8]==='ce3'?'South':'West',address:`${i+12}, ${i>11&&i<14?'Industrial Estate, Kochi':'GIDC Industrial Estate, Ahmedabad'}`,notes:`Site assessment requested by ${r[1]}. Coordinate treatment around operating hours.`,deleted:false,handedAt:r[7]==='Handed off'?`${day(-3)}T10:30:00+05:30`:null,visit:r[7]==='Handed off'?`${day(i%3)}T11:00`:null,lostReason:r[7]==='Lost'?(i===10?'Customer postponed shipment':'Contract awarded to incumbent'):'',quote:null}));
 leads[1].area=''; // A realistic enquiry awaiting site measurements.
 leads[3].quote={amount:96000,discount:15,status:'Pending approval',expiry:day(5),scope:'Quarterly preventive treatment across hospital service areas.'};
 leads[4].quote={amount:180000,discount:8,status:'Awaiting customer',expiry:day(3),scope:'Pre-shipment fumigation for rice storage and dispatch bays.'};
 leads[5].quote={amount:65000,discount:5,status:'Draft',expiry:day(7),scope:'Rodent inspection, proofing recommendations and monitoring.'};
 leads[6].quote={amount:125000,discount:12,status:'Pending approval',expiry:day(4),scope:'Food processing zone treatment and follow-up inspection.'};
 leads[12].quote={amount:132000,discount:5,status:'Accepted',expiry:day(9),scope:'Export consignment fumigation.'};
 const audit=leads.slice(0,7).map((l,i)=>({id:`seed-${i}`,at:`${day(-i%3)}T09:${10+i}:00+05:30`,actor:USERS.find(u=>u.id===l.owner).name,role:'CRM Executive',action:l.handedAt?'Handed off to Sales':'Lead created',record:l.customer,recordId:l.id,team:l.team,detail:l.handedAt?`Ownership: ${USERS.find(u=>u.id===l.salesOwner).name}`:`Estimated value ₹${l.value.toLocaleString('en-IN')}`}));
 return {schema:2,users:structuredClone(USERS),permissions,leads,audit,enquiries:initialEnquiries(),orders:[],sales:emptySales(),focusCase:null,active:'ce',guide:{created:false,blocked:false,completed:false,handed:false,switched:false,id:null}};
}
export const current=s=>s.users.find(u=>u.id===s.active);
export const can=(s,u,cap)=>!!s.permissions[u.role]?.[cap];
export function visible(s,u,l){if(u.role==='Admin')return true;if(u.role==='CRM Executive')return l.owner===u.id;if(u.role==='CRM Manager')return l.team===u.team;if(u.role==='Sales')return l.stage==='Handed off'&&l.team===u.team;return false;}
export const handoffFields=()=>FIELDS;
export const missing=l=>Object.entries(handoffFields(l)).filter(([k])=>['area','quantity'].includes(k)?!(Number(l[k])>0):!String(l[k]||'').trim()).map(([,v])=>v);
export const net=l=>l.quote?commercialTotals(l.quote).total:0;
export function reason(s,u,cap,l,action=''){
 if(l?.example)return 'Demo records are read-only. Create a new record to test changes.';
 if(!can(s,u,cap))return ({intake:'Only CRM staff or Admin can capture and review enquiries',approve:'Only Sales can approve discounts above 10%',users:'Only Admin can manage users and permissions',reopen:'Only CRM Manager or Admin can reopen a handed-off lead',assign:'Owner reassignment is disabled for this role',quote:'Only Sales can create quotations',archive:'Only Admin can archive or restore records',create:'Only CRM roles or Admin can create leads',edit:'Only CRM roles or Admin can edit open leads',salesEdit:'Only Sales staff can update handed-off lead details',handoff:'Only CRM roles or Admin can hand off leads'}[cap])+' (current permissions).';
 if(!l)return '';
 if(!visible(s,u,l))return 'This record is outside your assigned records or team.';
 if(l.deleted&&cap!=='archive')return 'Restore this archived record first.';
 if(l.salesStage==='Lost'&&['quote','approve'].includes(cap))return 'This lead is closed as lost. Reopen its Sales stage before quoting.';
 if(cap==='salesEdit'&&(!u.role.startsWith('Sales')||l.stage!=='Handed off'))return 'Sales can update only handed-off leads assigned to them or their team.';
 if(cap==='salesEdit'&&l.quote?.status==='Accepted')return 'This lead is locked after customer acceptance. A CRM Manager or Admin must reopen it with a reason.';
 if(['edit','handoff'].includes(cap)&&l.stage==='Handed off')return 'Handed-off leads are locked. A CRM Manager or Admin must reopen them.';
 if(cap==='edit'&&!['New','Contacted'].includes(l.stage))return 'Qualified and lost leads are read-only. Reopen a handed-off lead through a manager.';
 if(cap==='handoff'&&l.stage==='Lost')return 'Lost leads cannot be handed off.';
 if(cap==='handoff'&&missing(l).length)return `Missing required fields: ${missing(l).join(', ')}.`;
 if(['quote','approve'].includes(cap)&&l.stage!=='Handed off')return 'Hand off this lead to Sales first.';
 if(cap==='quote'&&action==='accept'&&!['Awaiting customer','Negotiation'].includes(l.quote?.status))return 'Send the quotation to the customer before recording approval.';
 if(cap==='quote'&&['send','accept'].includes(action)&&l.quote?.expiry<day())return 'This quotation has expired. Create a revision before proceeding.';
 if(cap==='quote'&&!['visit','accept'].includes(action)&&['Accepted','Awaiting customer','Negotiation','Rejected'].includes(l.quote?.status))return 'This quotation is locked after being sent to the customer.';
 if(cap==='approve'&&l.quote?.status!=='Pending approval')return 'No discount approval is pending for this quotation.';
 if(cap==='reopen'&&l.stage!=='Handed off')return 'Only handed-off leads can be reopened.';
 return '';
}
const log=(s,u,action,l,detail='',metadata={})=>s.audit.unshift({id:crypto.randomUUID(),at:new Date().toISOString(),actor:u.name,role:u.role,action,record:l?.customer||'Workspace',recordId:l?.id||null,team:l?.team||u.team,detail,...metadata});
export function apply(state,action,p={}){
 const s=structuredClone(state),u=current(s),l=s.leads.find(x=>x.id===p.id);const deny=msg=>{log(s,u,'Blocked: '+action,l,msg);return {state:s,error:msg}};
 if(action.startsWith('sales')&&action!=='salesEdit')return applySales(s,u,action,p,{can,log,day});
 if(action.startsWith('crm'))return applyCRM(s,u,action,p,{can,log,day});
 if(action==='focus'){s.focusCase=p.caseId===MORBI_CASE?MORBI_CASE:null;return {state:s};}
 if(action.startsWith('enquiry'))return applyEnquiry(s,u,action,p);
 if(action==='switch'){const target=s.users.find(x=>x.id===p.userId&&x.active);if(!target)return deny('Select an active user.');s.active=target.id;if(s.guide.handed&&target.id===s.leads.find(x=>x.id===s.guide.id)?.salesOwner)s.guide.switched=true;return {state:s};}
 const cap=({create:'create',edit:'edit',source:u.role.startsWith('Sales')?'salesEdit':'edit',salesEdit:'salesEdit',qualify:'edit',handoff:'handoff',quote:'quote',approve:'approve',assign:'assign',reopen:'reopen',archive:'archive',permission:'users',user:'users',visit:'quote',send:'quote',accept:'quote',lost:'edit'}[action]);
 if(!cap)return deny('Unknown action.');
 if(!['create','permission','user'].includes(action)&&!l)return deny('Record not found.');
 const blocked=reason(s,u,cap,l,action);if(blocked)return deny(blocked);
 if(['create','edit','salesEdit'].includes(action)){
  if(p.leadType!==undefined&&!String(p.leadType).trim())return deny('Select or enter a lead type.');
  if(p.source!==undefined&&!String(p.source).trim())return deny('Select or enter a lead source.');
 }
 if(action==='create'){
  if(!p.customer?.trim())return deny('Customer name is required.');
  if(p.customerId&&!crmData(s,u).accounts.some(a=>a.id===p.customerId))return deny('Select a customer within your assigned records.');
  if(p.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))return deny('Enter a valid email address or leave it empty.');
  if(p.followUp&&(!/^\d{4}-\d{2}-\d{2}$/.test(p.followUp)||!Number.isFinite(Date.parse(p.followUp))||new Date(p.followUp).toISOString().slice(0,10)!==p.followUp))return deny('Enter a valid next follow-up date.');
  if(p.onBehalf!==undefined&&!CUSTOMER_TYPES.includes(p.onBehalf))return deny('Select Individual or Company.');
  const lead={id:crypto.randomUUID(),createdAt:new Date().toISOString(),customerId:p.customerId||null,customer:p.customer.trim(),onBehalf:p.onBehalf||null,company:p.onBehalf==='Company'?p.customer.trim():'',contact:p.contact||'',salutation:String(p.salutation||'').trim(),phone:p.phone||'',email:p.email||'',city:p.city||'',businessCategory:p.businessCategory||'',potentialVolume:p.potentialVolume||'',siteType:p.siteType||'',area:p.area||'',...serviceValues({},p),source:p.source?.trim()||'',leadType:p.leadType?.trim()||'',remarks:p.remarks?.trim()||'',value:Number(p.value)||0,address:p.address||'',notes:p.notes||'',followUp:p.followUp||day(),owner:u.id,salesOwner:'se',team:u.team,stage:'New',deleted:false,quote:null};s.leads.unshift(lead);s.guide={created:true,blocked:false,completed:false,handed:false,switched:false,id:lead.id};log(s,u,'Lead created',lead,`Estimated value ₹${lead.value}`);return {state:s,id:lead.id};
 }
 if(action==='permission'){if(!ROLES.includes(p.role)||!Object.hasOwn(CAPS,p.cap))return deny('Unknown permission.');s.permissions[p.role][p.cap]=!!p.enabled;log(s,u,'Permission changed',null,`${p.role}: ${CAPS[p.cap]} ${p.enabled?'enabled':'disabled'}`);}
 else if(action==='user'){const target=s.users.find(x=>x.id===p.userId);if(!target||!ROLES.includes(p.role))return deny('Choose a valid user and role.');if(target.role==='Admin'&&p.role!=='Admin'&&!s.users.some(x=>x.id!==target.id&&x.role==='Admin'&&x.active))return deny('Keep one active Admin in the workspace.');target.role=p.role;log(s,u,'User role changed',null,`${target.name}: ${p.role}`);}
 else if(action==='edit'){const before={source:l.source,leadType:l.leadType,remarks:l.remarks,service:l.service,serviceVariant:l.serviceVariant};if(p.onBehalf!==undefined&&!CUSTOMER_TYPES.includes(p.onBehalf))return deny('Select Individual or Company.');if(p.stage!==undefined&&!['New','Contacted'].includes(p.stage))return deny('Use validated actions for qualification, handoff or loss.');if(!p.customer?.trim())return deny('Customer name is required.');for(const k of ['customer','contact','salutation','phone','email','siteType','area','quantity','service','serviceVariant','source','leadType','remarks','value','address','notes','followUp','stage','onBehalf'])if(p[k]!==undefined)l[k]=['source','leadType','remarks'].includes(k)?String(p[k]).trim():p[k];Object.assign(l,serviceValues(before,p));l.value=Number(l.value)||0;if(l.onBehalf==='Company')l.company=l.customer;else if(l.onBehalf==='Individual')l.company='';if(l.id===s.guide.id&&!missing(l).length)s.guide.completed=true;const enquiry=s.enquiries.find(e=>e.id===l.enquiryId||e.leadId===l.id);if(enquiry){if(p.source!==undefined)enquiry.source=l.source;if(p.leadType!==undefined)enquiry.leadType=l.leadType;Object.assign(enquiry,serviceValues(l));}const changes=Object.keys(before).filter(key=>p[key]!==undefined&&String(before[key]??'')!==String(l[key]??'')).map(key=>`${key}: ${before[key]||'Not captured'} -> ${l[key]||'Cleared'}`);log(s,u,'Lead updated',l,'Contact and site requirements saved.'+(p.onBehalf?' Customer type: '+p.onBehalf+'.':'')+(changes.length?' '+changes.join('; '):''));}
 else if(action==='salesEdit'){
  if(!p.customer?.trim()||!p.phone?.trim())return deny('Customer name and mobile number are required.');
  if(p.onBehalf!==undefined&&!CUSTOMER_TYPES.includes(p.onBehalf))return deny('Select Individual or Company.');
  if(p.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))return deny('Enter a valid email address or leave it empty.');
  if(p.pincode&&!/^\d{6}$/.test(p.pincode))return deny('Enter a six-digit pincode.');
  if(p.quantity&&(!Number.isInteger(Number(p.quantity))||Number(p.quantity)<1))return deny('Enter a positive whole number of containers.');
  if(p.area&&(!(Number(p.area)>0)||!Number.isFinite(Number(p.area))))return deny('Enter a positive site area.');
  if(p.value&&(!(Number(p.value)>=0)||!Number.isFinite(Number(p.value))))return deny('Enter a valid estimated value.');
  const fields=['customer','onBehalf','contact','phone','email','salutation','gender','address','locality','city','region','pincode','siteType','area','quantity','service','serviceVariant','value','notes','visitNotes','followUp','source','leadType','remarks','billingAddress','gstin','businessCategory','commodity','containerType','location','country','shipmentType','requiredDate','vessel','containerNumbers','packing','booking','certification','specialRequirements'];
  const before=Object.fromEntries(fields.map(key=>[key,l[key]??'']));
  for(const key of fields)if(p[key]!==undefined)l[key]=String(p[key]).trim();
  Object.assign(l,serviceValues(before,p));l.value=Number(l.value)||0;l.company=l.onBehalf==='Company'?l.customer:'';
  const enquiry=s.enquiries.find(e=>e.id===l.enquiryId||e.leadId===l.id);
  if(enquiry)Object.assign(enquiry,{person:l.contact||l.customer,onBehalf:l.onBehalf,company:l.company,phone:l.phone,email:l.email||'',address:l.address||'',source:l.source,leadType:l.leadType,...serviceValues(l)});
  const changes=fields.filter(key=>String(before[key])!==String(l[key]??'')).map(key=>`${key}: ${before[key]||'Not captured'} → ${l[key]||'Cleared'}`);
  log(s,u,'Sales lead details updated',l,changes.join('; ')||'No fields changed.');
 }
 else if(action==='source'){
  const source=String(p.source||'').trim();if(!source)return deny('Select or enter a lead source.');
  if(source!==l.source){const previous=l.source;l.source=source;const enquiry=s.enquiries.find(e=>e.id===l.enquiryId||e.leadId===l.id);if(enquiry)enquiry.source=source;log(s,u,'Lead source updated',l,`${previous||'Not captured'} -> ${source}`);}
 }
 else if(action==='qualify'){if(missing(l).length)return deny('Complete required fields before qualification: '+missing(l).join(', '));l.stage='Qualified';log(s,u,'Lead qualified',l);}
 else if(action==='handoff'){const owner=s.users.find(x=>x.id===p.salesOwner&&x.active&&x.role==='Sales'&&x.team===l.team);if(!owner)return deny('Assign an active salesperson in this lead’s team.');l.stage='Handed off';l.salesOwner=owner.id;l.handedAt=new Date().toISOString();if(l.id===s.guide.id)s.guide.handed=true;log(s,u,'Handed off to Sales',l,`Ownership transferred to ${owner.name}; CRM editing locked.`,{assignment:{department:'Sales',fromId:l.owner,fromName:s.users.find(person=>person.id===l.owner)?.name||'Unassigned',toId:owner.id,toName:owner.name}});}
 else if(action==='reopen'){if(!p.reason?.trim())return deny('A written reason is required to reopen.');l.stage='Contacted';l.handedAt=null;l.quote=null;l.visit=null;for(const order of s.orders||[])if(order.leadId===l.id&&order.status!=='Withdrawn'){order.status='Withdrawn';order.withdrawalReason=p.reason;}l.orderId=null;log(s,u,'Lead reopened',l,p.reason+' Previous quotation and service order withdrawn; prior events retained in audit.');}
 else if(action==='assign'){if(!p.reason?.trim())return deny('A reassignment reason is required.');const owner=s.users.find(x=>x.id===p.owner&&x.active&&x.team===l.team&&(l.stage==='Handed off'?x.role.startsWith('Sales'):x.role.startsWith('CRM')));if(!owner)return deny('Select an owner in this record’s department and team.');const key=l.stage==='Handed off'?'salesOwner':'owner',previous=s.users.find(person=>person.id===l[key]),department=key==='salesOwner'?'Sales':'CRM';if(owner.id===l[key])return deny('Choose a different owner.');l[key]=owner.id;if(key==='salesOwner'){const enquiry=s.enquiries.find(e=>e.id===l.enquiryId);if(enquiry?.department==='Sales')enquiry.salesOwner=owner.id;}log(s,u,'Owner reassigned',l,`${department}: ${previous?.name||'Unassigned'} -> ${owner.name}. Reason: ${p.reason.trim()}`,{assignment:{department,fromId:previous?.id||null,fromName:previous?.name||'Unassigned',toId:owner.id,toName:owner.name}});}
 else if(action==='archive'){if(!p.reason?.trim())return deny('Enter an archive or restore reason.');l.deleted=!l.deleted;log(s,u,l.deleted?'Lead archived':'Lead restored',l,p.reason);}
 else if(action==='lost'){if(!p.reason?.trim())return deny('Enter the lost reason.');l.stage='Lost';l.lostReason=p.reason;l.lostAt=new Date().toISOString();log(s,u,'Lead marked lost',l,p.reason);}
 else if(action==='visit'){if(!p.visit)return deny('Select a visit date and time.');l.visit=p.visit;l.visitNotes=p.notes||'';log(s,u,'Visit scheduled',l,p.visit);}
 else if(action==='quote'){
  let amount=Number(p.amount),fumigation,pest,discount=Number(p.discount),discountDetails;
  if(p.pestQuotation!==undefined){
   if(p.fumigationQuotation!==undefined)return deny('Select one quotation format at a time.');
   const parsed=parsePestQuotation(p.pestQuotation);if(parsed.error)return deny(parsed.error);pest=parsed.draft;amount=parsed.amount;
   if(p.discountMode!==undefined){discountDetails=pestDiscount(amount,p.discountMode,p.discountValue);if(discountDetails.error)return deny(discountDetails.error);discount=discountDetails.percent;}
  }
  if(p.fumigationQuotation!==undefined){
   if(!isFumigation(serviceValues(l,p)))return deny('The Fumigation format is only available for fumigation services.');
   const parsed=parseFumigationQuotation(p.fumigationQuotation);if(parsed.error)return deny(parsed.error);fumigation=parsed.draft;amount=parsed.amount;
   if(!String(p.address??l.address??'').trim())return deny('Enter the service address for this quotation.');
  }
  const selection=serviceValues(l,p),rates=applicableRates(s,l,selection),customerRates=rates.filter(r=>r.customerId===l.customerId&&r.customerId);
  if(pest){
   for(const line of pest.treatments){
    if(customerRates.length&&!customerRates.some(rate=>rate.id===line.rateId))return deny('Use the approved customer-specific rate on each treatment.');
    if(line.rateId){const error=checkRate(rates,line.rateId,line.quantity,line.rate,line.unit);if(error)return deny(error);}
   }
  }else if(!fumigation){
   if(customerRates.length&&!customerRates.some(r=>r.id===p.rateId))return deny('Use the approved customer-specific rate for this service.');
   if(p.rateId){const rate=rates.find(r=>r.id===p.rateId),quantity=Number(p.pricingQuantity);const error=checkRate(rates,p.rateId,quantity,rate?.rate);if(error)return deny(error);if(Math.abs(amount-rate.rate*quantity)>.01)return deny('Quotation amount must match quantity multiplied by the approved rate.');}
  }else for(const line of fumigation.lines){
   if(customerRates.length&&!customerRates.some(r=>r.id===line.rateId))return deny('Use the approved customer-specific rate on each fumigation line.');
   if(line.rateId){const error=checkRate(rates,line.rateId,line.quantity,line.rate,line.ratePer);if(error)return deny(error);}
  }
  const chosen=!pest&&p.rateId?rates.find(r=>r.id===p.rateId):null;
  const lineTaxes=[...new Set((pest?.treatments||fumigation?.lines||[]).map(line=>rates.find(rate=>rate.id===line.rateId)?.tax).filter(value=>value!==null&&value!==undefined))];
  if(lineTaxes.length>1)return deny('This quotation uses rates with different tax percentages. Separate them into quotations with one configured tax rate each.');
  const taxInput=chosen?.tax??lineTaxes[0]??p.taxPercent;
  const taxPercent=taxInput===''||taxInput===undefined?null:Number(taxInput),extraCharges=Number(p.extraCharges||0),advance=Number(p.advance||0);
  if(taxPercent!==null&&(!Number.isFinite(taxPercent)||taxPercent<0||taxPercent>100)||!Number.isFinite(extraCharges)||extraCharges<0||!Number.isFinite(advance)||advance<0||advance>100)return deny('Enter a configured tax from 0–100%, non-negative additional charges and an advance percentage from 0–100.');
  if(!(amount>0)||!Number.isFinite(amount)||!Number.isFinite(discount)||discount<0||discount>100||!p.scope?.trim()||!/^\d{4}-\d{2}-\d{2}$/.test(p.expiry||'')||!Number.isFinite(Date.parse(p.expiry))||new Date(p.expiry).toISOString().slice(0,10)!==p.expiry||p.expiry<day())return deny('Enter amount, scope, discount from 0–100%, and a valid future expiry date.');if(p.quantity!==undefined&&p.quantity!==''&&(!Number.isInteger(Number(p.quantity))||Number(p.quantity)<1))return deny('Enter a positive whole number of containers.');
  if(p.service!==undefined||p.serviceVariant!==undefined){Object.assign(l,serviceValues(l,p));if(l.siteType==='Container'&&!isContainerService(l)){l.siteType='Other';l.quantity='';}const enquiry=s.enquiries.find(e=>e.id===l.enquiryId||e.leadId===l.id);if(enquiry)Object.assign(enquiry,serviceValues(l));}if(p.address!==undefined)l.address=String(p.address).trim();if(p.quantity!==undefined&&p.quantity!==''){l.quantity=Number(p.quantity);l.siteType='Container';}
  if(pest)pest=alignPestTerms(pest,{taxPercent,advance,paymentTerms:String(p.paymentTerms||'').trim()});
  const document={...(fumigation?{fumigation}:{}),...(pest?{pest}:{}),number:l.quote?.number||`${fumigation?'FQ':'QT'}-${String(s.audit.filter(event=>event.action==='Quotation saved').length+1).padStart(4,'0')}`,issuedOn:l.quote?.issuedOn||day(),revision:l.quote?.revision||1,recipient:pest?{customer:pest.customer,contact:pest.contact,phone:pest.phone,email:pest.email,address:pest.serviceAddress,onBehalf:l.onBehalf}:{customer:l.customer,contact:l.contact,phone:l.phone,email:l.email||'',address:l.address,onBehalf:l.onBehalf}};
  if(l.quote){l.quoteHistory??=[];l.quoteHistory.unshift({quote:structuredClone(l.quote),at:new Date().toISOString(),by:u.name,reason:'Quotation updated'});}
  l.quote={amount,discount,...(discountDetails?{discountMode:discountDetails.mode,discountValue:discountDetails.value}:{}),scope:p.scope.trim(),expiry:p.expiry,status:discount>10?'Pending approval':'Draft',...document,taxPercent,extraCharges,advance,paymentTerms:String(p.paymentTerms||'').trim(),rateId:chosen?.id||null,pricingQuantity:chosen?Number(p.pricingQuantity):null,approvedRate:chosen?structuredClone(chosen):null};log(s,u,'Quotation saved',l,`₹${net(l).toLocaleString('en-IN')} after ${discount}% discount; ${l.quote.status}`);}
 else if(action==='approve'){l.quote.status='Draft';l.quote.approvedBy=u.name;log(s,u,'Discount approved',l,`${l.quote.discount}% approved by ${u.name}`);}
 else if(action==='send'){if(l.quote?.status!=='Draft')return deny('Only a draft with all required approvals can be sent.');l.quote.status='Awaiting customer';log(s,u,'Quotation marked sent',l);}
 else if(action==='accept'){
  l.quote.status='Accepted';l.quote.acceptedAt=new Date().toISOString();log(s,u,'Customer approval recorded',l);
  s.orders??=[];const acceptedRecipient=l.quote.pest?l.quote.recipient:l;const order={id:crypto.randomUUID(),number:`SO-${String(s.orders.length+1).padStart(4,'0')}`,leadId:l.id,enquiryId:l.enquiryId||null,caseId:l.caseId||null,customer:acceptedRecipient.customer,onBehalf:l.onBehalf||null,company:l.company||'',contact:acceptedRecipient.contact,phone:acceptedRecipient.phone,email:acceptedRecipient.email||'',address:acceptedRecipient.address,...serviceValues(l),customerId:l.customerId||null,billingAddress:l.quote.pest?.officeAddress||l.billingAddress||l.address,paymentTerms:l.quote.paymentTerms||'',requiredDate:l.requiredDate||'',instructions:l.specialRequirements||'',attachments:structuredClone(l.attachments||[]),quantity:Number(l.quantity)||null,unit:isContainerService(l)||l.siteType==='Container'?'containers':'site',value:net(l),scope:l.quote.scope,quotation:structuredClone(l.quote),team:l.team,salesOwner:l.salesOwner,createdAt:new Date().toISOString(),status:'Awaiting Operations'};s.orders.push(order);l.orderId=order.id;log(s,u,'Service order transferred to Operations',l,`${order.number} · ${order.quantity?`${order.quantity} ${order.unit}`:order.service} · ${order.address}`);
 }
 return {state:s,id:l?.id};
}
export function checkHandoff(state,id){const s=structuredClone(state),u=current(s),l=s.leads.find(x=>x.id===id);const message=reason(s,u,'handoff',l);log(s,u,message?'Handoff validation blocked':'Handoff validation passed',l,message||'All mandatory fields are present.');if(message&&id===s.guide.id)s.guide.blocked=true;return {state:s,error:message};}

export const MORBI_CASE='morbi-container';
export function initialEnquiries(){return [
 {id:'ENQ-MORBI-001',caseId:MORBI_CASE,person:'Hitesh Patel',phone:'9825116042',email:'hitesh@patelagro.example',address:'Export packing yard, Morbi, Gujarat',onBehalf:'Company',company:'Patel Agro Exports',source:'Phone call',message:'Requires container fumigation for 20 export containers at the Morbi packing yard.',owner:'ce',team:'West',capturedBy:'ce',receivedAt:new Date().toISOString(),status:'New',temperature:'Warm',followUp:day(),reviews:[],leadId:null},
 {id:'ENQ-WEBSITE-001',caseId:null,person:'Jignesh Shah',phone:'9825207816',email:'jignesh@saurashtraagro.example',address:'Marketing yard, Rajkot, Gujarat',onBehalf:'Company',company:'Saurashtra Agro Exports',source:'Website',message:'Please call regarding fumigation for an upcoming shipment.',owner:'ce',team:'West',capturedBy:null,receivedAt:new Date().toISOString(),status:'New',temperature:'Warm',followUp:day(),reviews:[],leadId:null}
];}

// Add the intake module to saved browser workspaces without discarding records.
export function migrateWorkspace(value){
 if(!value||![1,2].includes(value.schema)||!Array.isArray(value.users)||!Array.isArray(value.leads)||!value.permissions||!value.guide||!Array.isArray(value.audit)||!value.users.some(u=>u.id===value.active))return seed();
 const state=structuredClone(value);
 migrateSalesRole(state);
 state.enquiries??=initialEnquiries();state.orders??=[];ensureSales(state);ensureCRM(state);migrateSalesCaptures(state);
 state.focusCase=null;
 for(const role of ROLES){state.permissions[role]??={};state.permissions[role].intake??=['Admin','CRM Manager','CRM Executive'].includes(role);state.permissions[role].salesEdit??=['Sales'].includes(role);}
 // Recover the explicit choice from linked intake records and known original seed records.
 // Unlinked custom records remain unrecorded rather than guessing from their names.
 for(const lead of state.leads){
  if(CUSTOMER_TYPES.includes(lead.onBehalf)){if(lead.onBehalf==='Company'&&!lead.company)lead.company=lead.customer;continue;}
  const enquiry=state.enquiries.find(record=>record.id===lead.enquiryId||record.leadId===lead.id);
  const original=rows.find((row,index)=>lead.id===`L${1001+index}`&&lead.customer===row[0]&&lead.contact===row[1]);
  const type=enquiry?customerType(enquiry):original?'Company':customerType(lead);
  if(CUSTOMER_TYPES.includes(type)){lead.onBehalf=type;lead.company=type==='Company'?(enquiry?.company||lead.company||lead.customer):'';}
 }
 state.schema=2;return state;
}
export const visibleEnquiry=(s,u,e)=>u.role==='Admin'||u.role.startsWith('Sales')&&(e.department==='Sales'&&salesRecordVisible(u,e)||!!e.leadId&&s.leads.some(l=>l.id===e.leadId&&visible(s,u,l)))||e.department!=='Sales'&&(u.role==='CRM Manager'&&e.team===u.team||u.role==='CRM Executive'&&e.owner===u.id);
export function enquiryReason(s,u,e){
 if(e?.example)return 'Demo records are read-only. Open the linked lead to inspect the example.';
 if(!can(s,u,'intake'))return 'Only CRM staff or Admin can capture and review enquiries.';
 if(e&&!visibleEnquiry(s,u,e))return 'This enquiry is outside your assigned records or team.';
 if(e?.department==='Sales')return 'Open the linked Sales lead to update this requirement.';
 if(e?.leadId)return 'This enquiry has already become a lead. Open the linked lead to continue.';
 return '';
}
function applyEnquiry(s,u,action,p){
 let e=s.enquiries.find(x=>x.id===p.id);
 const label=()=>e?{...e,customer:e.company||e.person}:null;
 const deny=message=>{log(s,u,'Enquiry action blocked',label(),message);return {state:s,error:message}};
 const blocked=enquiryReason(s,u,e);if(blocked)return deny(blocked);
 if(action!=='enquiryCreate'&&!e)return deny('Enquiry not found.');
 if(action==='enquiryCreate'||action==='enquiryEdit'){
  if(!p.person?.trim()||!p.phone?.trim())return deny('Person name and phone number are required.');
  if(p.onBehalf==='Company'&&!p.company?.trim())return deny('Enter the company this person represents.');
  if(p.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p.email))return deny('Enter a valid email address or leave it empty.');
  if(!String(p.address??e?.address??'').trim())return deny('Address is required.');
  if(p.leadType!==undefined&&!String(p.leadType).trim())return deny('Select or enter an enquiry type.');
  const values=Object.fromEntries(['person','phone','email','address','source','message','onBehalf','company'].map(key=>[key,String(p[key]||'').trim()]));
  values.address=String(p.address??e?.address??'').trim();values.leadType=String(p.leadType??e?.leadType??'ENQUIRY').trim();
  Object.assign(values,serviceValues(e,p));
  if(values.onBehalf!=='Company'){values.onBehalf='Individual';values.company='';}
  if(!values.source)return deny('Select where the enquiry came from.');
  if(!e){e={id:crypto.randomUUID(),caseId:null,owner:u.id,team:u.team,capturedBy:u.id,receivedAt:new Date().toISOString(),status:'New',temperature:'Warm',followUp:day(),reviews:[],leadId:null};s.enquiries.unshift(e);s.focusCase=null;}
  const previousService=serviceLabel(e||{}),previousType=e?.leadType;Object.assign(e,values);log(s,u,action==='enquiryCreate'?'Enquiry captured':'Enquiry updated',label(),`${e.source} · ${e.onBehalf==='Company'?e.company:'Individual'}; Type: ${previousType&&previousType!==e.leadType?previousType+' -> ':''}${e.leadType}${serviceLabel(e)!==previousService?'; Service: '+(previousService||'Not captured')+' -> '+(serviceLabel(e)||'Cleared'):''}`);
 }else if(action==='enquiryReview'){
  if(!['Send to Sales','Create lead','Follow up','Not a lead','Close enquiry'].includes(p.outcome))return deny('Choose how this enquiry should proceed.');
  if(['Not a lead','Close enquiry'].includes(p.outcome)&&!p.reason?.trim())return deny('A reason is required to close an enquiry.');
  if(p.outcome==='Follow up'&&(!/^\d{4}-\d{2}-\d{2}$/.test(p.followUp||'')||p.followUp<day()))return deny('Choose a follow-up date today or later.');
  if(['Create lead','Send to Sales'].includes(p.outcome)&&!can(s,u,'create'))return deny('Your role cannot create leads.');
  const direct=p.outcome==='Send to Sales';
  const salesperson=direct?s.users.find(person=>person.id===p.salesOwner&&person.active&&person.role==='Sales'&&person.team===e.team):null;
  if(direct&&!can(s,u,'handoff'))return deny('Your role cannot hand off to Sales.');
  if(direct&&!salesperson)return deny('Select an active salesperson in the same team as this enquiry.');
  if(direct&&(!e.person?.trim()||!e.phone?.trim()||!e.address?.trim()||!e.source?.trim()||(e.onBehalf==='Company'&&!e.company?.trim())))return deny('Complete the contact name, phone, address, source and company if applicable.');
  const temperature=['Hot','Warm','Cold'].includes(p.temperature)?p.temperature:'Warm';
  e.temperature=temperature;e.lastReviewedAt=new Date().toISOString();
  e.reviews.unshift({at:e.lastReviewedAt,actor:u.name,outcome:p.outcome,temperature,note:p.reason||'',followUp:p.outcome==='Follow up'?p.followUp:null});
  if(['Create lead','Send to Sales'].includes(p.outcome)){
   const lead={id:crypto.randomUUID(),enquiryId:e.id,customerId:e.customerId||null,caseId:e.caseId,customer:e.onBehalf==='Company'?e.company:e.person,onBehalf:e.onBehalf,company:e.onBehalf==='Company'?e.company:'',contact:e.person,phone:e.phone,email:e.email,address:e.address,source:e.source,leadType:e.leadType||'ENQUIRY',notes:e.message,owner:e.owner,team:e.team,salesOwner:s.users.find(x=>x.active&&x.role==='Sales'&&x.team===e.team)?.id||'',stage:'New',siteType:'',area:'',quantity:'',...serviceValues(e),value:0,temperature,followUp:day(),deleted:false,createdAt:new Date().toISOString(),quote:null};
   if(direct){lead.stage='Handed off';lead.salesOwner=salesperson.id;lead.handedAt=new Date().toISOString();}
   s.leads.unshift(lead);e.leadId=lead.id;e.status='Converted';e.followUp=null;log(s,u,'Enquiry converted to lead',label(),`${temperature} interest · ${lead.customer}`);log(s,u,'Lead created from enquiry',lead,`Original contact and source retained from ${e.id}.`);if(direct)log(s,u,'Handed off to Sales',lead,`Confirmed by ${u.name}; assigned directly to ${salesperson.name}. CRM editing locked.`,{assignment:{department:'Sales',fromId:lead.owner,fromName:s.users.find(person=>person.id===lead.owner)?.name||'Unassigned',toId:salesperson.id,toName:salesperson.name}});return {state:s,id:lead.id,enquiryId:e.id};
  }
  if(p.outcome==='Follow up'){e.status='Follow-up';e.followUp=p.followUp;e.closedReason=null;log(s,u,'Enquiry follow-up scheduled',label(),`${temperature} interest · ${p.followUp} · ${p.reason||'Requirement still being discussed.'}`);}
  else {e.status='Closed';e.followUp=null;e.closedReason=p.reason;e.closedAs=p.outcome;log(s,u,p.outcome==='Not a lead'?'Closed as not a lead':'Enquiry closed',label(),p.reason);}
 }else return deny('Unknown enquiry action.');
 return {state:s,id:e.id};
}
