import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,current,migrateWorkspace,visibleEnquiry,day,net} from './workspace-model.mjs';
import {navigationFor,startPage} from './workspace-navigation.mjs';
import {SALES_NAV,salesData,opportunityStage,salesProgressStage} from './sales-domain.mjs';
import {crmData} from './crm-domain.mjs';
import {commercialTotals,applicableRates} from './sales-pricing.mjs';
import {createFumigationDraft} from './fumigation-quotation.mjs';
const sales=()=>({...seed(),active:'se'});
const validEnquiry={person:'Rahul Shah',company:'ABC Exports',onBehalf:'Company',phone:'9876543210',email:'rahul@example.com',address:'Mundra packing yard',billingAddress:'Ahmedabad',source:'GOOGLE',service:'Fumigation',serviceVariant:'40 Feet',commodity:'Rice',quantity:'25',country:'Australia',containerType:'40 FT',requiredDate:day(2),value:'65000',probability:'70',salesOwner:'se'};
function run(s,action,p){const result=apply(s,action,p);assert.equal(result.error,undefined,result.error);return result;}
function opportunity(){let s=sales();let r=run(s,'salesEnquirySave',validEnquiry);s=r.state;r=run(s,'salesConvert',{id:r.id});return {state:r.state,id:r.id};}
test('Sales has one lead workflow and dedicated Sales destinations; CRM and Admin retain their workflows',()=>{
 const s=seed();for(const role of ['se','sm']){const u=s.users.find(u=>u.id===role);assert.deepEqual(navigationFor(s,u),SALES_NAV.map(([id,label])=>[id,label]));assert.equal(startPage(s,u),'Overview');}
 assert.equal(navigationFor(s,s.users[0])[1][0],'CRM');assert.equal(startPage(s,current(s)),'Leads');
});
test('Sales migration adds collections without resetting saved records or explicit permissions',()=>{
 const s=sales();delete s.sales;s.permissions['Sales'].salesEdit=false;const before=structuredClone(s.leads);const next=migrateWorkspace(s);assert.deepEqual(next.leads,before);assert.equal(next.permissions['Sales'].salesEdit,false);assert.deepEqual(next.sales.customers,[]);
});
test('Sales enquiries validate input, enforce owner/team scope and convert exactly once with all requirements',()=>{
 let s=sales();assert.match(apply(s,'salesEnquirySave',{...validEnquiry,address:''}).error,/required/);assert.match(apply(s,'salesEnquirySave',{...validEnquiry,salesOwner:'se3'}).error,/salesperson/);assert.match(apply(s,'salesEnquirySave',{...validEnquiry,probability:'101'}).error,/probability/);
 let r=run(s,'salesEnquirySave',validEnquiry);s=r.state;const enquiryId=r.id;assert.equal(s.leads.length,15);assert.equal(visibleEnquiry(s,current(s),s.enquiries[0]),true);
 assert.equal(salesData(s,s.users.find(u=>u.id==='se3')).enquiries.length,0);assert.equal(salesData(s,s.users.find(u=>u.id==='sm')).enquiries.length,1);assert.equal(visibleEnquiry(s,s.users.find(u=>u.id==='ce'),s.enquiries[0]),false);
 r=run(s,'salesConvert',{id:enquiryId});s=r.state;const lead=s.leads.find(l=>l.id===r.id);assert.equal(lead.commodity,'Rice');assert.equal(lead.quantity,25);assert.equal(lead.country,'Australia');assert.equal(lead.billingAddress,'Ahmedabad');assert.equal(lead.stage,'Handed off');assert.equal(lead.enquiryId,enquiryId);assert.equal(lead.salesOwner,'se');
 const twice=run(s,'salesConvert',{id:enquiryId});assert.equal(twice.id,lead.id);assert.equal(twice.state.leads.length,16);assert.match(apply(s,'salesEnquirySave',{...validEnquiry,id:enquiryId}).error,/linked opportunity/);
});
test('pipeline changes preserve the CRM handoff, restrict ownership and require actual quotation acceptance for Won',()=>{
 let {state:s,id}=opportunity();const p={id,opportunityName:'Recurring exporter',salesStage:'Negotiation',salesOwner:'se',value:200000,probability:80,closeDate:day(8),nextAction:'Discuss monthly volumes',recurring:'200 containers monthly'};
 assert.match(apply(s,'salesOpportunitySave',{...p,salesStage:'Won'}).error,/acceptance/);assert.match(apply(s,'salesOpportunitySave',{...p,salesStage:'Lost',lostReason:''}).error,/reason/);assert.match(apply(s,'salesOpportunitySave',{...p,salesOwner:'se3'}).error,/team/);
 s=run(s,'salesOpportunitySave',p).state;assert.equal(s.leads[0].stage,'Handed off');assert.equal(opportunityStage(s.leads[0]),'Negotiation');assert.equal(s.leads[0].recurring,p.recurring);
});
test('reassigning an opportunity transfers linked enquiry access and records both owners',()=>{
 let {state:s,id}=opportunity();s.active='sm';const r=run(s,'salesOpportunitySave',{id,opportunityName:'Reassigned enquiry',salesStage:'Contacted',salesOwner:'se2',value:65000,probability:70});s=r.state;
 const first=s.users.find(u=>u.id==='se'),second=s.users.find(u=>u.id==='se2');assert.equal(salesData(s,first).leads.some(l=>l.id===id),true);assert.equal(salesData(s,first).enquiries.some(e=>e.leadId===id),true);assert.equal(salesData(s,second).enquiries.some(e=>e.leadId===id),true);const event=s.audit.find(e=>e.action==='Owner reassigned'&&e.recordId===id);assert.equal(event.assignment.fromId,'se');assert.equal(event.assignment.toId,'se2');
});
test('Sales tasks are scoped, validated, completable and do not send messages',()=>{
 let {state:s,id}=opportunity();let r=run(s,'salesActivitySave',{title:'Discuss shipment',type:'WhatsApp',salesOwner:'se',recordId:id,due:day(),notes:'Customer requested a callback'});s=r.state;assert.equal(s.sales.activities[0].status,'Pending');assert.equal(salesData(s,s.users.find(u=>u.id==='se3')).activities.length,0);
 s=run(s,'salesActivityComplete',{id:r.id}).state;assert.equal(s.sales.activities[0].status,'Done');assert.ok(s.sales.activities[0].completedAt);s.active='ce';assert.match(apply(s,'salesActivityComplete',{id:r.id}).error,/Sales department/);
});
test('customers retain multiple decision-makers and explicitly link an existing lead and its history',()=>{
 let {state:s,id}=opportunity();let r=run(s,'salesCustomerSave',{name:'ABC Exports',onBehalf:'Company',salesOwner:'se',originLeadId:id,contacts:[{name:'Rahul',role:'Purchase',email:'r@example.com'},{name:'Priya',role:'Accounts'}]});s=r.state;assert.equal(s.sales.customers[0].contacts.length,2);assert.equal(s.leads[0].customerId,r.id);assert.equal(salesData(s,s.users.find(u=>u.id==='se3')).customers.length,0);
 const before=s.sales.customers.length;assert.match(apply(s,'salesCustomerSave',{name:'ABC',onBehalf:'Company',salesOwner:'se',contacts:[{name:'X',email:'bad'}]}).error,/valid email/);assert.equal(s.sales.customers.length,before);
});
test('only permitted Sales staff approve rates are saved and contracted prices cannot be bypassed or changed',()=>{
 let s=sales();const p={code:'GPC-1',service:'GPC (General Pest Control)',unit:'Per treatment',rate:2000,minimum:2,tax:10,active:'true'};s.permissions.Sales.approve=false;assert.match(apply(s,'salesRateSave',p).error,/disabled|Sales/);s.permissions.Sales.approve=true;s.active='sm';let r=run(s,'salesRateSave',p);s=r.state;const rateId=r.id;s.active='se';const lead=s.leads.find(l=>l.id==='L1006');lead.service=p.service;
 const quote={id:lead.id,rateId,pricingQuantity:2,amount:4000,discount:0,scope:'Treatment',expiry:day(10),extraCharges:100,paymentTerms:'30 days',advance:20};
 assert.match(apply(s,'quote',{...quote,amount:3999}).error,/approved rate/);assert.match(apply(s,'quote',{...quote,pricingQuantity:1,amount:2000}).error,/minimum/);
 s=run(s,'quote',quote).state;const saved=s.leads.find(l=>l.id===lead.id);assert.equal(saved.quote.taxPercent,10);assert.equal(net(saved),4510);assert.equal(saved.quote.approvedRate.code,'GPC-1');
 s=run(s,'send',{id:lead.id}).state;s=run(s,'accept',{id:lead.id}).state;assert.equal(s.orders[0].value,4510);assert.equal(s.orders[0].quotation.approvedRate.rate,2000);
});
test('fumigation retains independent choices while enforcing selected approved rates on each line',()=>{
 let {state:s,id}=opportunity();s.active='sm';const r=run(s,'salesRateSave',{code:'FUM-40',service:'Fumigation',serviceVariant:'40 Feet',unit:'Per container',rate:2000,minimum:1,tax:'',active:'true'});s=r.state;s.active='se';const lead=s.leads.find(l=>l.id===id),draft=createFumigationDraft(lead);Object.assign(draft.lines[0],{particular:'40 Feet Container',fumigant:'ALP',dose:'9 Gram/MT',country:'Australia',rateId:r.id,rate:2000,ratePer:'Per container',quantity:25});
 const p={id,scope:'Customer request',discount:0,expiry:day(8),fumigationQuotation:JSON.stringify(draft)};const valid=run(s,'quote',p);assert.equal(valid.state.leads[0].quote.fumigation.lines[0].rateId,r.id);assert.equal(valid.state.leads[0].quote.fumigation.lines[0].fumigant,'ALP');draft.lines[0].rate=1;assert.match(apply(s,'quote',{...p,fumigationQuotation:JSON.stringify(draft)}).error,/approved/);
});
test('revisions preserve the old proposal and accepted orders remain locked snapshots',()=>{
 let s=sales(),id='L1005';const old=structuredClone(s.leads.find(l=>l.id===id).quote);s=run(s,'salesRevise',{id,reason:'Change container count'}).state;let lead=s.leads.find(l=>l.id===id);assert.deepEqual(lead.quoteHistory[0].quote,old);assert.equal(lead.quote.revision,2);assert.equal(lead.quote.status,'Draft');
 s=run(s,'quote',{id,amount:240000,discount:5,scope:'30 containers',expiry:day(10)}).state;s=run(s,'send',{id}).state;s=run(s,'accept',{id}).state;assert.equal(s.orders[0].quotation.revision,2);assert.equal(s.orders[0].quotation.scope,'30 containers');assert.match(apply(s,'salesRevise',{id,reason:'Overwrite'}).error,/Accepted/);assert.equal(s.leads.find(l=>l.id===id).quoteHistory.at(-1).quote.amount,old.amount);
});
test('agreements and order commercial verification validate references without changing Operations scheduling',()=>{
 let s=sales();let r=run(s,'salesCustomerSave',{name:'ABC',onBehalf:'Company',salesOwner:'se'});s=r.state;const customerId=r.id;s.active='sm';const p={title:'Annual rates',customerId,start:day(),end:day(30),terms:'Agreed service rates',salesOwner:'se',status:'Active'};
 assert.match(apply(s,'salesContractSave',{...p,end:day(-1)}).error,/valid/);s=run(s,'salesContractSave',p).state;assert.equal(s.sales.contracts[0].customerId,customerId);
 s.active='ce';assert.match(apply(s,'salesContractSave',p).error,/Sales department/);s.active='se';s=run(s,'send',{id:'L1006'}).state;s=run(s,'accept',{id:'L1006'}).state;const order=s.orders[0];s=run(s,'salesOrderSave',{id:order.id,poNumber:'PO-22',billingAddress:'Ahmedabad',paymentTerms:'30 days',requiredDate:day(2)}).state;assert.equal(s.orders[0].poNumber,'PO-22');assert.equal(s.orders[0].status,'Awaiting Operations');assert.equal(s.orders[0].quotation.status,'Accepted');
});
test('attachments survive conversion and cannot exceed the browser allowance or accept malformed data',()=>{
 let s=sales();const file={name:'request.txt',size:5,data:'data:text/plain;base64,aGVsbG8='};let r=run(s,'salesEnquirySave',{...validEnquiry,attachments:[file]});s=r.state;r=run(s,'salesConvert',{id:r.id});assert.equal(r.state.leads[0].attachments[0].name,file.name);assert.equal(r.state.leads[0].attachments[0].data,undefined);assert.equal(r.state.enquiries.find(e=>e.id===r.state.leads[0].enquiryId).attachments[0].data,file.data);assert.match(apply(s,'salesEnquirySave',{...validEnquiry,attachments:[{...file,size:600000}]}).error,/500 KB/);assert.match(apply(s,'salesEnquirySave',{...validEnquiry,attachments:[{...file,data:'https://example.com'}]}).error,/files/);
});
test('commercial totals never assume a tax rate and calculate discount, charges and configured tax consistently',()=>{
 assert.deepEqual(commercialTotals({amount:100,discount:10,extraCharges:5,taxPercent:null}),{beforeTax:95,tax:null,total:95});assert.deepEqual(commercialTotals({amount:100,discount:10,extraCharges:5,taxPercent:10}),{beforeTax:95,tax:9.5,total:104.5});
});
test('active agreement snapshots retain contracted prices even after the service master is changed',()=>{
 let {state:s,id}=opportunity();let r=run(s,'salesCustomerSave',{name:'ABC',onBehalf:'Company',salesOwner:'se',originLeadId:id});s=r.state;const customerId=r.id;s.active='sm';r=run(s,'salesRateSave',{code:'CONTRACT-F',service:'Fumigation',serviceVariant:'40 Feet',rate:1800,unit:'Per container',minimum:1,tax:'',active:'true'});s=r.state;const rateId=r.id;
 r=run(s,'salesContractSave',{title:'Annual fumigation',customerId,rateId,start:day(-1),end:day(30),terms:'Contracted container price',salesOwner:'se',status:'Active'});s=r.state;const agreementId=r.id;s=run(s,'salesRateSave',{id:rateId,code:'CONTRACT-F',service:'Fumigation',serviceVariant:'40 Feet',rate:2200,unit:'Per container',minimum:1,tax:'',active:'true'}).state;
 const lead=s.leads.find(l=>l.id===id),rates=applicableRates(s,lead);assert.equal(rates[0].rate,1800);assert.equal(rates[0].id,'agreement:'+agreementId);s.sales.contracts[0].end=day(-1);assert.equal(applicableRates(s,lead)[0].rate,2200);
});
test('rejected quotations require a revision and expired proposals cannot be accepted or sent',()=>{
 let s=sales(),id='L1005';s=run(s,'salesQuoteOutcome',{id,status:'Rejected',reason:'Customer changed schedule'}).state;assert.equal(s.leads.find(l=>l.id===id).quote.status,'Rejected');assert.match(apply(s,'accept',{id}).error,/before recording/);assert.match(apply(s,'quote',{id,amount:100,discount:0,scope:'Changed',expiry:day(2)}).error,/locked/);
 s=run(s,'salesRevise',{id,reason:'Revised requirement'}).state;s.leads.find(l=>l.id===id).quote.expiry=day(-1);assert.match(apply(s,'send',{id}).error,/expired/);
});


test('one CRM lead retains departmental statuses, shared contacts and activity through Sales acceptance and Admin visibility',()=>{
 let state=seed(),result=run(state,'create',{customer:'Linked Export Workflow',onBehalf:'Company',contact:'Rahul Shah',phone:'9876543266',address:'Mundra yard',source:'Referral',service:'Fumigation',serviceVariant:'20 Feet',quantity:25});state=result.state;const id=result.id;state.leads.find(l=>l.id===id).crmStatus='Interested';
 state=run(state,'handoff',{id,salesOwner:'se'}).state;const crmStage=state.leads.find(l=>l.id===id).stage;
 state=run(state,'switch',{userId:'se'}).state;assert.equal(salesProgressStage(state.leads.find(l=>l.id===id)),'Requirement received');
 state=run(state,'salesLeadStage',{id,salesStage:'Under review'}).state;assert.equal(salesProgressStage(state.leads.find(l=>l.id===id)),'Under review');
 const count=state.sales.customers.length;state=run(state,'salesLeadContactSave',{id,name:'Purchase manager',email:'purchase@example.com',phone:'9876543267'}).state;const accountId=state.leads.find(l=>l.id===id).customerId;assert.equal(state.sales.customers.length,count+1);
 state=run(state,'salesLeadContactSave',{id,name:'Site supervisor'}).state;assert.equal(state.sales.customers.length,count+1);assert.equal(state.sales.customers.find(a=>a.id===accountId).contacts.length,2);assert.ok(crmData(state,state.users.find(u=>u.id==='ce')).accounts.find(a=>a.id===accountId).contacts.some(c=>c.name==='Purchase manager'));
 state=run(state,'salesActivitySave',{recordId:id,title:'Confirm 25 containers',type:'Call',due:day(1),salesOwner:'se',notes:'Loading starts at the shared service location.'}).state;
 state=run(state,'quote',{id,amount:24000,discount:0,expiry:day(5),scope:'Fumigation for 25 containers at Mundra.'}).state;assert.equal(salesProgressStage(state.leads.find(l=>l.id===id)),'Quotation preparation');
 state=run(state,'send',{id}).state;assert.equal(salesProgressStage(state.leads.find(l=>l.id===id)),'Quotation sent');assert.ok(apply(state,'salesLeadStage',{id,salesStage:'Under review'}).error);
 state=run(state,'accept',{id}).state;const lead=state.leads.find(l=>l.id===id);assert.equal(salesProgressStage(lead),'Handed to Operations');assert.equal(lead.stage,crmStage);assert.equal(lead.crmStatus,'Interested');assert.equal(state.orders.find(o=>o.id===lead.orderId).leadId,id);
 state=run(state,'switch',{userId:'admin'}).state;const data=salesData(state,current(state));assert.equal(data.leads.filter(l=>l.id===id).length,1);assert.ok(data.customers.some(c=>c.id===accountId));assert.ok(data.activities.some(a=>a.recordId===id));
 assert.deepEqual(SALES_NAV.map(([id])=>id),['Overview','Leads','Quotations','Sales Orders','Sales Reports']);
 state=run(state,'salesRateSave',{code:'ADMIN-PRICING',service:'Fumigation',serviceVariant:'20 Feet',unit:'Per Container',rate:'900',minimum:'1',tax:'18'}).state;assert.ok(state.sales.rates.some(rate=>rate.code==='ADMIN-PRICING'&&rate.approvedBy===current(state).name));
});
