import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';
import {JSDOM} from 'jsdom';
import React,{act} from 'react';
import {seed as scenarioSeed} from './workspace-model.mjs';
import {createWorkspace,WORKSPACE_DATA_VERSION} from './initial-workspace.mjs';
import {pendingQuotationSummary} from './overview-breakdown.mjs';
import {workspaceReport,REPORT_TYPES} from './workspace-reports.mjs';
import {day} from './workspace-model.mjs';
const seed=()=>({...scenarioSeed(),dataVersion:WORKSPACE_DATA_VERSION,salesStarterVersion:1});

// Compile the actual UI graph for a real React DOM test; no browser driver or
// copy of the controls is involved. Temporary modules stay inside this repo.
fs.mkdirSync(path.resolve('outputs'),{recursive:true});
const directory=fs.mkdtempSync(path.resolve('outputs/control-tests-')),generated=[],cache=new Map();
function compile(file){
 file=path.resolve(file);if(!/\.[jt]sx$/.test(file))return pathToFileURL(file).href;
 if(cache.has(file))return cache.get(file);
 const output=path.join(directory,`${cache.size}.mjs`),url=pathToFileURL(output).href;cache.set(file,url);generated.push(output);
 let source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText;
 source=source.replace(/(from\s*['"])(\.[^'"]+)(['"])/g,(_,before,spec,after)=>{
  const base=path.resolve(path.dirname(file),spec),target=['','.jsx','.tsx','.mjs','.js','.ts'].map(ext=>base+ext).find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());if(!target)throw Error(`Cannot resolve ${spec}`);return before+compile(target)+after;
 });source=source.replace(/\bimport\((['"])(\.[^'"]+)\1\)/g,(_,quote,spec)=>{const target=path.resolve(path.dirname(file),spec);return 'import('+quote+compile(target)+quote+')';});fs.writeFileSync(output,source);return url;
}
const dom=new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>',{url:'http://localhost/'});
for(const key of ['window','document','HTMLElement','Element','Node','Event','MouseEvent','KeyboardEvent','FormData','localStorage'])Object.defineProperty(globalThis,key,{configurable:true,value:dom.window[key]});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
window.matchMedia=query=>({matches:query.includes('min-width')||query.includes('prefers-reduced-motion'),addEventListener(){},removeEventListener(){}});
window.scrollTo=()=>{};window.HTMLElement.prototype.scrollTo=function({top=0,left=0}){this.scrollTop=top;this.scrollLeft=left;};
let observers=0;globalThis.ResizeObserver=window.ResizeObserver=class {constructor(){observers++;throw Error('Controls must not start a resize observer.');}};
const {createRoot}=await import('react-dom/client'),Select=(await import(compile('app/components/workspace-select.jsx'))).default,LeadFields=(await import(compile('app/components/enquiries.jsx'))).LeadFields,Sidebar=(await import(compile('app/components/workspace-sidebar.jsx'))).default,Workspace=(await import(compile('app/components/workspace.jsx'))).default;
const PestQuotationEditor=(await import(compile('app/components/pest-quotation.jsx'))).PestQuotationEditor;
const DateControl=(await import(compile('app/components/workspace-date.jsx'))).default;
const LivePreview=(await import(compile('app/components/live-quotation-preview.jsx'))).default;
const {createPestDraft}=await import('./pest-quotation.mjs');
const h=React.createElement;
const click=async element=>{assert.ok(element,'Expected a clickable control');await act(async()=>element.click());};
const set=async(element,value)=>{assert.ok(element,'Expected a form field');await act(async()=>{const proto=element.tagName==='TEXTAREA'?window.HTMLTextAreaElement.prototype:element.tagName==='SELECT'?window.HTMLSelectElement.prototype:window.HTMLInputElement.prototype;Object.getOwnPropertyDescriptor(proto,'value').set.call(element,value);element.dispatchEvent(new Event(element.tagName==='SELECT'?'change':'input',{bubbles:true}));});};
let root;
async function render(element){root=createRoot(document.querySelector('#root'));await act(async()=>root.render(element));}
async function cleanup(){if(root)await act(async()=>root.unmount());root=null;localStorage.clear();}
test.after(async()=>{await cleanup();dom.window.close();for(const file of generated)fs.unlinkSync(file);fs.rmdirSync(directory);});
test.afterEach(cleanup);

test('real company PDFs switch format, refresh the viewer and unmount cleanly',async()=>{
 const previousFetch=globalThis.fetch;globalThis.fetch=async url=>new Response(fs.readFileSync(path.resolve('public',String(url).replace(/^\//,''))));
 try{
  const exporter={pest:createPestDraft({customer:'Preview Switching Exporter',address:'Mundra'},'exporter'),discount:0,amount:0,taxPercent:null},detailed={...exporter,pest:createPestDraft({customer:'Preview Switching Exporter',address:'Mundra'},'detailed')};
  const ready=async()=>{for(let tries=0;tries<160&&!document.querySelector('.quote-preview-status.ready');tries++)await act(async()=>new Promise(resolve=>setTimeout(resolve,50)));assert.equal(document.querySelector('.quote-preview-status').textContent,'Up to date');};
  await render(h(LivePreview,{quote:exporter,step:'customer'}));await ready();const first=document.querySelector('iframe').src;assert.ok(first.includes('blob:'));assert.match(document.querySelector('.quote-preview-page-tools').textContent,/1 \/ 3/);
  await act(async()=>root.render(h(LivePreview,{quote:detailed,step:'customer'})));await ready();assert.notEqual(document.querySelector('iframe').src,first);assert.match(document.querySelector('.quote-preview-page-tools').textContent,/1 \/ 5/);
  await act(async()=>root.render(h(LivePreview,{quote:exporter,step:'customer'})));await ready();assert.match(document.querySelector('.quote-preview-page-tools').textContent,/1 \/ 3/);await cleanup();assert.equal(document.querySelector('iframe'),null);
 }finally{globalThis.fetch=previousFetch;}
});

test('Sales uses five modules and the lead keeps editable activities, separate stage and shared contacts visible to Admin',async()=>{
 const state=createWorkspace();state.active='se';const lead=state.leads.find(l=>l.stage==='Handed off'&&!l.quote&&l.customerId);assert.ok(lead);const crmStatus=lead.crmStatus,crmStage=lead.stage,accounts=state.sales.customers.length;localStorage.setItem('idpest-workspace-v1',JSON.stringify(state));await render(h(Workspace));
 const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text),stored=()=>JSON.parse(localStorage.getItem('idpest-workspace-v1'));
 for(const label of ['Follow-ups & Activities','Customers & Contacts','Rate Cards & Services','Contracts & Agreements'])assert.equal(document.querySelector('aside nav button[aria-label="'+label+'"]'),null);
 await click(document.querySelector('nav button[aria-label=Leads]'));await click([...document.querySelectorAll('tbody .record')].find(b=>b.textContent===lead.customer));assert.equal(document.querySelectorAll('.sales-unified-tabs [role=tab]').length,5);
 await click(button('Update stage'));await set(document.querySelector('[name=salesStage]'),'Under review');await click(button('Save Sales stage'));assert.ok(document.querySelector('.sales-commercial-progress h3').textContent.includes('Under review'));assert.equal(stored().leads.find(l=>l.id===lead.id).crmStatus,crmStatus);assert.equal(stored().leads.find(l=>l.id===lead.id).stage,crmStage);
 await click(document.querySelector('[role=tab][id$=activity]'));await click(button('Log activity'));await set(document.querySelector('[name=title]'),'Confirm loading schedule');await set(document.querySelector('[name=notes]'),'25 containers are ready for treatment.');await click(button('Save activity'));assert.ok(document.querySelector('[role=tabpanel]').textContent.includes('Confirm loading schedule'));
 await click(document.querySelector('[role=tab][id$=customer]'));await click(button('Add contact'));await set(document.querySelector('[name=name]'),'Shared Site Supervisor');await set(document.querySelector('[name=email]'),'site@example.com');await click(button('Save contact'));assert.ok(document.querySelector('[role=tabpanel]').textContent.includes('Shared Site Supervisor'));assert.equal(stored().sales.customers.length,accounts);
 await click(button('Close'));assert.equal(document.querySelector('[role=dialog]'),null);await set(document.querySelector('[aria-label="Commercial stage"]'),'Under review');assert.ok([...document.querySelectorAll('tbody .record')].some(b=>b.textContent===lead.customer));await set(document.querySelector('aside select'),'Admin');await click(document.querySelector('nav button[aria-label="Sales workspace"]'));assert.equal(document.querySelectorAll('.admin-sales-tabs>button:not(.sales-pricing-settings)').length,5);assert.ok(button('Pricing settings'));await click([...document.querySelectorAll('.admin-sales-tabs button')].find(b=>b.textContent==='Leads'));await click([...document.querySelectorAll('tbody .record')].find(b=>b.textContent===lead.customer));await click(document.querySelector('[role=tab][id$=activity]'));assert.ok(document.querySelector('[role=tabpanel]').textContent.includes('Confirm loading schedule'));await click(document.querySelector('[role=tab][id$=customer]'));assert.ok(document.querySelector('[role=tabpanel]').textContent.includes('Shared Site Supervisor'));
});

test('Admin job breakdown shows company, work, technician and next action and filters by technician',async()=>{
 const state=createWorkspace();state.active='admin';localStorage.setItem('idpest-workspace-v1',JSON.stringify(state));await render(h(Workspace));await click(document.querySelector('nav button[aria-label=Overview]'));await click(document.querySelector('.master-metric-jobs .glance-stat'));
 const table=document.querySelector('.admin-jobs-table');assert.ok(table);assert.deepEqual([...table.querySelectorAll('th')].map(n=>n.textContent),['Company / site','Service / scope','Assigned technician','Schedule / location','Job stage','Next action']);const name=table.querySelector('tbody tr td:nth-child(3)').textContent;await set(document.querySelector('[aria-label="Filter by technician"]'),name);assert.ok(table.querySelector('tbody tr'));assert.ok([...table.querySelectorAll('tbody tr')].every(row=>row.children[2].textContent===name));await click(table.querySelector('tbody .record'));assert.ok(document.querySelector('[role=dialog]').textContent.includes(name));
});

test('a new Sales requirement reuses the shared CRM customer rather than creating a second account',async()=>{
 const state=createWorkspace();state.active='se';const account=state.sales.customers.find(c=>c.team==='West'&&c.phone&&c.address);assert.ok(account);localStorage.setItem('idpest-workspace-v1',JSON.stringify(state));await render(h(Workspace));
 await click(document.querySelector('nav button[aria-label=Leads]'));await click([...document.querySelectorAll('button')].find(b=>b.textContent==='New lead'));await set(document.querySelector('[aria-label="Existing customer"]'),account.id);assert.equal(document.querySelector('[name=customer]').value,account.name);assert.equal(document.querySelector('[name=customerId]').value,account.id);await set(document.querySelector('[name=service]'),'Fumigation');await set(document.querySelector('[name=serviceVariant]'),'20 Feet');await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Save lead'));
 const saved=JSON.parse(localStorage.getItem('idpest-workspace-v1'));assert.equal(saved.sales.customers.length,state.sales.customers.length);const created=saved.leads.find(l=>!state.leads.some(before=>before.id===l.id));assert.equal(created.customerId,account.id);assert.equal(created.customer,account.name);assert.equal(created.originDepartment,'Sales');
});

test('themed date calendar submits actual dates, enforces limits, retains time and closes with Escape',async()=>{
 let submitted,changes=0;
 await render(h('form',{onSubmit:e=>{e.preventDefault();submitted=Object.fromEntries(new FormData(e.currentTarget));}},h(DateControl,{name:'followUp',defaultValue:'2026-12-10',min:'2026-12-05',max:'2026-12-20',required:true,onChange:()=>changes++}),h('button',{type:'submit'},'Save')));
 await click(document.querySelector('.workspace-date-trigger'));assert.ok(document.querySelector('.workspace-date-popup'));assert.equal(document.querySelector('[data-date="2026-12-01"]').disabled,true);assert.equal(document.querySelector('[aria-label="Next month"]').disabled,true);
 await click(document.querySelector('[data-date="2026-12-12"]'));assert.equal(document.querySelector('input').value,'2026-12-12');assert.equal(changes,1);assert.equal(document.querySelector('.workspace-date-popup'),null);assert.equal(document.activeElement,document.querySelector('.workspace-date-trigger'));
 await click(document.querySelector('button[type=submit]'));assert.equal(submitted.followUp,'2026-12-12');
 await click(document.querySelector('.workspace-date-trigger'));await act(async()=>document.querySelector('.workspace-date-popup').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));assert.equal(document.querySelector('.workspace-date-popup'),null);
 await cleanup();await render(h(DateControl,{name:'visit',type:'datetime-local',defaultValue:'2026-12-10T14:30'}));await click(document.querySelector('.workspace-date-trigger'));await click(document.querySelector('[data-date="2026-12-11"]'));assert.equal(document.querySelector('input').value,'2026-12-11T14:30');assert.equal(observers,0);
});

test('Executive lead profile stays compact and transfers edited requirements to Sales and Admin',async()=>{
 const state=createWorkspace();localStorage.setItem('idpest-workspace-v1',JSON.stringify(state));await render(h(Workspace));
 const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text),stored=()=>JSON.parse(localStorage.getItem('idpest-workspace-v1'));
 await click(button('New lead'));
 for(const [name,value]of Object.entries({customer:'Workflow Rice Exports',contact:'Ravi Shah',phone:'9876543232',address:'Plot 30, Mundra',source:'GOOGLE',service:'Fumigation',serviceVariant:'20 Feet',followUp:day(2)}))await set(document.querySelector('[name='+name+']'),value);
 await click(document.querySelector('[role=dialog] button[type=submit]'));const id=stored().leads.find(l=>l.customer==='Workflow Rice Exports').id;
 if(!document.querySelector('.crm-profile'))await click([...document.querySelectorAll('tbody .record')].find(b=>b.textContent==='Workflow Rice Exports'));
 assert.equal(document.querySelector('.drawer-heading h2').textContent,'Workflow Rice Exports');assert.equal(document.querySelector('.crm-profile-identity h3'),null);
 await click(document.querySelector('[aria-label="Maximize details"]'));assert.ok(document.querySelector('.crm-profile-dialog.is-maximized'));assert.equal(document.querySelector('.drawer-context').textContent,'Lead record');
 for(const title of ['Needs','Activity','Contacts','Overview']){await click([...document.querySelectorAll('[role=tab]')].find(b=>b.textContent.startsWith(title)));assert.equal(document.querySelector('[role=tab][aria-selected=true] .crm-tab-label').textContent,title);assert.ok(document.querySelector('[role=tab][aria-selected=true] svg'));}
 await click([...document.querySelectorAll('[role=tab]')].find(b=>b.textContent==='Needs'));await click(button('Edit requirements'));await set(document.querySelector('[name=potentialVolume]'),'80 containers / month');await set(document.querySelector('[name=notes]'),'Treat rice containers before loading.');await click(button('Save requirements'));
 await click(button('Confirm & send to Sales'));await set(document.querySelector('[name=salesOwner]'),'se');await click(document.querySelector('[role=dialog] button[type=submit]'));
 assert.equal(stored().leads.find(l=>l.id===id).stage,'Handed off');
 if(document.querySelector('[aria-label="Close dialog"]'))await click(document.querySelector('[aria-label="Close dialog"]'));
 await set(document.querySelector('aside select'),'Sales');await click(document.querySelector('nav button[aria-label=Leads]'));let row=[...document.querySelectorAll('tbody tr')].find(r=>r.textContent.includes('Workflow Rice Exports'));assert.ok(row,'Handed-off lead is visible to Sales');await click(row.querySelector('.record'));assert.ok(document.querySelector('[role=dialog]').textContent.includes('Workflow Rice Exports'));await click(document.querySelector('[aria-label="Close dialog"]'));
 await set(document.querySelector('aside select'),'Admin');await click(document.querySelector('nav button[aria-label=CRM]'));await click([...document.querySelectorAll('.crm-module-tabs button')].find(b=>b.textContent==='Leads'));row=[...document.querySelectorAll('tbody tr')].find(r=>r.textContent.includes('Workflow Rice Exports'));assert.ok(row,'Same lead is visible in Admin CRM');await click(row.querySelector('.record'));await click([...document.querySelectorAll('[role=tab]')].find(b=>b.textContent==='Needs'));assert.ok(document.querySelector('[role=tabpanel]').textContent.includes('80 containers / month'));assert.ok(document.querySelector('[role=tabpanel]').textContent.includes('Treat rice containers before loading.'));await click(document.querySelector('[aria-label="Close dialog"]'));
 await click(document.querySelector('nav button[aria-label="Sales workspace"]'));await click([...document.querySelectorAll('.admin-sales-tabs button')].find(b=>b.textContent==='Leads'));assert.ok([...document.querySelectorAll('tbody tr')].some(r=>r.textContent.includes('Workflow Rice Exports')));assert.equal(stored().leads.filter(l=>l.id===id).length,1);assert.equal(observers,0);
});

test('CRM report shortcuts open real scoped registers and the call report can review prior days',async()=>{
 const state=createWorkspace(),lead=state.leads[0];state.crm.activities.push({id:'previous-call',recordId:lead.id,customer:lead.customer,owner:lead.owner,team:lead.team,type:'Call',title:'Yesterday follow-up proof',status:'Done',due:day(-1),completedAt:day(-1)+'T10:00:00+05:30'});
 localStorage.setItem('idpest-workspace-v1',JSON.stringify(state));await render(h(Workspace));
 await click(document.querySelector('nav button[aria-label="CRM Dashboard"]'));assert.equal(document.querySelectorAll('.crm-report-shortcuts .report-library-card').length,6);assert.equal(document.querySelectorAll('.crm-report-shortcuts .report-library-icon svg').length,6);
 await click(document.querySelector('[aria-label="Open Pending follow-ups"]'));assert.equal(document.querySelector('.reports-heading h1').textContent,'Pending follow-ups');assert.equal(document.querySelector('details.report-supporting-context').open,false);
 for(const [type,title]of REPORT_TYPES.CRM){
  await click([...document.querySelectorAll('.report-type-tabs button')].find(b=>b.textContent===title));
  assert.equal(document.querySelectorAll('.report-register tbody tr').length,workspaceReport(state,state.users.find(u=>u.id===state.active),'CRM',{type}).rows.length,title);
 }
 await click([...document.querySelectorAll('.report-type-tabs button')].find(b=>b.textContent==='Daily calling report'));assert.ok(!document.querySelector('.report-register').textContent.includes('Yesterday follow-up proof'));
 await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Last 7 days'));assert.ok(document.querySelector('.report-register').textContent.includes('Yesterday follow-up proof'));
 await click(document.querySelector('.report-library-back'));assert.equal(document.querySelectorAll('.report-library-card').length,6);assert.equal(document.querySelector('.report-controls'),null);
});

test('CRM Executive salutation is the first lead field and survives saving and reopening',async()=>{
 const state=createWorkspace();localStorage.setItem('idpest-workspace-v1',JSON.stringify(state));await render(h(Workspace));
 await click([...document.querySelectorAll('button')].find(b=>b.textContent==='New lead'));
 const form=document.querySelector('[role=dialog] form');assert.equal(form.querySelector('.formgrid select').name,'salutation');await set(form.querySelector('[name=salutation]'),'Dr.');
 for(const [name,value]of Object.entries({customer:'Salutation customer',contact:'Nisha Shah',phone:'9876543299',address:'Plot 12, Ahmedabad',source:'GOOGLE'}))await set(form.querySelector('[name='+name+']'),value);
 await click(form.querySelector('button[type=submit]'));assert.equal(document.querySelector('.form-validation-errors'),null);const saved=JSON.parse(localStorage.getItem('idpest-workspace-v1')),lead=saved.leads.find(l=>l.customer==='Salutation customer');assert.equal(lead.salutation,'Dr.');assert.equal(lead.contact,'Nisha Shah');
 const row=[...document.querySelectorAll('tbody .record')].find(b=>b.textContent==='Salutation customer');if(document.querySelector('[role=dialog]'))await click([...document.querySelectorAll('[role=dialog] button')].find(b=>b.textContent==='Close'));await click(row);assert.ok(document.querySelector('[role=dialog]').textContent.includes('Dr. Nisha Shah'));
});

test('Admin overview quotation tiles open their exact Sales queue and existing job/payment drilldowns still work',async()=>{
 const state=createWorkspace();state.active='admin';localStorage.setItem('idpest-workspace-v1',JSON.stringify(state));await render(h(Workspace));
 const home=()=>click(document.querySelector('nav button[aria-label=Overview]'));
 await home();assert.equal(document.querySelector('[aria-label="Pending enquiries"]'),null);
 const summary=pendingQuotationSummary(state);
 for(const stat of summary.stats){
  const card=document.querySelector('.master-metric-quotations'),tile=[...card.querySelectorAll('.glance-stat')].find(b=>b.querySelector('.glance-stat-label').textContent===stat.label);
  assert.equal(Number(tile.querySelector('strong').textContent),stat.count);assert.ok(tile.querySelector('.glance-stat-icon[aria-hidden=true]'));
  await click(tile);assert.equal(document.querySelector('select[aria-label="Commercial stage"]').value,stat.queue);assert.equal(document.querySelectorAll('table[aria-label="Sales quotations"] tbody tr').length,stat.count);await home();
 }
 const payment=document.querySelector('.master-metric-payments');assert.match(payment.querySelector('.glance-hint').textContent,/unpaid invoices/);
 const overdue=payment.querySelector('.glance-stat'),expectedPayments=Number(overdue.querySelector('strong').textContent);await click(overdue);assert.equal(document.querySelectorAll('.workspace-record-table tbody tr').length,expectedPayments);await home();
 const completed=document.querySelector('.master-metric-jobs .glance-stat'),expectedJobs=Number(completed.querySelector('strong').textContent);await click(completed);assert.equal(document.querySelectorAll('.workspace-record-table tbody tr').length,expectedJobs);
});

test('native dropdowns retain saved custom choices, required validation, focus and submitted values without resize observers',async()=>{
 let changes=0,submitted;
 await render(h('form',{onSubmit:e=>{e.preventDefault();submitted=Object.fromEntries(new FormData(e.currentTarget));}},h(Select,{name:'source',defaultValue:'Custom referral',required:true,onChange:()=>changes++},h('option',{value:''},'Select'),h('optgroup',{label:'Sources'},h('option',null,'GOOGLE'))),h('input',{name:'notes'}),h('button',{type:'submit'},'Save')));
 const select=document.querySelector('select');assert.equal(select.value,'Custom referral');await set(select,'GOOGLE');assert.equal(changes,1);document.querySelector('input').focus();await set(document.querySelector('input'),'Still editable');assert.equal(document.activeElement,document.querySelector('input'));await click(document.querySelector('button[type=submit]'));assert.deepEqual(submitted,{source:'GOOGLE',notes:'Still editable'});
 await set(select,'');assert.equal(select.validity.valueMissing,true);assert.equal(observers,0);
});
test('essential lead form supports editing, custom source/type and service changes without shipment fields',async()=>{
 let result;await render(h('form',{onSubmit:e=>{e.preventDefault();result=Object.fromEntries(new FormData(e.currentTarget));}},h(LeadFields),h('button',{type:'submit'},'Save')));
 for(const [name,value] of Object.entries({customer:'ABC Exports',phone:'9876543210',address:'Mundra',contact:'Ravi'}))await set(document.querySelector(`[name="${name}"]`),value);
 await set(document.querySelector('[name=source]'),'__custom__');await set(document.querySelector('input[name=source]'),'Association referral');await set(document.querySelector('[name=leadType]'),'SURVEY');await set(document.querySelector('[name=service]'),'Fumigation');await set(document.querySelector('[name=serviceVariant]'),'40 Feet');
 await click(document.querySelector('button[type=submit]'));assert.equal(result.source,'Association referral');assert.equal(result.leadType,'SURVEY');assert.equal(result.serviceVariant,'40 Feet');assert.equal(document.querySelector('[name=address]').required,true);
 for(const name of ['commodity','gstin','probability','vessel','booking','certification','requiredDate'])assert.equal(document.querySelector(`[name="${name}"]`),null);assert.equal(observers,0);
});
test('collapsed role selection remains available and repeated sidebar toggles preserve navigation without measuring loops',async()=>{
 let toggles=0,selected,expanded=false;const users=seed().users;
 const draw=()=>h(Sidebar,{items:[['Overview',()=>h('span'),'Overview'],['Leads',()=>h('span'),'Leads']],page:'Leads',user:users.find(u=>u.id==='ce'),users,expanded,theme:'light',onToggle:()=>{expanded=!expanded;toggles++;root.render(draw());},onNavigate:()=>{},onSearch:()=>{},onSwitchRole:role=>{selected=role;},onReset:()=>{},onToggleTheme:()=>{}});
 await render(draw());const node=document.querySelector('aside');await set(document.querySelector('aside select'),'Sales');assert.equal(selected,'Sales');assert.equal(expanded,false);assert.equal(toggles,0);
 for(let i=0;i<20;i++)await click(document.querySelector('.sidebar-toggle'));assert.equal(toggles,20);assert.equal(document.querySelector('aside'),node);assert.equal(document.querySelector('[aria-current=page]').getAttribute('aria-label'),'Leads');assert.equal(observers,0);
});
test('CRM pages mount, save a shared account and contact, then navigate back with editable forms',async()=>{
 localStorage.setItem('idpest-workspace-v1',JSON.stringify(seed()));await render(h(Workspace));
 const nav=label=>document.querySelector(`nav button[aria-label="${label}"]`),button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text);
 for(const label of ['Customers','Follow-ups & Activities','CRM Reports','CRM Dashboard','Leads']){await click(nav(label));assert.ok(document.querySelector('main'));}
 await click(nav('Customers'));await click(button('New customer'));await set(document.querySelector('[name=name]'),'DOM Account');await click(button('Save customer'));assert.ok(!document.querySelector('[role=dialog]'));assert.ok(document.body.textContent.includes('DOM Account'));

 await click([...document.querySelectorAll('tbody .record')].find(n=>n.textContent==='DOM Account'));await click([...document.querySelectorAll('[role=tab]')].find(n=>n.textContent.startsWith('Contacts')));await click(button('Add contact'));await set(document.querySelector('[name=name]'),'DOM Contact');await click(button('Save contact'));assert.ok(document.body.textContent.includes('DOM Contact'));await click(button('Close'));assert.equal(observers,0);
});
test('Sales creates a lead directly and edits it through the row action without losing the sidebar or form focus',async()=>{
 const s=seed();s.active='se';localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text);
 assert.equal(document.querySelector('nav button[aria-label=Enquiries]'),null);
 for(const label of ['Leads','Quotations','Sales Orders','Sales Reports'])await click(document.querySelector(`nav button[aria-label="${label}"]`));
 await click(document.querySelector('nav button[aria-label=Leads]'));const sidebar=document.querySelector('aside');await click(button('New lead'));
 for(const [name,value] of Object.entries({customer:'DOM Sales Lead',phone:'9876543210',address:'Plot 2, Mundra'}))await set(document.querySelector(`[name="${name}"]`),value);
 await set(document.querySelector('[name=source]'),'GOOGLE');await click(button('Save lead'));assert.equal(document.querySelector('[role=dialog]'),null);assert.equal(document.querySelector('aside'),sidebar);
 const row=[...document.querySelectorAll('tr')].find(row=>row.textContent.includes('DOM Sales Lead'));await click([...row.querySelectorAll('button')].find(b=>b.textContent==='Edit lead'));assert.equal(document.querySelectorAll('[role=dialog]').length,1);
 const input=document.querySelector('[name=phone]');input.focus();await set(input,'9876543222');await set(document.querySelector('[name=source]'),'JUSTDIAL');assert.equal(document.querySelector('[name=phone]'),input);await click(button('Save lead details'));
 const saved=JSON.parse(localStorage.getItem('idpest-workspace-v1')).leads.find(l=>l.customer==='DOM Sales Lead');assert.equal(saved.phone,'9876543222');assert.equal(saved.source,'JUSTDIAL');assert.equal(saved.quote,null);assert.equal(document.querySelector('aside'),sidebar);assert.equal(observers,0);
});
test('themed dropdown opens above dialog content, supports keyboard selection and closes on Escape without a resize observer',async()=>{
 let value;await render(h(Select,{name:'source',defaultValue:'GOOGLE',onChange:e=>{value=e.target.value;}},h('option',null,'GOOGLE'),h('option',{disabled:true},'Unavailable'),h('option',null,'JUSTDIAL')));
 const button=document.querySelector('[role=combobox]');assert.ok(button.querySelector('.workspace-select-arrow'));button.focus();await click(button);assert.equal(button.getAttribute('aria-expanded'),'true');assert.ok(document.body.querySelector('[role=listbox]'));
 await act(async()=>button.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown',bubbles:true,cancelable:true})));await act(async()=>button.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true})));
 assert.equal(value,'JUSTDIAL');assert.equal(document.querySelector('select').value,'JUSTDIAL');assert.equal(document.querySelector('[role=listbox]'),null);assert.equal(document.activeElement,button);
 await click(button);await act(async()=>button.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));assert.equal(document.querySelector('[role=listbox]'),null);assert.equal(observers,0);
});
test('required themed controls block an empty submission, focus their visible trigger and recover after choosing an option',async()=>{
 let submitted=false;await render(h('form',{onSubmit:e=>{e.preventDefault();submitted=true;}},h(Select,{name:'source',required:true},h('option',{value:''},'Select source'),h('option',null,'GOOGLE')),h('button',{type:'submit'},'Save')));
 const combo=document.querySelector('[role=combobox]');await click(document.querySelector('button[type=submit]'));assert.equal(submitted,false);assert.equal(document.activeElement,combo);assert.equal(combo.getAttribute('aria-invalid'),'true');
 await click(combo);await click([...document.querySelectorAll('[role=option]')].find(option=>option.textContent==='GOOGLE'));await click(document.querySelector('button[type=submit]'));assert.equal(submitted,true);assert.equal(combo.hasAttribute('aria-invalid'),false);
});
test('Escape closes a dropdown inside a form without closing the record drawer',async()=>{
 localStorage.setItem('idpest-workspace-v1',JSON.stringify(seed()));await render(h(Workspace));await click(document.querySelector('nav button[aria-label="Customers"]'));await click([...document.querySelectorAll('button')].find(b=>b.textContent==='New customer'));
 const dialog=document.querySelector('[role=dialog]'),combo=dialog.querySelector('[role=combobox]');combo.focus();await click(combo);assert.ok(document.querySelector('[role=listbox]'));
 await act(async()=>combo.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));assert.equal(document.querySelector('[role=listbox]'),null);assert.equal(document.querySelector('[role=dialog]'),dialog);assert.equal(document.activeElement,combo);assert.equal(observers,0);
});

test('Admin Sales dashboard opens the exact queue and previews a lead without replacing the list',async()=>{
 const s=seed();s.active='admin';localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 await click(document.querySelector('nav button[aria-label="Sales workspace"]'));
 assert.equal(document.querySelectorAll('.sales-heading h1').length,1);assert.ok(document.querySelector('.sales-kpi-strip'));assert.equal(document.querySelector('.example-preview-banner'),null);
 const bar=[...document.querySelectorAll('.sales-kpi')].find(button=>button.textContent.includes('Approval')),expected=Number(bar.querySelector('strong').textContent);
 await click(bar);assert.equal(document.querySelector('select[aria-label="Commercial stage"]').value,'Pending approval');assert.equal(document.querySelectorAll('table[aria-label="Sales quotations"] tbody tr').length,expected);
 const table=document.querySelector('table[aria-label="Sales quotations"]'),row=table.querySelector('tbody tr');assert.ok(row);const name=row.querySelector('.record').textContent;
 await click(row.querySelector('.record'));await click(document.querySelector('[role=tab][id$=details]'));assert.equal(document.querySelector('table[aria-label="Sales quotations"]'),table);assert.equal(document.querySelectorAll('[role=dialog]').length,1);assert.equal(document.querySelector('[role=dialog] h2').textContent,'Lead Preview');assert.equal(document.querySelector('.sales-preview-identity strong').textContent,name);
 assert.ok(document.querySelector('.sales-preview-meta'));assert.ok(document.querySelector('.sales-stage-progress'));assert.ok(document.querySelector('.sales-preview-section'));assert.equal(document.querySelectorAll('.sales-unified-tabs [role=tab]').length,5);
 await click(document.querySelector('[aria-label="Maximize details"]'));assert.ok(document.querySelector('.record-drawer.is-maximized'));await click(document.querySelector('[aria-label="Restore side panel"]'));assert.equal(document.querySelector('.record-drawer.is-maximized'),null);
 await click([...document.querySelectorAll('[role=dialog] button')].find(button=>button.textContent==='Close'));assert.equal(document.querySelector('[role=dialog]'),null);assert.equal(document.querySelector('table[aria-label="Sales quotations"]'),table);
});

test('forms show validation only after submission and retain useful errors until corrected',async()=>{
 const s=seed();s.active='se';localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 await click(document.querySelector('nav button[aria-label="Leads"]'));await click([...document.querySelectorAll('button')].find(button=>button.textContent==='New lead'));
 const dialog=document.querySelector('[role=dialog]');assert.equal(dialog.querySelector('.form-validation-guidance'),null);assert.equal(dialog.querySelector('.form-validation-errors'),null);
 await click(dialog.querySelector('button[type=submit]'));assert.match(dialog.querySelector('.form-validation-errors').textContent,/enter a value/);assert.ok(document.querySelector('[role=dialog]'));
 for(const [name,value] of Object.entries({customer:'Validation customer',phone:'9876543299',address:'Plot 9, Mundra',email:'incorrect'}))await set(dialog.querySelector(`[name="${name}"]`),value);
 await set(dialog.querySelector('[name=source]'),'GOOGLE');await click(dialog.querySelector('button[type=submit]'));assert.match(dialog.querySelector('.form-validation-errors').textContent,/valid email address/);
 await set(dialog.querySelector('[name=email]'),'purchase@example.com');await click(dialog.querySelector('button[type=submit]'));assert.equal(document.querySelector('[role=dialog]'),null);
 const saved=JSON.parse(localStorage.getItem('idpest-workspace-v1'));assert.ok(saved.leads.some(lead=>lead.customer==='Validation customer'));assert.equal(observers,0);
});

test('Sales references have a segmented gauge, monthly bars, selection actions and live search',async()=>{
 const s=seed();s.active='se';localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 assert.equal(document.querySelectorAll('.sales-gauge path').length,16);assert.equal(document.querySelectorAll('.sales-chart-column').length,6);
 await set(document.querySelector('[aria-label="Business chart period"]'),'3');assert.equal(document.querySelectorAll('.sales-chart-column').length,3);await set(document.querySelector('[aria-label="Business chart period"]'),'6');
 const bars=document.querySelectorAll('.sales-chart-column');assert.equal(document.querySelector('[role=tooltip]'),null);await act(async()=>bars[0].dispatchEvent(new MouseEvent('mouseover',{bubbles:true})));assert.ok(document.querySelector('[role=tooltip]'));await act(async()=>bars[0].dispatchEvent(new MouseEvent('mouseout',{bubbles:true,relatedTarget:document.body})));assert.equal(document.querySelector('[role=tooltip]'),null);await act(async()=>bars[0].focus());assert.ok(document.querySelector('[role=tooltip]'));await click(bars[0]);assert.equal(bars[0].getAttribute('aria-pressed'),'true');
 await click(document.querySelector('nav button[aria-label=Leads]'));const row=document.querySelector('table[aria-label="Sales leads"] tbody tr'),checkbox=row.querySelector('input[type=checkbox]');await click(checkbox);
 assert.equal(document.querySelector('[role=dialog]'),null);assert.match(document.querySelector('.sales-selection-bar').textContent,/Selected: 1/);
 await click([...document.querySelectorAll('.sales-selection-bar button')].find(button=>button.textContent==='Clear selection'));assert.equal(document.querySelector('.sales-selection-bar'),null);
 const name=row.querySelector('.record').textContent.replace('Sample','');await set(document.querySelector('[aria-label="Search Sales records"]'),name);
 const result=document.querySelector('.sales-search-results>button');assert.ok(result);await click(result);assert.ok(document.querySelector('.sales-detail-dialog'));assert.equal(document.querySelector('.sales-preview-identity strong').textContent,name);
});

test('Admin module and table filters call the motion engine on the changing surface',async()=>{
 const media=window.matchMedia,animate=window.HTMLElement.prototype.animate,animations=[];
 window.matchMedia=query=>({matches:query.includes('min-width'),addEventListener(){},removeEventListener(){}});
 window.HTMLElement.prototype.animate=function(frames,options){animations.push({element:this,frames,options});return {finished:Promise.resolve(),cancel(){}};};
 try{
  const s=seed();s.active='admin';localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));await click(document.querySelector('nav button[aria-label="Sales workspace"]'));
  await click([...document.querySelectorAll('.admin-sales-tabs button')].find(button=>button.textContent==='Leads'));assert.ok(animations.some(animation=>animation.element.classList.contains('admin-sales-body')&&animation.options.duration===360));
  await click([...document.querySelectorAll('.sales-quick-tabs button')].find(button=>button.textContent.startsWith('Won')));assert.ok(animations.some(animation=>animation.element.classList.contains('sales-table-results')&&animation.options.duration===280));
  await click(document.querySelector('nav button[aria-label=CRM]'));await click([...document.querySelectorAll('.crm-module-tabs button')].find(button=>button.textContent==='Leads'));assert.ok(animations.some(animation=>animation.element.classList.contains('crm-experience')&&animation.options.duration===360));
  await click(document.querySelector('table[aria-label="CRM leads"] tbody .record'));await click([...document.querySelectorAll('[role=tab]')].find(button=>button.textContent==='Needs'));assert.ok(animations.some(animation=>animation.element.classList.contains('crm-profile-panel')&&animation.options.duration===180));
  assert.equal(observers,0);
 }finally{window.matchMedia=media;if(animate)window.HTMLElement.prototype.animate=animate;else delete window.HTMLElement.prototype.animate;}
});

test('viewing quotation tabs and maximizing does not trigger an unsaved-change confirmation',async()=>{
 const s=seed();s.active='se';localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 await click(document.querySelector('nav button[aria-label=Leads]'));const row=[...document.querySelectorAll('tbody tr')].find(row=>row.textContent.includes('Sanjivani'));
 await click(row.querySelector('.record'));const name=document.querySelector('.sales-preview-identity strong').textContent;
 await click(document.querySelector('[role=tab][id$=quotation]'));assert.ok(document.querySelector('[role=dialog] form'));await click(document.querySelector('[aria-label="Maximize details"]'));
 assert.equal(document.querySelector('[role=dialog] h2').textContent,name);assert.equal(document.querySelector('.example-record-notice'),null);
 await click(document.querySelector('[aria-label="Close dialog"]'));assert.equal(document.querySelector('[role=alertdialog]'),null);assert.equal(document.querySelector('[role=dialog]'),null);
});

test('only actual form changes prompt, undoing a value removes the prompt, and structural edits are protected',async()=>{
 const s=seed();s.active='se';localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 const button=text=>[...document.querySelectorAll('button')].find(button=>button.textContent===text);
 await click(document.querySelector('nav button[aria-label=Leads]'));await click(button('New lead'));await click(button('Cancel'));assert.equal(document.querySelector('[role=dialog]'),null);
 await click(button('New lead'));const field=document.querySelector('[name=customer]');await set(field,'Changed');await click(button('Cancel'));assert.ok(document.querySelector('[role=alertdialog]'));await click(button('Keep editing'));await set(field,'');await click(button('Cancel'));assert.equal(document.querySelector('[role=dialog]'),null);
 await click(document.querySelector('table[aria-label="Sales leads"] tbody .record'));await click(document.querySelector('[role=tab][id$=customer]'));await click(button('Add contact'));await set(document.querySelector('[name=name]'),'Unsaved person');await click(button('Cancel'));assert.ok(document.querySelector('[role=alertdialog]'));await click(button('Discard changes'));assert.ok(document.querySelector('.sales-unified-profile'));await click(button('Close'));assert.equal(document.querySelector('[role=dialog]'),null);
});

test('Sales has a dashboard back action and both departments expose populated report registers',async()=>{
 const s=seed();s.active='se';localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 await click(document.querySelector('nav button[aria-label="Leads"]'));await click([...document.querySelectorAll('button')].find(button=>button.textContent==='Back to dashboard'));assert.ok(document.querySelector('.sales-overview'));
 await click(document.querySelector('nav button[aria-label="Sales Reports"]'));assert.equal(document.querySelectorAll('.report-library-card').length,5);await click(document.querySelector('[aria-label="Open Quotation register"]'));assert.ok(document.querySelector('table[aria-label="Sales Quotation register report"] tbody tr'));
 await set(document.querySelector('aside select'),'CRM Executive');await click(document.querySelector('nav button[aria-label="CRM Reports"]'));assert.equal(document.querySelectorAll('.report-library-card').length,6);await click(document.querySelector('[aria-label="Open Sales handover"]'));assert.ok(document.querySelector('table[aria-label="CRM Sales handover report"] tbody tr'));
});

test('Sales switches company quotation formats, retains each draft and saves the selected treatment document',async()=>{
 const s=seed();s.active='se';const record=s.leads.find(lead=>lead.id==='L1006');Object.assign(record,{service:'General Pest Control',serviceVariant:'',quote:null,address:'Factory Road, Mundra',email:'purchase@example.com',notes:'Inspect the agreed factory areas.'});localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 const button=text=>[...document.querySelectorAll('button')].find(button=>button.textContent===text),field=label=>[...document.querySelectorAll('.pest-field')].find(node=>node.querySelector('.field-label')?.textContent.replace(' *','')===label)?.querySelector('input,textarea');
 await click(document.querySelector('nav button[aria-label=Leads]'));await click([...document.querySelectorAll('tbody .record')].find(node=>node.textContent.includes(record.customer)));await click(button('Prepare quotation'));
 assert.ok(document.querySelector('.record-drawer.labels-inline'));const picker=()=>document.querySelector('select[aria-label="Company quotation format"]');assert.equal(picker().value,'exporter');assert.equal(field('Customer').value,record.customer);assert.equal(field('Service location').value,record.address);assert.equal(field('Treatment specification').value,record.notes);
 await set(field('Kind attention'),'Export contact');await set(field('Treatment frequency'),'Monthly');await set(field('Service charges (INR)'),'12345');await set(picker(),'detailed');assert.equal(field('Kind attention').value,'Export contact');assert.ok(field('Service warranty'));assert.equal(field('Service charges (INR)').value,'');await set(field('Treatment frequency'),'Quarterly');await set(field('Service charges (INR)'),'15000');await set(field('Area marking'),'Store and packing area');
 await set(picker(),'exporter');assert.equal(field('Service charges (INR)').value,'12345');assert.equal(field('Treatment frequency').value,'Monthly');assert.equal(field('Service warranty'),undefined);await set(picker(),'detailed');assert.equal(field('Service charges (INR)').value,'15000');assert.equal(field('Area marking').value,'Store and packing area');
 assert.equal(document.querySelector('.quotation-wizard').dataset.activeStep,'customer');assert.equal(document.querySelector('.form-validation-guidance'),null);assert.ok(document.querySelector('.quotation-workspace-dialog.is-maximized'));assert.equal(document.querySelector('[role=dialog] h2').textContent,record.customer);assert.ok(document.querySelector('[aria-label="Live quotation PDF"]'));
 for(const step of ['services','pricing','terms','review']){await click(button('Continue'));assert.equal(document.querySelector('.quotation-wizard').dataset.activeStep,step);}
 assert.ok(button('Download PDF'));await click(button('Save quotation'));
 const saved=JSON.parse(localStorage.getItem('idpest-workspace-v1')).leads.find(lead=>lead.id===record.id);assert.equal(saved.quote.pest.format,'detailed');assert.equal(saved.quote.amount,15000);assert.equal(saved.quote.pest.contact,'Export contact');assert.equal(saved.contact,record.contact);assert.ok(document.querySelector('.pest-quotation-preview'));assert.ok(button('Download PDF'));assert.equal(observers,0);
});

test('Sales and Admin use inline form layouts while CRM Executive forms keep the original layout',async()=>{
 const s=seed();s.active='ce';localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));const button=text=>[...document.querySelectorAll('button')].find(button=>button.textContent===text);
 await click(document.querySelector('nav button[aria-label="Customers"]'));await click(button('New customer'));assert.equal(document.querySelector('.record-drawer').classList.contains('labels-inline'),false);await click(button('Cancel'));
 await set(document.querySelector('aside select'),'Sales');await click(document.querySelector('nav button[aria-label=Leads]'));await click(button('New lead'));assert.ok(document.querySelector('.record-drawer.labels-inline'));await click(button('Cancel'));
 await set(document.querySelector('aside select'),'Admin');assert.ok(document.querySelector('.app.labels-inline'));await click(document.querySelector('nav button[aria-label="CRM"]'));await click([...document.querySelectorAll('.crm-module-tabs button')].find(b=>b.textContent==='Customers'));await click(button('New customer'));assert.ok(document.querySelector('.record-drawer.labels-inline'));
});

test('quotation steps preserve drafts, validate the current step and keep keyboard focus while correcting a field',async()=>{
 const s=seed();s.active='se';const record=s.leads.find(lead=>lead.id==='L1006');Object.assign(record,{service:'General Pest Control',serviceVariant:'',quote:null,address:'Factory Road, Mundra',email:'purchase@example.com',notes:'Inspect the factory areas.'});localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 assert.equal(document.querySelector('.module-info-button'),null);const button=text=>[...document.querySelectorAll('button')].find(node=>node.textContent===text),field=label=>[...document.querySelectorAll('.pest-field')].find(node=>node.querySelector('.field-label')?.textContent.replace(' *','')===label)?.querySelector('input,textarea'),step=()=>document.querySelector('.quotation-wizard').dataset.activeStep;
 await click(document.querySelector('nav button[aria-label=Leads]'));await click([...document.querySelectorAll('tbody .record')].find(node=>node.textContent.includes(record.customer)));await click(button('Prepare quotation'));
 assert.equal(document.querySelector('[role=alert]'),null);await set(field('Email'),'bad-email');await click(button('Continue'));assert.equal(step(),'customer');assert.match(document.querySelector('.quote-step-errors').textContent,/valid email address/);assert.equal(document.activeElement,field('Email'));
 await set(field('Email'),'sales@example.com');assert.equal(document.activeElement,field('Email'));assert.equal(document.querySelector('.quote-step-errors'),null);await click(button('Continue'));assert.equal(step(),'services');
 await set(field('Treatment frequency'),'Monthly');await set(field('Service charges (INR)'),'-1');await click(button('Continue'));assert.equal(step(),'services');assert.equal(document.activeElement,field('Service charges (INR)'));await set(field('Service charges (INR)'),'12345');await click(button('Continue'));assert.equal(step(),'pricing');
 await set(document.querySelector('[name=discountValue]'),'101');await click(button('Continue'));assert.equal(step(),'pricing');assert.match(document.querySelector('.quote-step-errors').textContent,/100 or less/);await set(document.querySelector('[name=discountValue]'),'5');await click(button('Continue'));assert.equal(step(),'terms');
 const condition=document.querySelector('[aria-label="Condition 1"]'),original=condition.value;await set(condition,'');await click(button('Continue'));assert.equal(step(),'terms');assert.equal(document.activeElement,condition);assert.ok(condition.closest('details').open);await set(condition,original);await click(button('Continue'));assert.equal(step(),'review');assert.ok(document.querySelector('.quote-review-summary').textContent.includes('12,345'));
 await click(button('Back'));assert.equal(step(),'terms');await click([...document.querySelectorAll('.quote-step-navigation button')].find(node=>node.textContent.includes('Services')));assert.equal(field('Service charges (INR)').value,'12345');assert.equal(field('Treatment frequency').value,'Monthly');await click(button('Cancel'));assert.ok(document.querySelector('[role=alertdialog]'));await click(button('Discard changes'));assert.equal(document.querySelector('[role=dialog]'),null);assert.equal(observers,0);
});

test('quotation navigation and preview controls stay clean, and reverting a draft edit removes the discard warning',async()=>{
 const s=seed();s.active='se';const record=s.leads.find(lead=>lead.id==='L1006');Object.assign(record,{service:'General Pest Control',serviceVariant:'',quote:null,address:'Factory Road, Mundra'});localStorage.setItem('idpest-workspace-v1',JSON.stringify(s));await render(h(Workspace));
 const button=text=>[...document.querySelectorAll('button')].find(node=>node.textContent===text);
 await click(document.querySelector('nav button[aria-label=Leads]'));await click([...document.querySelectorAll('tbody .record')].find(node=>node.textContent.includes(record.customer)));await click(button('Prepare quotation'));await click(button('Continue'));await click(button('Back'));await click([...document.querySelectorAll('.quote-wizard-mobile-tabs button')].find(node=>node.textContent==='PDF preview'));await click(button('Edit quotation'));assert.equal(document.querySelector('[aria-label="Restore side panel"]'),null);await click(button('Cancel'));assert.equal(document.querySelector('[role=alertdialog]'),null);assert.equal(document.querySelector('[role=dialog]'),null);
 await click([...document.querySelectorAll('tbody .record')].find(node=>node.textContent.includes(record.customer)));await click(button('Prepare quotation'));const field=[...document.querySelectorAll('.pest-field')].find(node=>node.querySelector('.field-label')?.textContent==='Kind attention').querySelector('input'),original=field.value;await set(field,'Changed contact');await click(button('Cancel'));assert.ok(document.querySelector('[role=alertdialog]'));await click(button('Keep editing'));await set(field,original);await click(button('Cancel'));assert.equal(document.querySelector('[role=alertdialog]'),null);assert.equal(document.querySelector('[role=dialog]'),null);
});


test('quotation PDF actions enforce customer-specific rates before generating an unsaved document',async()=>{
 const draft=createPestDraft({customer:'Pricing customer',address:'Mundra',service:'General Pest Control'}),quote={pest:draft,amount:1000,discount:0};
 await render(h(PestQuotationEditor,{draft,quote,lead:{},rates:[{id:'approved',customerId:'customer1',rate:500,unit:'visit',minimum:1}],onChange:()=>{}}));
 await click([...document.querySelectorAll('button')].find(button=>button.textContent==='Download PDF'));assert.match(document.querySelector('[role=alert]').textContent,/approved customer-specific rate/);assert.equal(document.querySelector('iframe'),null);
});


test('new CRM workspace has five destinations and one editable four-tab lead profile',async()=>{
 await render(h(Workspace));const nav=document.querySelector('.role-rail nav');assert.equal(nav.querySelectorAll('button').length,5);assert.ok(document.body.textContent.includes('ABC Rice Exports'));assert.ok(!document.body.textContent.includes('Sample'));assert.ok(!document.body.textContent.includes('Shreeji Logistics'));
 const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text),tab=text=>[...document.querySelectorAll('[role=tab]')].find(b=>b.textContent.startsWith(text));
 await click([...document.querySelectorAll('tbody .record')].find(b=>b.textContent==='ABC Rice Exports'));assert.equal(document.querySelectorAll('[role=tab]').length,4);assert.ok(document.body.textContent.includes('100 containers / month'));
 await click(tab('Needs'));await click(button('Edit requirements'));await set(document.querySelector('[name=potentialVolume]'),'120 containers / month');await set(document.querySelector('[name=notes]'),'Customer requested monthly container pricing.');await click(button('Save requirements'));assert.ok(document.body.textContent.includes('120 containers / month'));
 await click(tab('Contacts'));await click(button('Add contact'));await set(document.querySelector('[name=name]'),'Nisha Shah');await set(document.querySelector('[name=role]'),'Finance');await click(button('Save contact'));assert.ok(document.body.textContent.includes('Nisha Shah'));
 await click(tab('Activity'));await click(button('Log activity'));await set(document.querySelector('[name=title]'),'Confirm monthly volume');await set(document.querySelector('[name=type]'),'Meeting');await set(document.querySelector('[name=notes]'),'Meet the purchase manager at the Ahmedabad office.');await click(button('Save activity'));assert.ok(document.body.textContent.includes('Confirm monthly volume'));assert.equal(document.querySelectorAll('[role=dialog]').length,1);
 await click(tab('Overview'));await click(button('Update next step'));await set(document.querySelector('[name=crmStatus]'),'Interested');await click(button('Cancel'));assert.ok(document.querySelector('[role=alertdialog]'));await click(button('Keep editing'));await click(button('Save next step'));await click(button('Close'));assert.ok(!document.querySelector('[role=dialog]'));
 const saved=JSON.parse(localStorage.getItem('idpest-workspace-v1')),lead=saved.leads.find(l=>l.customer==='ABC Rice Exports');assert.equal(lead.crmStatus,'Interested');assert.equal(lead.potentialVolume,'120 containers / month');assert.ok(saved.sales.customers.find(c=>c.id===lead.customerId).contacts.some(c=>c.name==='Nisha Shah'));assert.equal(observers,0);
});

test('customer profiles create a prefilled linked requirement without another account',async()=>{
 await render(h(Workspace));const button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text);await click(document.querySelector('nav button[aria-label=Customers]'));await click([...document.querySelectorAll('tbody .record')].find(b=>b.textContent==='ABC Rice Exports'));await click([...document.querySelectorAll('[role=tab]')].find(b=>b.textContent==='Leads & needs'));await click(button('New requirement'));
 assert.equal(document.querySelector('[name=customer]').value,'ABC Rice Exports');assert.ok(document.querySelector('[name=customerId]').value);assert.equal(document.querySelector('[name=source]').value,'Existing customer');await set(document.querySelector('[name=notes]'),'Additional fumigation requirement for January shipments');await click(button('Create lead'));
 const saved=JSON.parse(localStorage.getItem('idpest-workspace-v1'));assert.equal(saved.sales.customers.length,createWorkspace().sales.customers.length);assert.equal(saved.leads.filter(l=>l.customerId==='CUST-0101').length,2);assert.equal(document.querySelectorAll('[role=dialog]').length,1);assert.ok(document.body.textContent.includes('Additional fumigation requirement'));
});

test('Admin sees the same five CRM modules and clickable counts open their underlying queues',async()=>{
 const state=createWorkspace();state.active='admin';localStorage.setItem('idpest-workspace-v1',JSON.stringify(state));await render(h(Workspace));await click(document.querySelector('nav button[aria-label=CRM]'));assert.equal(document.querySelectorAll('.crm-module-tabs button').length,5);
 const withSales=[...document.querySelectorAll('.crm-kpis button')].find(b=>b.textContent.includes('With Sales')),count=Number(withSales.querySelector('strong').textContent);await click(withSales);assert.equal(document.querySelectorAll('table[aria-label="CRM leads"] tbody tr').length,count);
 await click([...document.querySelectorAll('.crm-module-tabs button')].find(b=>b.textContent==='Customers'));assert.equal(document.querySelectorAll('table[aria-label="CRM customers"] tbody tr').length,state.sales.customers.length);await set(document.querySelector('[aria-label="Filter by tag"]'),'Key Account');assert.equal(document.querySelectorAll('table[aria-label="CRM customers"] tbody tr').length,1);
 await click([...document.querySelectorAll('.crm-module-tabs button')].find(b=>b.textContent==='CRM Reports'));assert.equal(document.querySelectorAll('.report-library-card').length,6);await click(document.querySelector('[aria-label="Open Employee performance"]'));assert.equal(document.querySelectorAll('.report-type-tabs button').length,6);assert.ok([...document.querySelectorAll('button')].some(b=>b.textContent==='Export Excel'));assert.ok(!document.body.textContent.includes('Download CSV'));
});

test('CRM lead export downloads an actual Excel workbook containing only the filtered leads',async()=>{
 await render(h(Workspace));await set(document.querySelector('[aria-label="Search CRM leads"]'),'ABC Rice Exports');const original=window.HTMLAnchorElement.prototype.click;let download;
 window.HTMLAnchorElement.prototype.click=function(){download={name:this.download,url:this.href};};
 try{await click([...document.querySelectorAll('button')].find(b=>b.textContent==='Export Excel'));for(let i=0;!download&&i<100;i++)await act(async()=>new Promise(resolve=>setTimeout(resolve,20)));assert.ok(download);assert.equal(download.name,'crm-leads.xlsx');const {default:ExcelJS}=await import('exceljs'),workbook=new ExcelJS.Workbook();await workbook.xlsx.load(await (await fetch(download.url)).arrayBuffer());const sheet=workbook.getWorksheet('Leads');assert.equal(sheet.rowCount,2);assert.equal(sheet.getCell('A2').value,'ABC Rice Exports');}finally{window.HTMLAnchorElement.prototype.click=original;}
});

test('Excel import previews and saves validated lead values without a separate navigation page',async()=>{
 await render(h(Workspace));const {leadWorkbook}=await import('./crm-excel.mjs'),bytes=await leadWorkbook([{customer:'New importer customer',onBehalf:'Company',phone:'9876543201',address:'Mundra export yard',source:'Trade directory',service:'Fumigation',serviceVariant:'20 Feet',followUp:'2026-12-12',notes:'Thirty containers requested.'}]),button=text=>[...document.querySelectorAll('button')].find(b=>b.textContent===text);
 await click(button('Import Excel'));const file=document.querySelector('[aria-label="Import lead workbook"]');Object.defineProperty(file,'files',{configurable:true,value:[{name:'leads.xlsx',size:bytes.length,arrayBuffer:async()=>bytes.buffer}]});await act(async()=>file.dispatchEvent(new Event('change',{bubbles:true})));for(let i=0;!button('Validate & import 1 lead')&&i<100;i++)await act(async()=>new Promise(resolve=>setTimeout(resolve,20)));
 await click(button('Validate & import 1 lead'));assert.ok(document.body.textContent.includes('1 lead imported'));const saved=JSON.parse(localStorage.getItem('idpest-workspace-v1')),lead=saved.leads.find(l=>l.customer==='New importer customer');assert.ok(lead);assert.equal(lead.followUp,'2026-12-12');assert.equal(lead.serviceVariant,'20 Feet');assert.equal(lead.stage,'New');await click(button('Close'));assert.ok(document.querySelector('table[aria-label="CRM leads"]').textContent.includes('New importer customer'));
});
