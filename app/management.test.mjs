import test from 'node:test';
import assert from 'node:assert/strict';
import {initialManagementView,managementViewReducer} from './management-navigation.mjs';
import {COLLECTIONS,MANAGEMENT_METRICS} from './master-data.mjs';
import {monthDays, shiftDate, shiftMonth, buildCalendarEvents, eventsOnDate, dailyTotals, activityPreview} from './management-calendar.mjs';
import {recordActions} from './record-actions.mjs';
import {seed, apply, current, isBusinessActivity, visible, visibleEnquiry, day, migrateWorkspace} from './workspace-model.mjs';
import {navigationFor} from './workspace-navigation.mjs';
import {crmOverview} from './crm-overview.mjs';
import {filterRecords,recordStatus,recordDate} from './record-filters.mjs';
import {roleWork} from './role-work.mjs';
import {workBreakdown,managementBreakdown,compactMoney} from './overview-breakdown.mjs';
import {customerType,customerTypeCounts,filterCustomerType} from './customer-type.mjs';

test('calendar aligns Monday-first months, including leap days and year boundaries', () => {
  const february = monthDays('2024-02-15');
  assert.equal(february[3], '2024-02-01');
  assert.equal(february.filter(Boolean).length, 29);
  assert.equal(february.filter(Boolean).at(-1), '2024-02-29');
  assert.equal(february.length % 7, 0);
  assert.equal(monthDays('2026-11-29')[6], '2026-11-01');
  assert.equal(shiftDate('2024-03-01', -1), '2024-02-29');
  assert.equal(shiftDate('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftMonth('2026-12-31', 1), '2027-01-01');
  assert.equal(shiftMonth('2026-01-31', -1), '2025-12-01');
});

test('daily history distinguishes completed work, invoice creation and stock alerts by date', () => {
  const events = buildCalendarEvents('2026-11-29'), original = structuredClone(events);
  assert.deepEqual(dailyTotals(events, '2026-11-29'), {job: 6, invoice: 3, stock: 5});
  assert.deepEqual(dailyTotals(events, '2026-11-28'), {job: 4, invoice: 2, stock: 1});
  assert.deepEqual(dailyTotals(events, '2026-11-30'), {job: 0, invoice: 0, stock: 0});
  assert.deepEqual(dailyTotals(events, '2026-10-01'), {job: 0, invoice: 0, stock: 0});
  const invoices = eventsOnDate(events, '2026-11-29', 'invoice');
  assert.equal(invoices.length, 3);
  assert.ok(invoices.every(event => event.date === '2026-11-29' && event.type === 'invoice'));
  assert.equal(new Set(events.map(event => event.id)).size, events.length);
  assert.ok(events.filter(event => event.type === 'job').every(event => event.status === 'Completed'));
  assert.deepEqual(events, original);
});

test('calendar preview represents every available category without duplicating or changing daily records', () => {
  const events=eventsOnDate(buildCalendarEvents('2026-12-02'),'2026-12-02'),original=structuredClone(events);
  const preview=activityPreview(events);
  assert.equal(preview.length,5);
  assert.deepEqual(new Set(preview.map(event=>event.type)),new Set(['job','invoice','stock']));
  assert.equal(new Set(preview.map(event=>event.id)).size,5);
  assert.ok(preview.every(event=>event.date==='2026-12-02'&&events.includes(event)));
  const invoices=events.filter(event=>event.type==='invoice');
  assert.deepEqual(activityPreview(invoices),invoices);
  assert.deepEqual(activityPreview([]),[]);
  assert.deepEqual(events,original);
});

test('record options match the current role, record ownership and stage', () => {
  const state = seed(), handed = state.leads.find(lead => lead.id === 'L1004');
  state.active = 'se';
  let options = recordActions(state, current(state), handed);
  assert.deepEqual(options.primary.map(item => item.id), ['salesEdit','quote']);
  assert.deepEqual(options.secondary.map(item => item.id), ['visit','assign']);
  state.active = 'ce';
  assert.deepEqual(recordActions(state, current(state), handed), {primary: [], secondary: []});
  options = recordActions(state, current(state), state.leads[0]);
  assert.deepEqual(options.primary.map(item => item.id), ['edit', 'handoff']);
  assert.deepEqual(options.secondary.map(item => item.id), ['lost']);
  state.active = 'cm';
  assert.deepEqual(recordActions(state, current(state), handed).secondary.map(item => item.id), ['assign', 'reopen']);
  state.active = 'admin';
  assert.deepEqual(recordActions(state, current(state), handed).secondary.map(item => item.id), ['assign', 'reopen', 'archive']);
  handed.deleted = true;
  options = recordActions(state, current(state), handed);
  assert.equal(options.primary.length, 0); assert.equal(options.secondary[0].label, 'Restore record');
});

test('record options respect edited capabilities, quotation locks and team boundaries', () => {
  const state = seed(); state.active = 'se';
  const awaiting = state.leads.find(lead => lead.id === 'L1005');
  assert.deepEqual(recordActions(state, current(state), awaiting).primary.map(item=>item.id), ['salesEdit']);
  assert.deepEqual(recordActions(state, current(state), state.leads.find(lead => lead.id === 'L1013')), {primary: [], secondary: []});
  state.permissions['Sales'].quote = false;
  assert.deepEqual(recordActions(state,current(state),awaiting).secondary.map(item=>item.id),['assign']);
});

test('role switching adds no activity, and historical viewing events are hidden without removing business history', () => {
  const state = seed(), result = apply(state, 'switch', {userId: 'admin'});
  assert.equal(result.state.active, 'admin');
  assert.deepEqual(result.state.audit, state.audit);
  assert.equal(isBusinessActivity({action: 'Viewing role switched'}), false);
  assert.equal(isBusinessActivity({action: 'Handed off to Sales'}), true);
  assert.equal(isBusinessActivity({action: 'Permission changed'}), true);
  assert.equal(navigationFor(result.state, current(result.state))[0][1], 'Overview');
});

test('Admin has separate Overview and CRM destinations while other roles retain their scoped navigation', () => {
  const state = seed();
  for (const user of state.users) {
    const pages = navigationFor(state, user).map(([page]) => page);
    assert.equal(pages.includes('CRM'), user.role === 'Admin');
    assert.equal(pages.includes('Team & access'), user.role === 'Admin');
    assert.equal(pages.includes('Approvals'), false); // Sales approvals are in Quotations / Sales Dashboard.
    assert.equal(new Set(pages).size, pages.length);
    assert.deepEqual(navigationFor(state,user)[0], ['Overview',user.role==='Sales'?'Sales Dashboard':user.role.startsWith('CRM')?'CRM Dashboard':'Overview']);
    assert.ok(navigationFor(state,user).every(([,label]) => !/^My\b/.test(label)));
  }
  const admin = state.users.find(user => user.role === 'Admin');
  assert.deepEqual(navigationFor(state, admin).slice(0,2), [['Overview','Overview'],['CRM','CRM']]);
  state.permissions['CRM Manager'].users = true;
  assert.equal(navigationFor(state, state.users.find(user => user.id === 'cm')).length,5);
});

test('CRM overview recalculates immediately after intake is confirmed and handed directly to Sales', () => {
  const state = seed(), enquiry = state.enquiries[0];
  const before = crmOverview(state);
  const result = apply(state, 'enquiryReview', {id:enquiry.id, outcome:'Send to Sales', salesOwner:'se', temperature:'Hot'});
  assert.equal(result.error, undefined);
  const after = crmOverview(result.state);
  assert.equal(after.openEnquiries.length, before.openEnquiries.length - 1);
  assert.equal(after.handed.length, before.handed.length + 1);
  assert.equal(after.stages.find(stage => stage.name === 'Handed off').count, before.stages.find(stage => stage.name === 'Handed off').count + 1);
  assert.ok(after.audit.some(event => event.recordId === result.id));
  assert.equal(after.workload.find(user => user.id === enquiry.owner).enquiries, before.workload.find(user => user.id === enquiry.owner).enquiries - 1);
});

test('CRM overview separates teams, excludes archived records and keeps closed work out of overdue totals', () => {
  const state = seed();
  state.leads = [
    {id:'open',team:'West',owner:'ce',stage:'Qualified',value:1000,source:'Referral',followUp:'2026-11-28'},
    {id:'quote',team:'West',owner:'ce',stage:'Handed off',value:5000,quote:{amount:2000,discount:10,status:'Awaiting customer'},source:'Referral',followUp:'2026-11-01'},
    {id:'accepted',team:'West',owner:'ce',stage:'Handed off',value:1000,quote:{amount:1000,discount:0,status:'Accepted'},source:'Website',followUp:'2026-11-01'},
    {id:'lost',team:'West',owner:'ce',stage:'Lost',value:9000,source:'Website',followUp:'2026-11-01'},
    {id:'archived',team:'West',owner:'ce',stage:'New',value:50000,deleted:true,source:'Other',followUp:'2026-11-01'},
    {id:'south',team:'South',owner:'ce3',stage:'New',value:7000,source:'Website',followUp:'2026-11-29'}
  ];
  state.enquiries = [
    {id:'enquiry',team:'West',owner:'ce',status:'Follow-up',source:'Website',followUp:'2026-11-27'},
    {id:'closed',team:'West',owner:'ce',status:'Closed',source:'Website',followUp:'2026-11-01'}
  ];
  state.audit = [{id:'role',recordId:'open',at:'2026-11-29',action:'Viewing role switched'}, {id:'edit',recordId:'open',at:'2026-11-29',action:'Lead updated'}, {id:'other',recordId:'south',at:'2026-11-29',action:'Lead created'}];
  const west = crmOverview(state, {team:'West',today:'2026-11-29'});
  assert.equal(west.pipeline, 2800);
  assert.deepEqual(west.overdue.map(record => record.id).sort(), ['enquiry','open']);
  assert.equal(west.leads.length,4);
  assert.equal(west.dueToday.length,0);
  assert.deepEqual(west.audit.map(event => event.id), ['edit']);
  assert.equal(west.workload.find(user => user.id === 'ce').overdue,2);
  assert.ok(west.workload.every(user => user.team === 'West'));
  assert.equal(west.sources.find(source => source.name === 'Referral').handed,1);
  const south = crmOverview(state, {team:'South',today:'2026-11-29'});
  assert.equal(south.pipeline,7000);
  assert.equal(south.dueToday.length,1);
  assert.deepEqual(south.audit.map(event => event.id), ['other']);
});

test('role summaries include enquiry and qualified-lead follow-ups but exclude completed and archived work', () => {
  const data={user:{role:'CRM Executive'},enquiries:[
    {id:'call',status:'Follow-up',followUp:'2026-11-28'},
    {id:'new',status:'New',followUp:'2026-11-29'},
    {id:'closed',status:'Closed',followUp:'2026-11-01'}
  ],leads:[
    {id:'qualified',stage:'Qualified',followUp:'2026-11-27'},
    {id:'due',stage:'Contacted',followUp:'2026-11-29'},
    {id:'sales',stage:'Handed off',followUp:'2026-11-01'},
    {id:'archive',stage:'New',deleted:true,followUp:'2026-11-01'},
    {id:'lost',stage:'Lost',followUp:'2026-11-01'}
  ]};
  const work=roleWork(data,'2026-11-29');
  assert.deepEqual(work.metrics.map(metric=>metric.value),[2,2,2,2]);
  assert.deepEqual(work.overdue.map(record=>record.id),['qualified','call']);
  assert.deepEqual(work.overdue.map(record=>record.kind),['lead','enquiry']);
  assert.deepEqual(work.due.map(record=>record.id),['new','due']);
});

test('summary work transfers from the owning CRM executive to Sales and the discount approvals queue', () => {
  const scoped=(state,id)=>{const user=state.users.find(user=>user.id===id);return {user,leads:state.leads.filter(record=>visible(state,user,record)),enquiries:state.enquiries.filter(record=>visibleEnquiry(state,user,record))}};
  let state=seed();
  const before=roleWork(scoped(state,'ce')).metrics.find(metric=>metric.id==='enquiries').value;
  const handoff=apply(state,'enquiryReview',{id:state.enquiries[0].id,outcome:'Send to Sales',salesOwner:'se'});
  assert.equal(handoff.error,undefined);state=handoff.state;
  assert.equal(roleWork(scoped(state,'ce')).metrics.find(metric=>metric.id==='enquiries').value,before-1);
  assert.ok(roleWork(scoped(state,'se')).metrics.find(metric=>metric.id==='unquoted').records.some(record=>record.id===handoff.id));
  assert.ok(!roleWork(scoped(state,'se3')).metrics.flatMap(metric=>metric.records).some(record=>record.id===handoff.id));
  state.active='se';
  const quotation=apply(state,'quote',{id:handoff.id,amount:100000,discount:15,scope:'Fumigation for 20 containers at Morbi',expiry:day(2)});
  assert.equal(quotation.error,undefined);state=quotation.state;
  assert.ok(!roleWork(scoped(state,'se')).metrics.find(metric=>metric.id==='unquoted').records.some(record=>record.id===handoff.id));
  assert.ok(roleWork(scoped(state,'sm')).pending.some(record=>record.id===handoff.id));
  for(const id of ['ce','cm','se','sm']) assert.equal(roleWork(scoped(state,id)).metrics.length,4);
});

test('Sales summaries flag expiry across year boundaries and count open quoted value after discount', () => {
  const lead=(id,expiry,status='Draft',extra={})=>({id,stage:'Handed off',quote:{amount:10000,discount:10,expiry,status},...extra});
  const data={user:{role:'Sales'},leads:[lead('expired','2026-12-29'),lead('soon','2027-01-02','Pending approval'),lead('later','2027-01-03'),lead('accepted','2026-12-30','Accepted'),lead('archived','2026-12-30','Draft',{deleted:true}),{id:'unquoted',stage:'Handed off'}]};
  const work=roleWork(data,'2026-12-30');
  assert.deepEqual(work.expiring.map(record=>record.id),['expired','soon']);
  assert.equal(work.quotedValue,27000);
  assert.deepEqual(work.pending.map(record=>record.id),['soon']);
  assert.equal(work.metrics.find(metric=>metric.id==='unquoted').value,1);
});

test('Individual and Company choices survive confirmation, quotation and the Operations order', () => {
  for(const type of ['Individual','Company']){
    let state=seed();
    let result=apply(state,'enquiryCreate',{person:'Dev Patel',phone:'9825112090',address:'Ceramic export yard, Morbi',source:'Phone call',onBehalf:type,company:type==='Company'?'Morbi Ceramic Exports':''});
    assert.equal(result.error,undefined);state=result.state;const enquiryId=result.id;
    result=apply(state,'enquiryReview',{id:enquiryId,outcome:'Send to Sales',salesOwner:'se'});
    assert.equal(result.error,undefined);state=result.state;const leadId=result.id;
    const lead=state.leads.find(record=>record.id===leadId);
    assert.equal(lead.onBehalf,type);assert.equal(lead.company,type==='Company'?'Morbi Ceramic Exports':'');
    for(const role of ['CRM Executive','CRM Manager','Admin','Sales']){
      const user=state.users.find(user=>user.role===role),records=state.leads.filter(record=>visible(state,user,record));
      assert.ok(filterCustomerType(records,type).some(record=>record.id===leadId),role);
    }
    const otherExecutive=state.users.find(user=>user.id==='se3');
    assert.ok(!state.leads.filter(record=>visible(state,otherExecutive,record)).some(record=>record.id===leadId));
    state.active='se';state=apply(state,'quote',{id:leadId,amount:15000,discount:0,scope:'Scheduled fumigation',expiry:day(5)}).state;
    state=apply(state,'send',{id:leadId}).state;state=apply(state,'accept',{id:leadId}).state;
    assert.equal(state.orders[0].onBehalf,type);assert.equal(state.orders[0].company,lead.company);
  }
});

test('customer type totals reconcile, keep archived leads out, and never guess from account names', () => {
  const records=[{id:'i',onBehalf:'Individual',company:'Old company value'},{id:'c',onBehalf:'Company'},{id:'u',customer:'A company-sounding name'},{id:'archive',onBehalf:'Company',deleted:true}];
  assert.deepEqual(customerTypeCounts(records),{total:3,Individual:1,Company:1,'Not recorded':1});
  assert.deepEqual(customerTypeCounts(records,{includeArchived:true}),{total:4,Individual:1,Company:2,'Not recorded':1});
  assert.equal(customerType(records[0]),'Individual');
  assert.equal(customerType(records[2]),'Not recorded');
  assert.deepEqual(filterCustomerType(records.filter(record=>!record.deleted),'Company').map(record=>record.id),['c']);
  assert.equal(filterCustomerType(records,'All').length,4);
  assert.deepEqual(customerTypeCounts([]),{total:0,Individual:0,Company:0,'Not recorded':0});
});

test('saved workspaces recover types from linked intake and known seed records without guessing custom records', () => {
  const state=seed();
  for(const lead of state.leads){delete lead.onBehalf;delete lead.company;}
  state.leads.push({id:'custom',customer:'Unknown old account',contact:'Neel Patel',owner:'ce',team:'West',stage:'New'});
  state.leads.push({id:'linked',enquiryId:'old-intake',customer:'Jai Shah',owner:'ce',team:'West',stage:'Handed off'});
  state.enquiries.push({id:'old-intake',onBehalf:'Individual',person:'Jai Shah',leadId:'linked'});
  const original=structuredClone(state),restored=migrateWorkspace(state);
  assert.equal(customerType(restored.leads[0]),'Company');
  assert.equal(customerType(restored.leads.find(record=>record.id==='linked')),'Individual');
  assert.equal(customerType(restored.leads.find(record=>record.id==='custom')),'Not recorded');
  assert.deepEqual(state,original);assert.deepEqual(restored.audit,state.audit);
});

test('CRM edits can correct customer type while preserving handoff locks and an audit record', () => {
  const original=seed(),lead=original.leads[0];
  let result=apply(original,'edit',{id:lead.id,customer:'Mahesh Patel',onBehalf:'Individual'});
  assert.equal(result.error,undefined);
  let edited=result.state.leads.find(record=>record.id===lead.id);
  assert.equal(edited.onBehalf,'Individual');assert.equal(edited.company,'');
  assert.match(result.state.audit[0].detail,/Customer type: Individual/);
  result=apply(result.state,'edit',{id:lead.id,customer:'Patel Warehouse',onBehalf:'Company'});
  edited=result.state.leads.find(record=>record.id===lead.id);
  assert.equal(edited.company,'Patel Warehouse');
  assert.match(apply(result.state,'edit',{id:lead.id,customer:'Test',onBehalf:'Other'}).error,/Individual or Company/);
  const handed=result.state.leads.find(record=>record.stage==='Handed off');
  assert.match(apply(result.state,'edit',{id:handed.id,customer:'Changed',onBehalf:'Individual'}).error,/locked/);
  assert.equal(original.leads[0].onBehalf,'Company');
});


test('record table filters combine Sales status, customer type, search and visit date within scoped rows',()=>{
 const options={role:'Sales',context:'leads'},today='2026-12-05';
 const records=[{id:'a',customer:'Patel Agro',onBehalf:'Company',contact:'Hitesh',phone:'9825116042',city:'Morbi',stage:'Handed off',salesOwner:'se',visit:today+'T11:00',quote:{status:'Draft'}},{id:'b',customer:'Meera Patel',onBehalf:'Individual',phone:'9900000042',stage:'Handed off',salesOwner:'se',visit:'2026-12-06T10:00',quote:null},{id:'c',customer:'Archived exporter',onBehalf:'Company',stage:'Handed off',salesOwner:'se',deleted:true,quote:{status:'Draft'}}];
 const original=structuredClone(records);
 assert.deepEqual(filterRecords(records,{today,status:'Draft',query:'9825',type:'Company',date:'Today'},options).map(record=>record.id),['a']);
 assert.deepEqual(filterRecords(records,{today,status:'Needs quotation',type:'Individual',date:'Next 7 days'},options).map(record=>record.id),['b']);
 assert.deepEqual(filterRecords(records,{today,query:'morbi',owner:'se'},options).map(record=>record.id),['a']);
 assert.deepEqual(filterRecords(records,{today,status:'Archived'},options).map(record=>record.id),['c']);
 assert.deepEqual(filterRecords(records,{today,status:'Pending approval'},options),[]);assert.deepEqual(records,original);
 assert.equal(recordStatus(records[0],options),'Draft');assert.equal(recordStatus(records[0],{role:'CRM Executive',context:'leads'}),'Handed off');
});

test('enquiry filters combine source and follow-up date and do not substitute quotation status',()=>{
 const rows=[{id:'a',kind:'enquiry',person:'Hitesh',source:'Phone call',status:'Follow-up',owner:'ce',followUp:'2026-12-04'},{id:'b',kind:'enquiry',person:'Jignesh',source:'Website',status:'New',owner:'ce2',followUp:'2026-12-05'}];
 assert.deepEqual(filterRecords(rows,{today:'2026-12-05',source:'Phone call',date:'Overdue',owner:'ce'},{role:'CRM Manager',context:'enquiries'}).map(record=>record.id),['a']);
 assert.deepEqual(filterRecords(rows,{today:'2026-12-05',date:'Today'},{role:'CRM Manager',context:'enquiries'}).map(record=>record.id),['b']);
});


test('Admin overview preview rows inspect records without opening a collection behind them',()=>{
 for(const {id:collection}of MANAGEMENT_METRICS){
  for(const record of COLLECTIONS[collection].rows){
   const opened=managementViewReducer(initialManagementView,{type:'select',target:{collection,recordId:record.id}});
   assert.equal(opened.selection,null,'Overview must remain mounted with its calendar');
   assert.equal(opened.inspection.recordId,record.id);
   assert.deepEqual(managementViewReducer(opened,{type:'close-record'}),initialManagementView);
  }
 }
 const annapurna=COLLECTIONS.enquiries.rows.find(row=>row.title==='Annapurna Foods');
 assert.ok(annapurna);
 const view=managementViewReducer(initialManagementView,{type:'select',target:{collection:'enquiries',recordId:annapurna.id}});
 assert.equal(view.selection,null);assert.equal(view.inspection.collection,'enquiries');
});

test('explicit collection navigation and record close preserve their original destination',()=>{
 const collection=managementViewReducer(initialManagementView,{type:'select',target:{collection:'jobs'}});
 assert.deepEqual(collection,{selection:{collection:'jobs'},inspection:null});
 const opened=managementViewReducer(collection,{type:'select',target:{collection:'jobs',recordId:COLLECTIONS.jobs.rows[0].id}});
 assert.equal(opened.selection,collection.selection);
 assert.deepEqual(managementViewReducer(opened,{type:'close-record'}),collection);
 const switched=managementViewReducer(opened,{type:'select',target:{department:'store'}});
 assert.deepEqual(switched,{selection:{department:'store'},inspection:null});
 assert.deepEqual(managementViewReducer(switched,{type:'select',target:null}),initialManagementView);
});

test('Admin count tiles reconcile with jobs, enquiries and payment records and open the matching status',()=>{
 assert.deepEqual(managementBreakdown('jobs',COLLECTIONS.jobs.rows).map(stat=>[stat.label,stat.count]),[['Completed',6],['In progress',8],['Pending',10]]);
 for(const id of ['jobs','enquiries','payments']){
  const records=COLLECTIONS[id].rows,stats=managementBreakdown(id,records);
  assert.equal(stats.reduce((sum,stat)=>sum+stat.count,0),records.length);
  for(const stat of stats){
   const view=managementViewReducer(initialManagementView,{type:'select',target:{collection:id,status:stat.status}});
   assert.deepEqual(records.filter(record=>record.status===view.selection.status),stat.records);
   assert.equal(view.inspection,null);
   const inspected=managementViewReducer(view,{type:'select',target:{...view.selection,recordId:stat.records[0]?.id}});
   if(stat.count)assert.deepEqual(managementViewReducer(inspected,{type:'close-record'}),view);
  }
 }
 assert.deepEqual(managementBreakdown('payments',COLLECTIONS.payments.rows).map(stat=>[stat.label,stat.count,stat.hint]),[['Overdue',1,'₹1.8L'],['Due today',2,'₹2.2L'],['Upcoming',1,'₹80K']]);
});

test('all role tiles partition scoped work without exposing other owners, archived or closed records',()=>{
 const state=seed(),today=day();
 for(const id of ['ce','cm','se','sm']){
  const user=state.users.find(user=>user.id===id);
  const leads=state.leads.filter(record=>visible(state,user,record)),enquiries=state.enquiries.filter(record=>visibleEnquiry(state,user,record));
  for(const metric of roleWork({user,leads,enquiries},today).metrics){
   const stats=workBreakdown(metric.id,metric.records,{today,currency:metric.currency});
   const ids=stats.flatMap(stat=>stat.records.map(record=>(record.kind||'lead')+record.id));
   assert.equal(ids.length,metric.records.length,`${id}/${metric.id} must count every record`);
   assert.equal(new Set(ids).size,ids.length,`${id}/${metric.id} must count a record once`);
   for(const stat of stats){assert.equal(stat.count,stat.records.length);for(const record of stat.records)assert.ok(metric.records.includes(record));}
  }
 }
});

test('Admin CRM tiles reconcile with team-filtered totals, including zero counts and future statuses',()=>{
 const state=seed();
 for(const team of ['All','West','South','Missing team']){
  const data=crmOverview(state,{team});
  const sets={enquiries:data.openEnquiries.map(record=>({...record,kind:'enquiry'})),overdue:data.overdue,sales:data.handed,pipeline:data.leads.filter(record=>record.stage!=='Lost'&&record.quote?.status!=='Accepted')};
  for(const [id,records] of Object.entries(sets)){
   const stats=workBreakdown(id,records,{scope:'crm',currency:id==='pipeline'});
   assert.equal(stats.reduce((sum,stat)=>sum+stat.count,0),records.length);
   if(team==='Missing team')assert.ok(stats.every(stat=>stat.count===0));
  }
 }
 const unknown={id:'future',kind:'lead',stage:'Under review'};
 assert.deepEqual(workBreakdown('leads',[unknown]).at(-1).records,[unknown]);
 assert.equal(compactMoney(1242950),'₹12.43L');
});

test('date-based Sales tiles use explicit day boundaries across a year change',()=>{
 const today='2026-12-30',records=[
  {id:'expired',quote:{expiry:'2026-12-29'}},
  {id:'today',quote:{expiry:today}},
  {id:'soon',quote:{expiry:'2027-01-02'}},
  {id:'later',quote:{expiry:'2027-01-03'}},
  {id:'missing',quote:{}}
 ];
 const stats=workBreakdown('awaiting',records,{today});
 assert.deepEqual(stats.map(stat=>[stat.id,stat.records.map(record=>record.id)]),[['expired',['expired']],['soon',['today','soon']],['later',['later']],['other',['missing']]]);
 const visits=workBreakdown('visits',[{id:'a',visit:today+'T10:00'},{id:'b',visit:'2027-01-06T11:00'},{id:'c',visit:'2027-01-07T09:00'}],{today});
 assert.deepEqual(visits.map(stat=>stat.count),[1,1,1]);
 const expired=workBreakdown('expiring',records.slice(0,3),{today});
 assert.deepEqual(expired.map(stat=>stat.count),[1,1,1]);
 const quotationWork=[{id:'past',visit:'2026-12-29T09:00'},{id:'empty'},{id:'today',visit:today+'T11:00'},{id:'future',visit:'2027-01-02T09:00'}];
 assert.deepEqual(workBreakdown('unquoted',quotationWork,{today}).map(stat=>stat.records.map(record=>record.id)),[['today'],['future'],['past','empty']]);
 assert.equal(recordDate(quotationWork[3],{role:'Sales',context:'unquoted'}),'2027-01-02T09:00');
});
