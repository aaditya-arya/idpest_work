import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,current,reason,enquiryReason} from './workspace-model.mjs';
import {withModuleExamples,exampleWrite,isExampleId} from './workspace-examples.mjs';
import {crmData,leadsCSV} from './crm-domain.mjs';
import {salesData,SALES_NAV} from './sales-domain.mjs';
import {CRM_NAV} from './crm-domain.mjs';
import {moduleGuide,MODULE_GUIDES} from './module-guides.mjs';
import {applicableRates} from './sales-pricing.mjs';

test('three linked display-only customer stories populate CRM and Sales without altering stored state',()=>{
 const stored=seed(),before=structuredClone(stored),s=withModuleExamples(stored,'2026-12-08'),crm=crmData(s,current(s)),sales=salesData(s,s.users.find(u=>u.id==='se'));
 assert.deepEqual(stored,before);assert.equal(stored.crm,undefined);assert.equal(stored.sales.customers.length,0);
 for(const rows of [crm.leads,crm.enquiries,crm.accounts,crm.contacts,crm.activities,crm.feedback,sales.leads,sales.customers,sales.activities,sales.rates,sales.contracts,sales.orders])assert.equal(rows.filter(r=>r.example).length,3);
 assert.equal(crm.activities.filter(r=>r.example&&['Meeting','Field visit'].includes(r.type)).length,3);
 for(const lead of s.leads.filter(l=>l.example)){assert.equal(s.enquiries.find(e=>e.id===lead.enquiryId).leadId,lead.id);assert.equal(s.orders.find(o=>o.id===lead.orderId).leadId,lead.id);assert.equal(s.sales.customers.find(a=>a.id===lead.customerId).contacts.length,1);assert.equal(lead.quote.status,'Accepted');}
 const exported=leadsCSV(crm.leads.filter(l=>!l.example));assert.ok(!exported.includes('Harbour Agro'));assert.deepEqual(withModuleExamples(stored,'2026-12-08'),s);assert.deepEqual(applicableRates(s,{team:'West',service:'Fumigation',serviceVariant:'20 Feet'}),[]);
});
test('Admin sees the same three examples across teams and every mutation reference can be rejected',()=>{
 const s=withModuleExamples(seed()),admin=s.users.find(u=>u.role==='Admin');
 assert.equal(crmData(s,admin).contacts.filter(r=>r.example).length,3);assert.equal(salesData(s,admin).orders.filter(r=>r.example).length,3);
 const lead=s.leads.find(l=>l.example);assert.match(reason(s,admin,'edit',lead),/read-only/);assert.match(enquiryReason(s,admin,s.enquiries.find(e=>e.example)),/read-only/);
 for(const key of ['id','accountId','customerId','recordId','leadId','originLeadId','rateId'])assert.equal(exampleWrite({[key]:lead.id}),true);
 assert.equal(exampleWrite({id:'L1001'}),false);assert.equal(isExampleId('L1001'),false);
});
test('every CRM and Sales module has a substantive guide including inputs, actions and outcomes',()=>{
 for(const [page] of [...CRM_NAV,...SALES_NAV]){const role=CRM_NAV.some(([id])=>id===page)?'CRM Executive':'Sales',guide=moduleGuide(page,role);assert.ok(guide.purpose.length>20);assert.ok(guide.steps.length>=3);assert.ok(guide.result.length>30);}
 for(const page of ['Overview','CRM','Admin CRM workspace','Admin Sales workspace','Activity','Team & access'])assert.ok(MODULE_GUIDES[page]);
 assert.equal(moduleGuide('Overview','Sales').title,'Sales Dashboard');assert.equal(moduleGuide('Overview','CRM Executive').title,'CRM Dashboard');
});
