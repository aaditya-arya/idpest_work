import {day} from './workspace-model.mjs';
const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);

// Inputs are already scoped by the workspace's ownership and team rules.
export function roleWork({user, leads = [], enquiries = []}, today = day()) {
  const active = leads.filter(record => !record.deleted);
  const leadWork = active.filter(record => ['New','Contacted','Qualified'].includes(record.stage));
  const enquiryWork = enquiries.filter(record => ['New','Follow-up'].includes(record.status));
  const leadRows = records => records.map(record => ({...record,kind:'lead'}));
  const enquiryRows = records => records.map(record => ({...record,kind:'enquiry'}));
  const followUps = [...enquiryRows(enquiryWork), ...leadRows(leadWork)].sort((a,b) => (a.followUp || '9999').localeCompare(b.followUp || '9999'));
  const overdue = followUps.filter(record => record.followUp && record.followUp < today);
  const due = followUps.filter(record => record.followUp === today);
  const handed = active.filter(record => record.stage === 'Handed off');
  const quotes = handed.filter(record => record.quote);
  const pending = quotes.filter(record => record.quote.status === 'Pending approval');
  const awaiting = quotes.filter(record => record.quote.status === 'Awaiting customer');
  const unquoted = handed.filter(record => !record.quote);
  const visits = handed.filter(record => record.visit && record.visit.slice(0,10) >= today).sort((a,b) => a.visit.localeCompare(b.visit));
  const expiryDate = new Date(today + 'T12:00:00Z'); expiryDate.setUTCDate(expiryDate.getUTCDate() + 3);
  const expiring = quotes.filter(record => record.quote.status !== 'Accepted' && record.quote.expiry && record.quote.expiry <= expiryDate.toISOString().slice(0,10)).sort((a,b) => a.quote.expiry.localeCompare(b.quote.expiry));
  const openQuotes = quotes.filter(record => record.quote.status !== 'Accepted');
  const quotedValue = openQuotes.reduce((total, record) => total + record.quote.amount*(1-record.quote.discount/100),0);
  const crmValue = leadWork.reduce((total, record) => total + (Number(record.value)||0),0);
  const metric = (id, label, records, hint, tone = '', value = records.length, currency = false) => ({id,label,records,hint,tone,value,currency});
  let metrics;
  if (user.role === 'CRM Executive') metrics = [
    metric('overdue','Overdue follow-ups',overdue,'Calls and leads needing attention','urgent'),
    metric('enquiries','Open enquiries',enquiryRows(enquiryWork),'Review before sending to Sales','blue'),
    metric('today','Follow-ups today',due,'Conversations scheduled today'),
    metric('leads','Open leads',leadRows(leadWork),money(crmValue)+' estimated pipeline','dark')
  ];
  else if (user.role === 'CRM Manager') metrics = [
    metric('overdue','Overdue follow-ups',overdue,'Team conversations to catch up','urgent'),
    metric('enquiries','Open enquiries',enquiryRows(enquiryWork),'Across the team inbox','blue'),
    metric('leads','Open leads',leadRows(leadWork),money(crmValue)+' estimated pipeline'),
    metric('handed','Sent to Sales',leadRows(handed),'Confirmed requirements handed off','dark')
  ];
  else if (user.role === 'Sales Executive') metrics = [
    metric('unquoted','Needs quotation',leadRows(unquoted),'New handoffs ready for pricing','blue'),
    metric('visits','Upcoming visits',leadRows(visits),'Today and the next site visits'),
    metric('awaiting','Awaiting customer',leadRows(awaiting),money(quotedValue)+' open quoted pipeline','dark'),
    metric('expiring','Quotes expiring',leadRows(expiring),'Expired or due within three days','urgent')
  ];
  else metrics = [
    metric('approvals','Pending approvals',leadRows(pending),'Discounts waiting for your decision','urgent'),
    metric('pipeline','Quoted pipeline',leadRows(openQuotes),'Open quotations after discount','dark',quotedValue,true),
    metric('unquoted','Needs quotation',leadRows(unquoted),'Team handoffs not yet quoted','blue'),
    metric('expiring','Quotes expiring',leadRows(expiring),'Expired or due within three days')
  ];
  return {metrics, overdue, due, followUps, leadWork, enquiryWork, handed, pending, awaiting, visits, expiring};
}
