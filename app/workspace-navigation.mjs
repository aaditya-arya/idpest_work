import {can} from './workspace-model.mjs';

// Read upward: CRM intake, CRM oversight, Sales, then business administration.
export const VIEWING_ROLES = ['Admin', 'Sales Manager', 'Sales Executive', 'CRM Manager', 'CRM Executive'];
export function navigationFor(state, user) {
  const intake = can(state, user, 'intake');
  const sales = user.role.startsWith('Sales');
  const entries = [['Overview', 'Overview']];
  const add = (page, label) => entries.push([page, label]);
  if (user.role === 'CRM Executive') {
    if (intake) add('Enquiries', 'Enquiries');
    add('Leads', 'Leads');
  } else if (user.role === 'Sales Executive') {
    add('Leads', 'Leads'); add('Quotations', 'Quotations');
  } else {
    if (user.role === 'Admin') add('CRM', 'CRM');
    if (intake) add('Enquiries', user.role === 'Admin' ? 'Enquiries' : 'Team enquiries');
    add('Leads', user.role === 'Admin' ? 'All leads' : 'Team leads');
    if (sales) add('Quotations', 'Team quotations');
  }
  if (!sales && can(state, user, 'quote')) add('Quotations', 'Quotations');
  if (can(state, user, 'approve')) add('Approvals', 'Discount approvals');
  add('Activity', user.role === 'Admin' ? 'Audit log' : 'Activity');
  if (can(state, user, 'users')) add('Team & access', 'Team & access');
  return entries;
}
// Executives still start with their working queue; Overview is a separate destination.
export function startPage(state, user) {
  const pages = navigationFor(state, user).map(([page]) => page);
  if (user.role === 'CRM Executive') return pages.includes('Enquiries') ? 'Enquiries' : 'Leads';
  return user.role === 'Sales Executive' ? 'Leads' : 'Overview';
}
