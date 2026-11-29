import {can} from './workspace-model.mjs';

// Read upward: CRM intake, CRM oversight, Sales, then business administration.
export const VIEWING_ROLES = ['Admin', 'Sales Manager', 'Sales Executive', 'CRM Manager', 'CRM Executive'];
export function navigationFor(state, user) {
  const intake = can(state, user, 'intake');
  const sales = user.role.startsWith('Sales');
  const entries = [];
  const add = (page, label) => entries.push([page, label]);
  if (user.role === 'CRM Executive') {
    if (intake) add('Enquiries', 'Enquiries');
    add('Leads', 'Leads'); add('Overview', 'Follow-ups');
  } else if (user.role === 'Sales Executive') {
    add('Leads', 'Opportunities'); add('Quotations', 'Quotations'); add('Overview', 'Work overview');
  } else {
    add('Overview', user.role === 'Admin' ? 'Master' : sales ? 'Sales performance' : 'CRM performance');
    if (user.role === 'Admin') add('CRM', 'CRM');
    if (intake) add('Enquiries', user.role === 'Admin' ? 'Enquiries' : 'Team enquiries');
    add('Leads', user.role === 'Admin' ? 'All leads' : sales ? 'Team opportunities' : 'Team leads');
    if (sales) add('Quotations', 'Team quotations');
  }
  if (!sales && can(state, user, 'quote')) add('Quotations', 'Quotations');
  if (can(state, user, 'approve')) add('Approvals', 'Discount approvals');
  add('Activity', user.role === 'Admin' ? 'Audit log' : 'Activity');
  if (can(state, user, 'users')) add('Team & access', 'Team & access');
  return entries;
}
export const startPage = (state, user) => navigationFor(state, user)[0][0];
