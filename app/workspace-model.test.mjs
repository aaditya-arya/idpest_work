import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,current,visible,reason,apply,checkHandoff,missing} from './workspace-model.mjs';
test('15 realistic leads and five distinct role scopes',()=>{const s=seed();assert.equal(s.leads.length,15);for(const id of ['admin','cm','ce','sm','se']){s.active=id;const u=current(s),ls=s.leads.filter(l=>visible(s,u,l));assert.ok(ls.length);if(id==='ce')assert.ok(ls.every(l=>l.owner==='ce'));if(id==='cm')assert.ok(ls.every(l=>l.team==='West'));if(id==='se')assert.ok(ls.every(l=>l.salesOwner==='se'&&l.stage==='Handed off'));if(id==='sm')assert.ok(ls.every(l=>l.team==='West'&&l.stage==='Handed off'))}});
test('guided handoff blocks missing fields, locks CRM, and transfers Sales visibility',()=>{let r=apply(seed(),'create',{customer:'Vardhman Export Warehouse'}),s=r.state,id=r.id;assert.equal(missing(s.leads[0]).length,5);r=checkHandoff(s,id);s=r.state;assert.match(r.error,/Missing required/);assert.ok(s.guide.blocked);r=apply(s,'handoff',{id,salesOwner:'se'});assert.match(r.error,/Missing required/);r=apply(s,'edit',{id,customer:'Vardhman Export Warehouse',phone:'9876543210',siteType:'Warehouse',area:30000,service:'Export fumigation',source:'Referral',value:150000});s=r.state;assert.ok(s.guide.completed);s=apply(s,'handoff',{id,salesOwner:'se'}).state;assert.ok(s.guide.handed);assert.match(reason(s,current(s),'edit',s.leads[0]),/locked/);s=apply(s,'switch',{userId:'se'}).state;assert.ok(s.guide.switched);assert.ok(visible(s,current(s),s.leads[0]));assert.equal(reason(s,current(s),'quote',s.leads[0]),'');assert.ok(s.audit.some(a=>a.action==='Handed off to Sales'));});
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

