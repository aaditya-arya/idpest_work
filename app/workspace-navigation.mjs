import {can} from './workspace-model.mjs';

// Read upward: CRM intake, CRM oversight, Sales, then business administration.
export const VIEWING_ROLES = ['Admin', 'Sales Manager', 'Sales Executive', 'CRM Manager', 'CRM Executive'];
export function navigationFor(state, user) {
  const intake = can(state, user, 'intake');
  const sales = user.role.startsWith('Sales');
  const executive = user.role.endsWith('Executive');
  const entries = [];
  const add = (page, label) => entries.push([page, label]);
  if (user.role === 'CRM Executive') {
    if (intake) add('Enquiries', 'My enquiries');
    add('Leads', 'My leads'); add('Overview', 'My follow-ups');
  } else if (user.role === 'Sales Executive') {
    add('Leads', 'My opportunities'); add('Quotations', 'My quotations'); add('Overview', 'My work');
  } else {
    add('Overview', user.role === 'Admin' ? 'Master' : sales ? 'Sales performance' : 'CRM performance');
    if (intake) add('Enquiries', user.role === 'Admin' ? 'Enquiries' : 'Team enquiries');
    add('Leads', user.role === 'Admin' ? 'All leads' : sales ? 'Team opportunities' : 'Team leads');
    if (sales) add('Quotations', 'Team quotations');
  }
  if (!sales && can(state, user, 'quote')) add('Quotations', executive ? 'My quotations' : 'Quotations');
  if (can(state, user, 'approve')) add('Approvals', 'Discount approvals');
  add('Activity', user.role === 'Admin' ? 'Audit log' : 'Activity');
  if (can(state, user, 'users')) add('Team & access', 'Team & access');
  return entries;
}
export const startPage = (state, user) => navigationFor(state, user)[0][0];
