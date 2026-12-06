import {leadOwnership} from './lead-ownership.mjs';
import {LEAD_SOURCES,LEAD_TYPES} from './lead-classification.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,current,visible,reason,apply,checkHandoff,missing,MORBI_CASE,migrateWorkspace,visibleEnquiry,day} from './workspace-model.mjs';
import {navigationFor,startPage,VIEWING_ROLES} from './workspace-navigation.mjs';
test('15 realistic leads and five distinct role scopes',()=>{const s=seed();assert.equal(s.leads.length,15);for(const id of ['admin','cm','ce','sm','se']){s.active=id;const u=current(s),ls=s.leads.filter(l=>visible(s,u,l));assert.ok(ls.length);if(id==='ce')assert.ok(ls.every(l=>l.owner==='ce'));if(id==='cm')assert.ok(ls.every(l=>l.team==='West'));if(id==='se')assert.ok(ls.every(l=>l.salesOwner==='se'&&l.stage==='Handed off'));if(id==='sm')assert.ok(ls.every(l=>l.team==='West'&&l.stage==='Handed off'))}});
test('guided handoff blocks missing fields, locks CRM, and transfers Sales visibility',()=>{let r=apply(seed(),'create',{customer:'Vardhman Export Warehouse'}),s=r.state,id=r.id;assert.equal(missing(s.leads[0]).length,2);r=checkHandoff(s,id);s=r.state;assert.match(r.error,/Missing required/);assert.ok(s.guide.blocked);r=apply(s,'handoff',{id,salesOwner:'se'});assert.match(r.error,/Missing required/);r=apply(s,'edit',{id,customer:'Vardhman Export Warehouse',phone:'9876543210',siteType:'Warehouse',area:30000,service:'Export fumigation',source:'Referral',value:150000});s=r.state;assert.ok(s.guide.completed);s=apply(s,'handoff',{id,salesOwner:'se'}).state;assert.ok(s.guide.handed);assert.match(reason(s,current(s),'edit',s.leads[0]),/locked/);s=apply(s,'switch',{userId:'se'}).state;assert.ok(s.guide.switched);assert.ok(visible(s,current(s),s.leads[0]));assert.equal(reason(s,current(s),'quote',s.leads[0]),'');assert.ok(s.audit.some(a=>a.action==='Handed off to Sales'));});
test('manager reopen requires reason and removes Sales visibility',()=>{let s=seed(),id='L1004';assert.match(apply(s,'reopen',{id,reason:'Correction'}).error,/Manager/);s.active='cm';assert.match(apply(s,'reopen',{id}).error,/written reason/);s=apply(s,'reopen',{id,reason:'Confirm revised floor area'}).state;assert.equal(s.leads.find(l=>l.id===id).stage,'Contacted');assert.equal(visible(s,s.users.find(u=>u.id==='se'),s.leads.find(l=>l.id===id)),false);assert.match(s.audit[0].detail,/Confirm revised/)});
test('discount approval is role-specific and editable permission matrix takes effect',()=>{let s=seed();s.active='se';assert.match(apply(s,'approve',{id:'L1004'}).error,/Only Sales Manager/);s.active='sm';s=apply(s,'approve',{id:'L1004'}).state;assert.equal(s.leads.find(l=>l.id==='L1004').quote.status,'Draft');s.active='admin';s=apply(s,'permission',{role:'Sales Executive',cap:'approve',enabled:true}).state;s.active='se';const l=s.leads.find(l=>l.id==='L1004');l.quote.status='Pending approval';assert.equal(reason(s,current(s),'approve',l),'');s=apply(s,'approve',{id:l.id}).state;assert.equal(s.leads.find(x=>x.id===l.id).quote.status,'Draft');});
test('matrix permissions never bypass scope or lock',()=>{let s=seed();s.active='admin';s=apply(s,'permission',{role:'Sales Executive',cap:'edit',enabled:true}).state;s.active='se';assert.match(reason(s,current(s),'edit',s.leads.find(l=>l.id==='L1004')),/locked/);assert.match(reason(s,current(s),'edit',s.leads.find(l=>l.id==='L1001')),/outside/)});
test('soft deletion retains record and supports restore; reset restores baseline',()=>{let s=seed();s.active='admin';s=apply(s,'archive',{id:'L1001',reason:'Duplicate enquiry'}).state;assert.equal(s.leads.length,15);assert.ok(s.leads[0].deleted);s=apply(s,'archive',{id:'L1001',reason:'Restore for review'}).state;assert.equal(s.leads[0].deleted,false);assert.equal(seed().audit.length,7)});

test('sent quotation stays locked while Sales can still schedule its site visit',()=>{
 const s=seed();s.active='se';const l=s.leads.find(x=>x.id==='L1005');
 assert.equal(l.quote.status,'Awaiting customer');
 assert.match(reason(s,current(s),'quote',l),/locked/);
 assert.equal(reason(s,current(s),'quote',l,'visit'),'');
 const result=apply(s,'visit',{id:l.id,visit:'2026-12-04T10:30',notes:'Review dispatch area'});
 assert.equal(result.error,undefined);
 assert.equal(result.state.leads.find(x=>x.id===l.id).visit,'2026-12-04T10:30');
 assert.equal(result.state.leads.find(x=>x.id===l.id).quote.status,'Awaiting customer');
});

test('customer approval button follows quotation status, ownership and archive rules',()=>{
 let s=seed();s.active='se';const l=s.leads.find(x=>x.id==='L1005');
 assert.equal(reason(s,current(s),'quote',l,'accept'),'');
 assert.equal(apply(s,'accept',{id:l.id}).state.leads.find(x=>x.id===l.id).quote.status,'Accepted');
 assert.match(apply(s,'accept',{id:'L1006'}).error,/Send the quotation/);
 assert.match(apply(s,'accept',{id:'L1013'}).error,/outside/);
 l.deleted=true;
 assert.match(apply(s,'accept',{id:l.id}).error,/Restore/);
});

test('saved workspaces gain enquiry intake without losing records or permission choices',()=>{
 const old=seed();old.schema=1;delete old.enquiries;delete old.orders;delete old.focusCase;
 for(const role of Object.keys(old.permissions))delete old.permissions[role].intake;
 old.permissions['CRM Executive'].create=false;
 const next=migrateWorkspace(old);
 assert.equal(next.schema,2);assert.deepEqual(next.leads,old.leads);assert.deepEqual(next.audit,old.audit);
 assert.equal(next.permissions['CRM Executive'].create,false);assert.equal(next.permissions['CRM Executive'].intake,true);
 assert.equal(next.focusCase,null);assert.equal(next.enquiries.filter(e=>e.caseId===MORBI_CASE).length,1);
 assert.equal(next.enquiries.find(e=>e.source==='Website').capturedBy,null);
 assert.deepEqual(migrateWorkspace(next),next);
});

test('phone intake captures just the person and optional company before any lead exists',()=>{
 const initial=seed();let result=apply(initial,'enquiryCreate',{person:'Bhavik Shah',phone:'9825116020',email:'bhavik@example.com',source:'Phone call',onBehalf:'Company',company:'Morbi Ceramics Export',address:'Morbi, Gujarat'});
 assert.equal(result.error,undefined);assert.equal(result.state.leads.length,initial.leads.length);
 const e=result.state.enquiries.find(e=>e.id===result.id);
 assert.equal(e.person,'Bhavik Shah');assert.equal(e.company,'Morbi Ceramics Export');assert.equal(e.status,'New');assert.equal(e.leadId,null);
 assert.equal(result.state.focusCase,null);
 assert.match(apply(initial,'enquiryCreate',{person:'Bhavik',phone:'9825116020',source:'Phone call',onBehalf:'Company'}).error,/company/);
});

test('irrelevant calls are retained and closed without becoming lost leads',()=>{
 const state=seed(),before=state.leads.length,id=state.enquiries[0].id;
 assert.match(apply(state,'enquiryReview',{id,outcome:'Not a lead'}).error,/reason/);
 const result=apply(state,'enquiryReview',{id,outcome:'Not a lead',reason:'Caller dialled the wrong company.'});
 assert.equal(result.error,undefined);assert.equal(result.state.leads.length,before);
 assert.equal(result.state.enquiries[0].status,'Closed');assert.equal(result.state.enquiries[0].leadId,null);
 assert.ok(result.state.audit.some(a=>a.action==='Closed as not a lead'));
});

test('cold enquiries can be followed up, then converted once with their original contact details',()=>{
 let state=seed();const id=state.enquiries[0].id,before=state.leads.length;
 assert.match(apply(state,'enquiryReview',{id,outcome:'Follow up',followUp:'2020-01-01'}).error,/today or later/);
 state=apply(state,'enquiryReview',{id,outcome:'Follow up',temperature:'Cold',followUp:state.enquiries[0].followUp,reason:'Shipment date is not confirmed yet.'}).state;
 assert.equal(state.leads.length,before);assert.equal(state.enquiries[0].status,'Follow-up');
 const result=apply(state,'enquiryReview',{id,outcome:'Create lead',temperature:'Cold',reason:'Customer confirmed the shipment.'});state=result.state;
 const lead=state.leads.find(l=>l.id===result.id),e=state.enquiries[0];
 assert.equal(lead.customer,e.company);assert.equal(lead.contact,e.person);assert.equal(lead.email,e.email);assert.equal(lead.source,e.source);
 assert.equal(lead.temperature,'Cold');assert.equal(lead.enquiryId,e.id);assert.equal(e.reviews.length,2);
 assert.equal(state.leads.length,before+1);assert.match(apply(state,'enquiryReview',{id,outcome:'Create lead'}).error,/already become a lead/);
});

test('enquiry scope follows CRM ownership and team; Sales cannot review phone intake',()=>{
 const state=seed(),e=state.enquiries[0];
 assert.equal(visibleEnquiry(state,state.users.find(u=>u.id==='ce2'),e),false);
 assert.equal(visibleEnquiry(state,state.users.find(u=>u.id==='cm'),e),true);
 state.active='se';assert.match(apply(state,'enquiryReview',{id:e.id,outcome:'Create lead'}).error,/Only CRM/);
 state.active='ce2';assert.match(apply(state,'enquiryReview',{id:e.id,outcome:'Create lead'}).error,/outside/);
});

test('Morbi case transfers one linked enquiry through CRM, Sales and an Operations service order',()=>{
 let state=seed(),result=apply(state,'enquiryReview',{id:'ENQ-MORBI-001',outcome:'Create lead',temperature:'Hot'});state=result.state;const id=result.id;
 assert.equal(missing(state.leads[0]).length,0);
 result=apply(state,'edit',{id,customer:'Patel Agro Exports',siteType:'Container',quantity:20,service:'Container fumigation',value:24000});
 assert.equal(result.error,undefined);state=result.state;assert.equal(missing(state.leads[0]).length,0);assert.equal(state.leads[0].area,'');
 state=apply(state,'handoff',{id,salesOwner:'se'}).state;
 assert.match(reason(state,current(state),'edit',state.leads[0]),/locked/);
 state=apply(state,'switch',{userId:'se'}).state;assert.equal(visible(state,current(state),state.leads[0]),true);
 state=apply(state,'quote',{id,amount:24000,discount:12,expiry:day(5),scope:'Container fumigation for 20 containers at the Morbi packing yard.'}).state;
 assert.equal(state.leads[0].quote.status,'Pending approval');assert.match(apply(state,'send',{id}).error,/approval/);
 state=apply(state,'switch',{userId:'sm'}).state;state=apply(state,'approve',{id}).state;
 state=apply(state,'switch',{userId:'se'}).state;state=apply(state,'send',{id}).state;state=apply(state,'accept',{id}).state;
 const order=state.orders.find(o=>o.id===state.leads[0].orderId);
 assert.equal(order.quantity,20);assert.equal(order.unit,'containers');assert.match(order.address,/Morbi/);
 assert.equal(order.value,21120);assert.equal(order.enquiryId,'ENQ-MORBI-001');assert.equal(order.leadId,id);assert.equal(order.status,'Awaiting Operations');
 assert.match(apply(state,'accept',{id}).error,/before recording approval/);assert.equal(state.orders.length,1);
 state=apply(state,'switch',{userId:'cm'}).state;state=apply(state,'reopen',{id,reason:'Customer changed the container count.'}).state;
 assert.equal(state.orders[0].status,'Withdrawn');assert.equal(state.leads[0].quote,null);assert.equal(state.orders[0].quantity,20);
});

test('CRM confirmation sends directly to the selected Sales Executive without a manager step',()=>{
 const original=seed(),enquiry=original.enquiries[0];
 const result=apply(original,'enquiryReview',{id:enquiry.id,outcome:'Send to Sales',salesOwner:'se2',temperature:'Hot'});
 assert.equal(result.error,undefined);
 const state=result.state,lead=state.leads.find(record=>record.id===result.id);
 assert.equal(lead.stage,'Handed off');assert.equal(lead.salesOwner,'se2');assert.ok(lead.handedAt);
 assert.equal(lead.siteType,'');assert.equal(lead.area,'');assert.equal(lead.service,'');
 assert.equal(lead.phone,enquiry.phone);assert.equal(lead.email,enquiry.email);assert.equal(lead.address,enquiry.address);
 assert.equal(state.enquiries[0].leadId,lead.id);assert.equal(state.enquiries[0].status,'Converted');
 assert.match(reason(state,current(state),'edit',lead),/locked/);
 assert.ok(visible(state,state.users.find(user=>user.id==='se2'),lead));
 assert.equal(visible(state,state.users.find(user=>user.id==='se'),lead),false);
 assert.ok(state.audit.some(event=>event.action==='Handed off to Sales'&&event.actor==='Riya Patel'));
 assert.ok(!state.audit.some(event=>event.actor==='Meera Desai'));
 assert.match(apply(state,'enquiryReview',{id:enquiry.id,outcome:'Send to Sales',salesOwner:'se2'}).error,/already become a lead/);
 assert.equal(original.leads.length,15);assert.equal(original.enquiries[0].leadId,null);
});

test('confirmation validates contact, capabilities and an active Sales Executive in the same team',()=>{
 const state=seed(),id=state.enquiries[0].id;
 for(const salesOwner of ['cm','sm','se3','unknown']){
  const result=apply(state,'enquiryReview',{id,outcome:'Send to Sales',salesOwner});
  assert.match(result.error,/Sales Executive/);assert.equal(result.state.leads.length,15);assert.equal(result.state.enquiries[0].reviews.length,0);
 }
 state.permissions['CRM Executive'].handoff=false;
 assert.match(apply(state,'enquiryReview',{id,outcome:'Send to Sales',salesOwner:'se'}).error,/cannot hand off/);
 state.permissions['CRM Executive'].handoff=true;state.enquiries[0].phone='';
 assert.match(apply(state,'enquiryReview',{id,outcome:'Send to Sales',salesOwner:'se'}).error,/contact name, phone/);
});

test('Sales collects service details after confirmation and carries them into the accepted order',()=>{
 let result=apply(seed(),'enquiryReview',{id:'ENQ-MORBI-001',outcome:'Send to Sales',salesOwner:'se'}),state=result.state,id=result.id;
 state.active='se';
 result=apply(state,'quote',{id,amount:24000,discount:0,expiry:day(7),scope:'20 export containers at Morbi',service:'Container fumigation',quantity:20,address:'Export yard, Morbi'});
 assert.equal(result.error,undefined);state=result.state;
 state=apply(state,'send',{id}).state;state=apply(state,'accept',{id}).state;
 assert.equal(state.orders[0].quantity,20);assert.equal(state.orders[0].unit,'containers');
 assert.equal(state.orders[0].service,'Container fumigation');assert.equal(state.orders[0].address,'Export yard, Morbi');
});

test('role navigation starts with the role’s main task and has no Journey screen or case filter',()=>{
 const state=seed();
 for(const user of state.users){
  const pages=navigationFor(state,user);
  assert.ok(!pages.some(([page])=>page==='Journey'));
  assert.equal(startPage(state,user),user.role==='CRM Executive'?'Enquiries':user.role==='Sales Executive'?'Leads':'Overview');
 }
 assert.deepEqual(VIEWING_ROLES.slice().reverse(),['CRM Executive','CRM Manager','Sales Executive','Sales Manager','Admin']);
 state.focusCase=MORBI_CASE;assert.equal(migrateWorkspace(state).focusCase,null);
 state.permissions['CRM Executive'].intake=false;assert.equal(startPage(state,state.users.find(user=>user.id==='ce')),'Leads');
});



test('Sales visit editing updates assigned lead and linked intake with audit while preserving quotation and ownership',()=>{
 let state=seed();const enquiryId=state.enquiries[0].id;
 let result=apply(state,'enquiryReview',{id:enquiryId,outcome:'Send to Sales',salesOwner:'se'});state=result.state;const id=result.id;
 state.active='se';state=apply(state,'quote',{id,amount:25000,discount:0,expiry:day(7),scope:'Original container assessment'}).state;
 const before=structuredClone(state),lead=state.leads.find(record=>record.id===id);
 result=apply(state,'salesEdit',{id,customer:'Patel Agro Exports',onBehalf:'Company',contact:'Hitesh Patel',phone:'9825116000',email:'hitesh@patelagro.example',salutation:'Mr',gender:'Male',address:'Plot 18, export packing yard',locality:'GIDC',city:'Morbi',region:'Gujarat',pincode:'363641',siteType:'Container',quantity:'20',area:'2500',service:'Container fumigation',value:'30000',visitNotes:'Confirmed access and dispatch timing.',stage:'New',salesOwner:'se2',source:'TRADE INDIA',quote:{amount:1}});
 assert.equal(result.error,undefined);const updated=result.state.leads.find(record=>record.id===id),enquiry=result.state.enquiries.find(record=>record.id===enquiryId);
 assert.equal(updated.city,'Morbi');assert.equal(updated.pincode,'363641');assert.equal(updated.quantity,'20');assert.equal(updated.phone,'9825116000');assert.equal(updated.salutation,'Mr');
 assert.equal(enquiry.phone,updated.phone);assert.equal(enquiry.address,updated.address);assert.equal(enquiry.status,'Converted');
 assert.equal(updated.stage,'Handed off');assert.equal(updated.salesOwner,'se');assert.equal(updated.source,'TRADE INDIA');assert.equal(enquiry.source,updated.source);assert.deepEqual(updated.quote,lead.quote);assert.deepEqual(state,before);
 assert.equal(result.state.audit[0].action,'Sales lead details updated');assert.match(result.state.audit[0].detail,/city: Not captured/);assert.match(result.state.audit[0].detail,/9825116042/);
 assert.equal(visible(result.state,result.state.users.find(user=>user.id==='ce'),updated),true);
 assert.match(reason(result.state,result.state.users.find(user=>user.id==='ce'),'edit',updated),/locked/);
});

test('Sales edits enforce scope, capability, field validation, archive and accepted order locks',()=>{
 const state=seed();state.active='se';const id='L1004',values={id,customer:'Sanjivani Hospital',phone:'9851005111'};
 assert.equal(apply(state,'salesEdit',values).error,undefined);
 assert.match(apply(state,'salesEdit',{...values,id:'L1007'}).error,/outside/);
 for(const invalid of [{email:'invalid'},{pincode:'123'},{quantity:'-1'},{area:'-2'},{value:'Infinity'}])assert.ok(apply(state,'salesEdit',{...values,...invalid}).error);
 state.permissions['Sales Executive'].salesEdit=false;assert.match(apply(state,'salesEdit',values).error,/Sales staff/);state.permissions['Sales Executive'].salesEdit=true;
 state.leads.find(record=>record.id===id).deleted=true;assert.match(apply(state,'salesEdit',values).error,/Restore/);state.leads.find(record=>record.id===id).deleted=false;
 state.active='sm';assert.equal(apply(state,'salesEdit',{...values,id:'L1007'}).error,undefined);assert.match(apply(state,'salesEdit',{...values,id:'L1013'}).error,/outside/);
 state.active='se';state.leads.find(record=>record.id===id).quote.status='Accepted';const original=structuredClone(state.leads.find(record=>record.id===id));
 assert.match(apply(state,'salesEdit',values).error,/locked after customer acceptance/);assert.deepEqual(state.leads.find(record=>record.id===id),original);
});

test('saved workspaces gain Sales editing without resetting an explicit permission decision',()=>{
 const old=seed();for(const role of Object.keys(old.permissions))delete old.permissions[role].salesEdit;
 old.permissions['CRM Executive'].create=false;
 const migrated=migrateWorkspace(old);assert.equal(migrated.permissions['Sales Executive'].salesEdit,true);assert.equal(migrated.permissions['Sales Manager'].salesEdit,true);assert.equal(migrated.permissions['CRM Executive'].salesEdit,false);assert.equal(migrated.permissions['CRM Executive'].create,false);
 migrated.permissions['Sales Executive'].salesEdit=false;assert.equal(migrateWorkspace(migrated).permissions['Sales Executive'].salesEdit,false);
});


test('CRM and Sales can save editable lead source/type and optional remarks without triggering workflow actions',()=>{
 let state=seed();
 let result=apply(state,'create',{customer:'Morbi Export Packing',phone:'9825116055',source:'GOOGLE',leadType:'OPPORTUNITY'});assert.equal(result.error,undefined);state=result.state;const id=result.id;
 assert.equal(state.leads[0].leadType,'OPPORTUNITY');assert.equal(state.leads[0].remarks,'');
 result=apply(state,'edit',{id,customer:'Morbi Export Packing',source:'JUSTDIAL',leadType:'QUOTATION',remarks:'Call before visiting the packing yard.'});assert.equal(result.error,undefined);state=result.state;
 let lead=state.leads.find(record=>record.id===id);assert.equal(lead.source,'JUSTDIAL');assert.equal(lead.leadType,'QUOTATION');assert.equal(lead.stage,'New');assert.equal(lead.quote,null);assert.match(state.audit[0].detail,/GOOGLE -> JUSTDIAL/);
 state=apply(state,'handoff',{id,salesOwner:'se'}).state;state.active='se';
 result=apply(state,'salesEdit',{id,customer:lead.customer,phone:lead.phone,source:'FRIEND',leadType:'SURVEY',remarks:'Site survey requested for Monday.'});assert.equal(result.error,undefined);state=result.state;lead=state.leads.find(record=>record.id===id);
 assert.equal(lead.source,'FRIEND');assert.equal(lead.leadType,'SURVEY');assert.equal(lead.remarks,'Site survey requested for Monday.');assert.equal(lead.stage,'Handed off');assert.equal(lead.quote,null);assert.equal(state.orders.length,0);assert.match(state.audit[0].detail,/leadType:/);
 result=apply(state,'salesEdit',{id,customer:lead.customer,phone:lead.phone,source:'Exhibition referral',leadType:'Renewal',remarks:''});assert.equal(result.error,undefined);lead=result.state.leads.find(record=>record.id===id);assert.equal(lead.source,'Exhibition referral');assert.equal(lead.leadType,'Renewal');assert.equal(lead.remarks,'');
 assert.match(apply(state,'salesEdit',{id,customer:lead.customer,phone:lead.phone,leadType:''}).error,/lead type/);
 assert.match(apply(state,'salesEdit',{id,customer:lead.customer,phone:lead.phone,source:'  '}).error,/lead source/);
 state.active='ce';assert.match(apply(state,'edit',{id,customer:lead.customer,source:'WALK IN',leadType:'ENQUIRY'}).error,/locked/);
 const saved=migrateWorkspace(result.state);assert.equal(saved.leads.find(record=>record.id===id).leadType,'Renewal');
});


test('service catalogue is carried from CRM intake into the Sales lead without inferring quantity',()=>{
 const services={
  'GPC (General Pest Control)':[''], 'Termite Control':[''],
  'Cockroach Treatment':[''], 'Mosquito Treatment':[''],
  Fumigation:['20 Feet','40 Feet','Stack','Pallet Fum','Box Fum'],
  Palletization:['Pallet','Box'], 'Lashing Choking':['Lashing','Choking'],
 };
 for(const [service,variants] of Object.entries(services))for(const serviceVariant of variants){
  let s=seed();s.active='ce';
  let result=apply(s,'enquiryCreate',{person:'Harsh Patel',phone:'9876543210',address:'Export packing yard, Morbi',source:'Phone call',onBehalf:'Individual',service,serviceVariant});
  assert.equal(result.error,undefined);const enquiryId=result.id;s=result.state;
  result=apply(s,'enquiryReview',{id:enquiryId,outcome:'Send to Sales',salesOwner:'se'});
  assert.equal(result.error,undefined);const lead=result.state.leads.find(l=>l.id===result.id);
  assert.equal(lead.service,service);assert.equal(lead.serviceVariant,serviceVariant);
  assert.equal(lead.quantity,'');assert.equal(lead.stage,'Handed off');
  assert.equal(visible(result.state,result.state.users.find(u=>u.id==='se'),lead),true);
 }
});

test('CRM and Sales service edits persist, clear stale subtypes, and retain the handoff lock',()=>{
 let s=seed();s.active='ce';
 let result=apply(s,'enquiryCreate',{person:'Harsh Patel',phone:'9876543210',address:'Export packing yard, Morbi',source:'Phone call',service:'Fumigation',serviceVariant:'20 Feet'});
 const enquiryId=result.id;s=result.state;
 result=apply(s,'enquiryEdit',{id:enquiryId,person:'Harsh Patel',phone:'9876543210',address:'Export packing yard, Morbi',source:'Phone call',service:'Palletization',serviceVariant:'Box'});
 s=result.state;assert.equal(s.enquiries.find(e=>e.id===enquiryId).serviceVariant,'Box');
 result=apply(s,'enquiryReview',{id:enquiryId,outcome:'Create lead'});s=result.state;const id=result.id;
 result=apply(s,'edit',{id,customer:'Harsh Patel',service:'Fumigation',serviceVariant:'40 Feet'});s=result.state;
 assert.equal(s.enquiries.find(e=>e.id===enquiryId).serviceVariant,'40 Feet');
 s=apply(s,'handoff',{id,salesOwner:'se'}).state;
 assert.match(apply(s,'edit',{id,customer:'Harsh Patel',service:'Termite Control'}).error,/locked/);
 s.active='se';result=apply(s,'salesEdit',{id,customer:'Harsh Patel',phone:'9876543210',service:'Termite Control'});
 assert.equal(result.error,undefined);s=result.state;
 assert.equal(s.leads.find(l=>l.id===id).serviceVariant,'');
 assert.equal(s.enquiries.find(e=>e.id===enquiryId).service,'Termite Control');
 assert.match(s.audit[0].detail,/serviceVariant/);
 result=apply(s,'salesEdit',{id,customer:'Harsh Patel',phone:'9876543210',service:'Special export treatment',serviceVariant:'Wooden crates'});
 assert.equal(result.error,undefined);s=result.state;
 assert.equal(migrateWorkspace(s).leads.find(l=>l.id===id).serviceVariant,'Wooden crates');
});

test('quotation carries the service subtype into the order while container size stays separate from count',()=>{
 let s=seed();s.active='se';const id='L1006';
 let result=apply(s,'quote',{id,service:'Fumigation',serviceVariant:'40 Feet',quantity:'3',amount:'18000',discount:'0',expiry:day(7),scope:'Treat three export containers'});
 assert.equal(result.error,undefined);s=result.state;
 assert.equal(s.leads.find(l=>l.id===id).quantity,3);
 s=apply(s,'send',{id}).state;result=apply(s,'accept',{id});
 assert.equal(result.error,undefined);const order=result.state.orders.find(o=>o.leadId===id);
 assert.equal(order.service,'Fumigation');assert.equal(order.serviceVariant,'40 Feet');assert.equal(order.quantity,3);assert.equal(order.unit,'containers');
 assert.match(apply(result.state,'salesEdit',{id,customer:'Bluebay Cold Storage',phone:'9876543210',service:'GPC (General Pest Control)'}).error,/accepted|locked/i);
});


test('direct source editor saves all listed and custom sources without changing ownership or other lead fields',()=>{
 assert.deepEqual(LEAD_SOURCES,['GOOGLE','TRADE INDIA','JUSTDIAL','FRIEND','WALK IN']);
 let s=seed();s.active='ce';const id='L1001';
 for(const source of [...LEAD_SOURCES,'Export association']){
  const before=structuredClone(s.leads.find(l=>l.id===id));
  const result=apply(s,'source',{id,source});assert.equal(result.error,undefined);s=result.state;
  const after=s.leads.find(l=>l.id===id);assert.deepEqual(after,{...before,source});
  assert.equal(s.audit[0].action,'Lead source updated');assert.match(s.audit[0].detail,/ -> /);
 }
 const auditCount=s.audit.length;s=apply(s,'source',{id,source:'Export association'}).state;assert.equal(s.audit.length,auditCount);
 assert.match(apply(s,'source',{id,source:'  '}).error,/source/);
 s=apply(s,'handoff',{id,salesOwner:'se'}).state;
 assert.match(apply(s,'source',{id,source:'GOOGLE'}).error,/locked/);
 s.active='se2';assert.match(apply(s,'source',{id,source:'GOOGLE'}).error,/outside/);
 s.active='se';const changed=apply(s,'source',{id,source:'JUSTDIAL'});assert.equal(changed.error,undefined);
 s=changed.state;s.permissions['Sales Executive'].salesEdit=false;
 assert.match(apply(s,'source',{id,source:'GOOGLE'}).error,/permissions/);
 s.permissions['Sales Executive'].salesEdit=true;s.leads.find(l=>l.id===id).quote={status:'Accepted'};
 assert.match(apply(s,'source',{id,source:'GOOGLE'}).error,/locked/);
});

test('source updates synchronize linked intake and remain visible to Admin without transferring ownership',()=>{
 let s=seed();s.active='ce';let result=apply(s,'enquiryReview',{id:'ENQ-MORBI-001',outcome:'Send to Sales',salesOwner:'se'});
 const id=result.id;s=result.state;s.active='se';result=apply(s,'source',{id,source:'WALK IN'});assert.equal(result.error,undefined);
 s=result.state;assert.equal(s.enquiries.find(e=>e.id==='ENQ-MORBI-001').source,'WALK IN');
 s.active='admin';const lead=s.leads.find(l=>l.id===id),view=leadOwnership(s,lead);
 assert.equal(view.current.id,'se');assert.equal(view.crm.id,'ce');assert.equal(view.sales.id,'se');
 assert.equal(view.lastUpdate.actor,'Karan Shah');assert.equal(visible(s,current(s),lead),true);
 assert.match(apply(s,'source',{id,source:'GOOGLE'}).error,/locked/);
});

test('Admin ownership history separates assignment, editor and original CRM responsibility',()=>{
 let s=seed();s.active='admin';const id='L1001';
 let result=apply(s,'assign',{id,owner:'ce2',reason:'Balance workload'});assert.equal(result.error,undefined);s=result.state;
 const crmChange=structuredClone(s.audit[0]);
 assert.deepEqual(crmChange.assignment,{department:'CRM',fromId:'ce',fromName:'Riya Patel',toId:'ce2',toName:'Arjun Mehta'});
 assert.match(crmChange.detail,/Riya Patel -> Arjun Mehta.*Balance workload/);
 let lead=s.leads.find(l=>l.id===id),view=leadOwnership(s,lead);
 assert.equal(view.current.id,'ce2');assert.equal(view.crm.id,'ce2');assert.equal(view.lastUpdate.actor,'Aditi Shah');
 assert.equal(view.history.length,1);assert.equal(lead.salesOwner,'se');
 result=apply(s,'assign',{id,owner:'ce2',reason:'No change'});assert.match(result.error,/different owner/);
 assert.equal(leadOwnership(result.state,result.state.leads.find(l=>l.id===id)).lastUpdate.id,crmChange.id);
 s=apply(s,'handoff',{id,salesOwner:'se'}).state;
 result=apply(s,'assign',{id,owner:'se2',reason:'Site visit availability'});assert.equal(result.error,undefined);s=result.state;
 lead=s.leads.find(l=>l.id===id);view=leadOwnership(s,lead);
 assert.equal(view.current.id,'se2');assert.equal(view.crm.id,'ce2');assert.equal(view.sales.id,'se2');assert.equal(view.department,'Sales');
 assert.equal(view.history.length,3);assert.equal(view.history[0].assignment.fromId,'se');assert.equal(view.history[0].assignment.toId,'se2');
 assert.equal(view.history[1].assignment.fromId,'ce2');assert.equal(view.history[1].assignment.toId,'se');
 s.users.find(u=>u.id==='ce').name='Updated staff name';
 assert.equal(view.history[2].assignment.fromName,'Riya Patel');
 assert.deepEqual(migrateWorkspace(s).audit,s.audit);
 s.active='ce2';assert.match(apply(s,'assign',{id,owner:'se',reason:'Try change'}).error,/managers|Admin/);
 s.active='admin';assert.match(apply(s,'assign',{id,owner:'se3',reason:'Different team'}).error,/department and team/);
});


test('new enquiries require a visible basic address and carry editable type through CRM and Sales',()=>{
 const payload={person:'Hetal Shah',phone:'9825116000',address:'12, Export packing yard, Morbi',source:'Phone call',onBehalf:'Individual'};
 let s=seed();s.active='ce';
 const missing=apply(s,'enquiryCreate',{...payload,address:'  '});assert.match(missing.error,/Address is required/);assert.equal(missing.state.enquiries.length,s.enquiries.length);
 for(const leadType of [...LEAD_TYPES,'Annual renewal']){
  let result=apply(s,'enquiryCreate',{...payload,leadType});assert.equal(result.error,undefined);let state=result.state;const enquiryId=result.id;
  result=apply(state,'enquiryReview',{id:enquiryId,outcome:'Send to Sales',salesOwner:'se'});assert.equal(result.error,undefined);state=result.state;const id=result.id;
  const lead=state.leads.find(l=>l.id===id);assert.equal(lead.address,payload.address);assert.equal(lead.leadType,leadType);assert.equal(lead.stage,'Handed off');assert.equal(lead.quote,null);
  state.active='se';result=apply(state,'salesEdit',{id,customer:lead.customer,phone:lead.phone,leadType:'SURVEY'});assert.equal(result.error,undefined);
  assert.equal(result.state.enquiries.find(e=>e.id===enquiryId).leadType,'SURVEY');
 }
 let result=apply(s,'enquiryCreate',payload);assert.equal(result.state.enquiries.find(e=>e.id===result.id).leadType,'ENQUIRY');
 const id=result.id;s=result.state;
 assert.match(apply(s,'enquiryEdit',{...payload,id,address:''}).error,/Address is required/);
 assert.match(apply(s,'enquiryEdit',{...payload,id,leadType:''}).error,/enquiry type/);
 result=apply(s,'enquiryEdit',{...payload,id,leadType:'OPPORTUNITY'});assert.equal(result.error,undefined);
 result=apply(result.state,'enquiryEdit',{...payload,id,phone:'9825116001'});assert.equal(result.error,undefined);
 assert.equal(result.state.enquiries.find(e=>e.id===id).leadType,'OPPORTUNITY');
 assert.match(result.state.audit[0].detail,/OPPORTUNITY/);
 const old=seed();old.active='ce';old.enquiries[0].address='';
 assert.match(apply(old,'enquiryReview',{id:old.enquiries[0].id,outcome:'Send to Sales',salesOwner:'se'}).error,/address/);
});

test('enquiry and lead classification filters remain independent of customer type and workflow status',async()=>{
 const {filterRecords}=await import('./record-filters.mjs');
 const records=[{id:'a',kind:'enquiry',status:'New',onBehalf:'Company',leadType:'SURVEY'},{id:'b',kind:'lead',stage:'Handed off',onBehalf:'Individual',leadType:'SURVEY'},{id:'c',kind:'enquiry',status:'New',onBehalf:'Individual'}];
 assert.deepEqual(filterRecords(records,{leadType:'SURVEY'}).map(r=>r.id),['a','b']);
 assert.deepEqual(filterRecords(records,{leadType:'SURVEY',type:'Company'}).map(r=>r.id),['a']);
 assert.deepEqual(filterRecords(records,{leadType:'ENQUIRY'}).map(r=>r.id),['c']);
});
