import test from 'node:test';
import assert from 'node:assert/strict';
import {monthDays, shiftDate, shiftMonth, buildCalendarEvents, eventsOnDate, dailyTotals} from './management-calendar.mjs';
import {recordActions} from './record-actions.mjs';
import {seed, apply, current, isBusinessActivity, visible, visibleEnquiry, day} from './workspace-model.mjs';
import {navigationFor} from './workspace-navigation.mjs';
import {crmOverview} from './crm-overview.mjs';
import {roleWork} from './role-work.mjs';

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

test('record options match the current role, record ownership and stage', () => {
  const state = seed(), handed = state.leads.find(lead => lead.id === 'L1004');
  state.active = 'se';
  let options = recordActions(state, current(state), handed);
  assert.deepEqual(options.primary.map(item => item.id), ['quote']);
  assert.deepEqual(options.secondary.map(item => item.id), ['visit']);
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
  assert.equal(recordActions(state, current(state), awaiting).primary.length, 0);
  assert.deepEqual(recordActions(state, current(state), state.leads.find(lead => lead.id === 'L1013')), {primary: [], secondary: []});
  state.permissions['Sales Executive'].quote = false;
  assert.equal(recordActions(state, current(state), awaiting).secondary.length, 0);
});

test('role switching adds no activity, and historical viewing events are hidden without removing business history', () => {
  const state = seed(), result = apply(state, 'switch', {userId: 'admin'});
  assert.equal(result.state.active, 'admin');
  assert.deepEqual(result.state.audit, state.audit);
  assert.equal(isBusinessActivity({action: 'Viewing role switched'}), false);
  assert.equal(isBusinessActivity({action: 'Handed off to Sales'}), true);
  assert.equal(isBusinessActivity({action: 'Permission changed'}), true);
  assert.equal(navigationFor(result.state, current(result.state))[0][1], 'Master');
});

test('Admin has separate Master and CRM destinations while other roles retain their scoped navigation', () => {
  const state = seed();
  for (const user of state.users) {
    const pages = navigationFor(state, user).map(([page]) => page);
    assert.equal(pages.includes('CRM'), user.role === 'Admin');
    assert.equal(pages.includes('Team & access'), user.role === 'Admin');
    assert.equal(pages.includes('Approvals'), user.role === 'Sales Manager');
    assert.equal(new Set(pages).size, pages.length);
    assert.ok(navigationFor(state,user).every(([,label]) => !/^My\b/.test(label)));
  }
  const admin = state.users.find(user => user.role === 'Admin');
  assert.deepEqual(navigationFor(state, admin).slice(0,2), [['Overview','Master'],['CRM','CRM']]);
  state.permissions['CRM Manager'].users = true;
  assert.ok(navigationFor(state, state.users.find(user => user.id === 'cm')).some(([page]) => page === 'Team & access'));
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
  assert.ok(!roleWork(scoped(state,'se2')).metrics.flatMap(metric=>metric.records).some(record=>record.id===handoff.id));
  state.active='se';
  const quotation=apply(state,'quote',{id:handoff.id,amount:100000,discount:15,scope:'Fumigation for 20 containers at Morbi',expiry:day(2)});
  assert.equal(quotation.error,undefined);state=quotation.state;
  assert.ok(!roleWork(scoped(state,'se')).metrics.find(metric=>metric.id==='unquoted').records.some(record=>record.id===handoff.id));
  assert.ok(roleWork(scoped(state,'sm')).metrics.find(metric=>metric.id==='approvals').records.some(record=>record.id===handoff.id));
  for(const id of ['ce','cm','se','sm']) assert.equal(roleWork(scoped(state,id)).metrics.length,4);
});

test('Sales summaries flag expiry across year boundaries and count open quoted value after discount', () => {
  const lead=(id,expiry,status='Draft',extra={})=>({id,stage:'Handed off',quote:{amount:10000,discount:10,expiry,status},...extra});
  const data={user:{role:'Sales Manager'},leads:[lead('expired','2026-12-29'),lead('soon','2027-01-02','Pending approval'),lead('later','2027-01-03'),lead('accepted','2026-12-30','Accepted'),lead('archived','2026-12-30','Draft',{deleted:true}),{id:'unquoted',stage:'Handed off'}]};
  const work=roleWork(data,'2026-12-30');
  assert.deepEqual(work.expiring.map(record=>record.id),['expired','soon']);
  assert.equal(work.metrics.find(metric=>metric.id==='pipeline').value,27000);
  assert.deepEqual(work.pending.map(record=>record.id),['soon']);
  assert.equal(work.metrics.find(metric=>metric.id==='unquoted').value,1);
});
