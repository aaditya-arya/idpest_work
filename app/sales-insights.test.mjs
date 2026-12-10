import test from 'node:test';
import assert from 'node:assert/strict';
import {salesInsights,salesQueue,salesHistory} from './sales-insights.mjs';
import {salesData} from './sales-domain.mjs';
import {seed} from './workspace-model.mjs';
import {day} from './workspace-model.mjs';
import {createWorkspace,restoreWorkspace} from './initial-workspace.mjs';
import {commercialTotals} from './sales-pricing.mjs';
import {parsePestQuotation} from './pest-quotation.mjs';
import {parseFumigationQuotation} from './fumigation-quotation.mjs';
import {pendingQuotationSummary} from './overview-breakdown.mjs';
import {quotationViewMatches} from './sales-insights.mjs';

test('Admin quotation counts partition the same current queues opened by Sales filters',()=>{
 const state=createWorkspace(),date=day();
 const template=state.leads.find(l=>l.quote?.status==='Awaiting customer');
 state.leads.push({...template,id:'negotiated',quote:{...template.quote,status:'Negotiation'}});
 state.leads.push({...template,id:'expired',quote:{...template.quote,expiry:'2020-01-01'}});
 state.leads.push({...template,id:'deleted',deleted:true});
 const summary=pendingQuotationSummary(state,date);
 assert.equal(summary.stats.reduce((sum,s)=>sum+s.count,0),summary.records.length);
 assert.ok(summary.records.some(l=>l.id==='negotiated'));assert.ok(!summary.records.some(l=>['expired','deleted'].includes(l.id)));
 for(const stat of summary.stats)assert.deepEqual(stat.records.map(l=>l.id),salesData(state,{role:'Admin'}).leads.filter(l=>quotationViewMatches(l,stat.queue,date)).map(l=>l.id));
 assert.ok(!summary.records.some(l=>['Accepted','Rejected'].includes(l.quote.status)));
});

test('linked Sales starter records fill every chart month and retain valid quotation/order totals',()=>{
 const state=createWorkspace(),admin=state.users.find(u=>u.role==='Admin');
 const data=salesData(state,admin),starters=data.leads.filter(l=>l.originDepartment==='Sales');
 assert.equal(starters.length,24);
 for(const lead of starters){
  assert.ok(data.customers.some(c=>c.id===lead.customerId&&c.contacts.length));
  if(lead.quote){const parsed=lead.quote.pest?parsePestQuotation(lead.quote.pest):parseFumigationQuotation(lead.quote.fumigation);assert.equal(parsed.error,undefined,lead.customer+': '+parsed.error);}
  if(lead.orderId){const order=data.orders.find(o=>o.id===lead.orderId);assert.ok(order);assert.equal(order.value,commercialTotals(lead.quote).total);assert.deepEqual(order.quotation,lead.quote);assert.ok(order.createdAt.slice(0,10)<=day());}
 }
 for(const role of ['se','se3','admin']){
  const scoped=salesData(state,state.users.find(u=>u.id===role)),history=salesHistory(scoped.orders,day());
  assert.ok(history.buckets.every(bucket=>bucket.value>0&&bucket.count>0),role);assert.ok(scoped.activities.length);assert.ok(scoped.rates.length);assert.ok(scoped.contracts.length);
 }
});

test('Sales augmentation preserves an existing workspace, edits, deleted starters and later reloads',()=>{
 let state=createWorkspace();
 // Simulate a workspace saved before the Sales expansion, with user edits.
 state.leads=state.leads.filter(l=>l.originDepartment!=='Sales');state.sales.customers=state.sales.customers.filter(c=>!c.id.startsWith('ACCOUNT-START-'));
 state.sales.activities=[];state.sales.rates=[];state.sales.contracts=[];state.orders=state.orders.filter(o=>!o.id.startsWith('SO-START-'));delete state.salesStarterVersion;
 state.leads[0].notes='Keep the customer conversation entered by the employee';state.active='admin';const original=structuredClone(state.leads[0]);
 state=restoreWorkspace(state);assert.deepEqual(state.leads[0],original);assert.equal(state.active,'admin');
 const edited=state.leads.find(l=>l.originDepartment==='Sales');edited.notes='Edited after rollout';const removed=state.leads.findLast(l=>l.originDepartment==='Sales');state.leads=state.leads.filter(l=>l.id!==removed.id);
 const saved=structuredClone(state);assert.deepEqual(restoreWorkspace(state),saved);assert.equal(state.leads.find(l=>l.id===edited.id).notes,'Edited after rollout');assert.ok(!state.leads.some(l=>l.id===removed.id));
});

const today='2026-12-08';
test('monthly business chart uses dated confirmed orders and keeps undated and withdrawn orders separate',()=>{
 const result=salesHistory([{createdAt:'2026-12-01T10:00:00Z',value:500},{createdAt:'2026-10-05T10:00:00Z',value:200},{createdAt:'2026-12-02',value:900,status:'Withdrawn'},{value:99},{createdAt:'2025-10-01',value:1000}],today);
 assert.deepEqual(result.buckets.map(item=>item.key),['2026-07','2026-08','2026-09','2026-10','2026-11','2026-12']);assert.equal(result.total,700);assert.equal(result.undated,1);assert.equal(result.buckets.at(-1).count,1);
 const year=salesHistory([],'2027-02-08');assert.equal(year.buckets[0].key,'2026-09');assert.equal(year.buckets.at(-1).key,'2027-02');
});
test('sales queues partition leads, preserve accepted quotations after expiry and separate lost business',()=>{
 const leads=[
  {id:'new',value:100},
  {id:'draft',quote:{status:'Draft',amount:200,expiry:'2027-01-01'}},
  {id:'expired',quote:{status:'Awaiting customer',amount:300,expiry:'2026-12-01'}},
  {id:'accepted',quote:{status:'Accepted',amount:400,expiry:'2026-12-01'}},
  {id:'lost',salesStage:'Lost',value:900}
 ];
 const data={leads,activities:[{id:'done',status:'Done',due:'2026-12-01'},{id:'late',status:'Pending',due:'2026-12-07'}],orders:[{status:'Awaiting Operations',value:400},{status:'Withdrawn',value:900}]};
 const result=salesInsights(data,today);
 assert.equal(result.pipeline.reduce((sum,item)=>sum+item.count,0),leads.length);
 assert.equal(salesQueue(leads[2],today),'Expired');assert.equal(salesQueue(leads[3],today),'Accepted');assert.equal(salesQueue(leads[4],today),'Lost');
 assert.equal(result.pipelineValue,600);assert.equal(result.orderValue,400);assert.equal(result.acceptance,33);assert.equal(result.overdue,1);
});
test('dashboard uses the same team-scoped records as the Sales lists',()=>{
 const state=seed(),sales=state.users.find(person=>person.id==='se'),admin=state.users.find(person=>person.role==='Admin');
 const team=salesData(state,sales),all=salesData(state,admin);
 const teamInsights=salesInsights(team,today),adminInsights=salesInsights(all,today);
 assert.equal(teamInsights.leads.length,team.leads.length);assert.ok(team.leads.every(lead=>lead.team===sales.team));
 assert.ok(adminInsights.leads.length>=teamInsights.leads.length);
 const empty=salesInsights({leads:[],activities:[],orders:[]},today);assert.equal(empty.acceptance,0);assert.equal(empty.pipelineValue,0);assert.equal(empty.orders.length,0);
});
