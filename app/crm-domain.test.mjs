import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,apply,current,day,migrateWorkspace,ROLES} from './workspace-model.mjs';
import {crmData,CRM_NAV,leadsCSV,parseLeadCSV} from './crm-domain.mjs';
import {navigationFor} from './workspace-navigation.mjs';
const run=(s,a,p)=>{const r=apply(s,a,p);assert.equal(r.error,undefined,r.error);return r;};
const account=(s=seed())=>run(s,'crmAccountSave',{name:'ABC Exports',onBehalf:'Company',phone:'9876543210',leadId:'L1001',segment:'Potential customer'});
test('CRM navigation provides its own essential relationship pages',()=>{
 const s=seed();assert.deepEqual(navigationFor(s,current(s)),CRM_NAV);assert.equal(new Set(CRM_NAV.map(([id])=>id)).size,5);
});
test('accounts and multiple contacts are shared with Sales and retain CRM responsibility after handoff',()=>{
 let r=account(),s=r.state,id=r.id;
 for(const [name,role] of [['Ravi','Purchase'],['Nita','Accounts']]){r=run(s,'crmContactSave',{accountId:id,name,role});s=r.state;}
 const before=structuredClone(s.sales.customers[0].contacts);assert.equal(before.length,2);assert.ok(before.every(c=>c.id));
 s=run(s,'handoff',{id:'L1001',salesOwner:'se'}).state;
 assert.equal(crmData(s,current(s)).accounts[0].id,id);assert.equal(crmData(s,current(s)).leads.find(l=>l.id==='L1001').customerId,id);
 s.active='se';s=run(s,'salesCustomerSave',{...s.sales.customers[0],salesOwner:'se',contacts:before}).state;
 assert.deepEqual(s.sales.customers[0].contacts,before);assert.equal(s.sales.customers[0].crmOwner,'ce');
 s.active='ce';assert.equal(crmData(s,current(s)).contacts.length,2);
});
test('CRM scope and edited permissions protect account, contact, activity and import writes',()=>{
 const r=account(),s=r.state,id=r.id;s.active='ce2';assert.equal(crmData(s,current(s)).accounts.length,0);
 assert.match(apply(s,'crmContactSave',{accountId:id,name:'Other'}).error,/assigned/);
 s.active='ce3';assert.match(apply(s,'crmSegment',{id,segment:'Key account'}).error,/valid/);
 s.active='se';assert.match(apply(s,'crmAccountSave',{name:'Blocked'}).error,/disabled/);
 s.active='ce';s.permissions['CRM Executive'].edit=false;assert.match(apply(s,'crmAccountSave',{name:'Blocked'}).error,/disabled/);
 s.permissions['CRM Executive'].create=false;assert.match(apply(s,'crmImport',{rows:[valid]}).error,/disabled/);
});
test('an enquiry linked to an account carries the relationship into Sales without duplicating the account',()=>{
 let s=seed();const enquiry=s.enquiries[0];let r=run(s,'crmAccountSave',{name:'Patel Agro Exports',onBehalf:'Company',recordId:enquiry.id});s=r.state;const id=r.id;
 assert.equal(s.enquiries[0].customerId,id);r=run(s,'enquiryReview',{id:enquiry.id,outcome:'Send to Sales',salesOwner:'se'});s=r.state;
 assert.equal(s.leads.find(l=>l.id===r.id).customerId,id);assert.equal(s.sales.customers.length,1);assert.equal(crmData(s,current(s)).accounts.length,1);
});
test('manual calls and visits, explicit segments and department feedback do not send messages or create Operations work',()=>{
 let r=account(),s=r.state,id=r.id;
 r=run(s,'crmActivitySave',{title:'Discuss requirements',recordId:id,type:'WhatsApp',due:day(),notes:'Customer asked for a visit'});s=r.state;const activity=r.id;
 assert.equal(s.crm.activities[0].status,'Pending');s=run(s,'crmActivityDone',{id:activity}).state;assert.equal(s.crm.activities[0].status,'Done');
 assert.match(apply(s,'crmActivityDone',{}).error,/existing/);
 s=run(s,'crmActivitySave',{title:'Site visit',recordId:'L1001',type:'Field visit',due:day(1)}).state;
 s=run(s,'crmSegment',{id,segment:'Key account'}).state;assert.equal(s.sales.customers[0].segment,'Key account');
 r=run(s,'crmFeedbackSave',{accountId:id,title:'Follow-up requested',notes:'Check treatment feedback',department:'Operations',status:'Open'});s=r.state;
 assert.equal(s.crm.feedback[0].department,'Operations');assert.equal(s.orders.length,0);assert.equal(s.sales.activities.length,0);
 assert.ok(crmData(s,current(s)).history.some(e=>e.action==='CRM account saved'));
});
const valid={customer:'CSV Exports',onBehalf:'Company',phone:'9876543210',address:'Plot 1, Mundra',source:'GOOGLE',notes:'One call, then a visit\nAsk for "Ravi"',followUp:day()};
test('CSV import validates every row before saving, skips exact duplicates and round-trips quotes and newlines',()=>{
 let s=seed();const text=leadsCSV([valid]),parsed=parseLeadCSV(text);assert.equal(parsed.error,undefined);assert.equal(parsed.rows[0].notes,valid.notes);
 let r=apply(s,'crmImport',{rows:[valid,{...valid,customer:'Bad',email:'invalid'}]});assert.match(r.error,/Row 3/);assert.equal(r.state.leads.length,s.leads.length);
 r=run(s,'crmImport',{rows:[valid,valid]});s=r.state;assert.equal(r.imported,1);assert.equal(r.skipped,1);assert.equal(s.leads[0].stage,'New');assert.equal(s.leads[0].quote,null);
 r=run(s,'crmImport',{rows:[valid]});assert.equal(r.imported,0);assert.equal(r.skipped,1);
 assert.match(parseLeadCSV('customer,phone\nx,y').error,/headers/);assert.match(parseLeadCSV(text+'\n"broken').error,/closed/);
 const safe=leadsCSV([{...valid,customer:'=1+1',phone:'+919876543210'}]);assert.ok(safe.includes("\"'=1+1\""));assert.equal(parseLeadCSV(safe).rows[0].customer,'=1+1');
});
test('Sales role migration preserves employees and owners, merges old permissions and respects subsequent explicit choices',()=>{
 const s=seed();delete s.permissions.Sales;s.permissions['Sales Executive']={salesEdit:true,quote:true,approve:false};s.permissions['Sales Manager']={salesEdit:true,quote:true,approve:true};
 for(const u of s.users)if(u.role==='Sales')u.role=u.id==='sm'?'Sales Manager':'Sales Executive';const old=structuredClone(s.leads);
 const next=migrateWorkspace(s);assert.ok(next.users.every(u=>ROLES.includes(u.role)));assert.equal(next.users.length,s.users.length);assert.deepEqual(next.leads,old);assert.equal(next.permissions.Sales.approve,true);assert.equal(next.permissions['Sales Executive'],undefined);
 next.permissions.Sales.approve=false;assert.equal(migrateWorkspace(next).permissions.Sales.approve,false);
});
test('Sales uses direct essential leads; former Sales captures migrate once without losing documents or fields',()=>{
 let s=seed();s.active='se';let r=run(s,'salesLeadSave',{...valid,leadType:'SURVEY',contact:'Ravi',service:'Fumigation',serviceVariant:'40 Feet'});s=r.state;
 assert.equal(s.enquiries.length,2);assert.equal(s.leads[0].stage,'Handed off');assert.equal(s.leads[0].leadType,'SURVEY');assert.equal(s.leads[0].salesOwner,'se');assert.equal(s.leads[0].quote,null);
 assert.match(apply(s,'salesLeadSave',{...valid,address:''}).error,/required/);
 s.enquiries.unshift({id:'old-sales',department:'Sales',owner:'se',salesOwner:'se',team:'West',person:'Ravi',company:'Legacy',status:'New',commodity:'Rice',attachments:[{name:'request.txt',data:'data:text/plain;base64,eA=='}]});
 const next=migrateWorkspace(s),lead=next.leads.find(l=>l.enquiryId==='old-sales');assert.equal(lead.commodity,'Rice');assert.equal(lead.customer,'Legacy');assert.equal(next.enquiries[0].attachments[0].data,s.enquiries[0].attachments[0].data);assert.equal(lead.attachments[0].data,undefined);assert.deepEqual(migrateWorkspace(next),next);
});
