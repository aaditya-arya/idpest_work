import test from 'node:test';
import assert from 'node:assert/strict';
import {monthDays, shiftDate, shiftMonth, buildCalendarEvents, eventsOnDate, dailyTotals} from './management-calendar.mjs';
import {recordActions} from './record-actions.mjs';
import {seed, apply, current, isBusinessActivity} from './workspace-model.mjs';
import {navigationFor} from './workspace-navigation.mjs';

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
