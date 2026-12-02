import {COLLECTIONS, rupees} from './master-data.mjs';

export const EVENT_TYPES = [
  {id: 'job', label: 'Jobs done', singular: 'Job completed'},
  {id: 'invoice', label: 'Invoices created', singular: 'Invoice created'},
  {id: 'stock', label: 'Low-stock alerts', singular: 'Stock alert raised'},
];
const dateFromKey = key => new Date(`${key}T12:00:00Z`);
export function shiftDate(key, offset) {
  const date = dateFromKey(key); date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}
export function shiftMonth(key, offset) {
  const date = dateFromKey(`${key.slice(0, 7)}-01`); date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 10);
}
export function monthDays(key) {
  const first = `${key.slice(0, 7)}-01`, date = dateFromKey(first);
  const leading = (date.getUTCDay() + 6) % 7;
  const last = dateFromKey(shiftMonth(first, 1)); last.setUTCDate(0);
  const cells = [...Array(leading).fill(null), ...Array.from({length: last.getUTCDate()}, (_, i) => shiftDate(first, i))];
  while (cells.length % 7) cells.push(null);
  return cells;
}
export const dateLabel = (key, options = {day: 'numeric', month: 'long', year: 'numeric'}) => dateFromKey(key).toLocaleDateString('en-IN', {...options, timeZone: 'Asia/Kolkata'});
export const eventsOnDate = (events, date, type = 'all') => events.filter(event => event.date === date && (type === 'all' || event.type === type));
export const dailyTotals = (events, date) => Object.fromEntries(EVENT_TYPES.map(type => [type.id, eventsOnDate(events, date, type.id).length]));

// Include each kind of activity before filling the remaining preview rows.
export function activityPreview(events, limit = 5) {
  const groups=EVENT_TYPES.map(type=>events.filter(event=>event.type===type.id));
  const rows=[];
  for(let index=0;rows.length<limit&&groups.some(group=>index<group.length);index++) {
    for(const group of groups) {if(group[index]&&rows.length<limit)rows.push(group[index]);}
  }
  return rows;
}

// Frontend-only daily history. Today matches the Master snapshot; previous dates
// show distinct completed jobs, invoice creation events and stock alerts.
export function buildCalendarEvents(today) {
  const events = [];
  for (let offset = -30; offset <= 0; offset++) {
    const date = shiftDate(today, offset), index = Math.abs(offset);
    const jobCount = offset === 0 ? 6 : 3 + index % 6;
    const invoiceCount = offset === 0 ? 3 : 1 + index % 3;
    const stockCount = offset === 0 ? 5 : index % 3;
    for (let i = 0; i < jobCount; i++) {
      const row = COLLECTIONS.jobs.rows[(index * 3 + i) % COLLECTIONS.jobs.rows.length];
      events.push({id: `${date}-job-${i}`, date, type: 'job', title: row.title, subtitle: row.subtitle.split(' · ')[0], status: 'Completed', fields: [['Job reference', offset === 0 ? row.id : `JOB-${date.replaceAll('-', '')}-${i + 1}`], ['Completed on', dateLabel(date)], ...row.fields.filter(([label]) => !['Time', 'Next step'].includes(label)), ['Next step', 'Review job completion documents']]});
    }
    for (let i = 0; i < invoiceCount; i++) {
      const row = COLLECTIONS.payments.rows[(index + i) % COLLECTIONS.payments.rows.length];
      events.push({id: `${date}-invoice-${i}`, date, type: 'invoice', title: row.title, subtitle: rupees(row.amount), status: 'Created', fields: [['Invoice number', `INV-${date.replaceAll('-', '')}-${i + 1}`], ['Created on', dateLabel(date)], ['Invoice amount', rupees(row.amount)], ['Accounts owner', 'Pooja Shah'], ['Next step', 'Share invoice and confirm the payment date']]});
    }
    for (let i = 0; i < stockCount; i++) {
      const row = COLLECTIONS.stock.rows[(index + i) % COLLECTIONS.stock.rows.length];
      events.push({id: `${date}-stock-${i}`, date, type: 'stock', title: row.title, subtitle: row.subtitle, status: 'Low stock', fields: [['Alert raised on', dateLabel(date)], ...row.fields]});
    }
  }
  return events;
}
