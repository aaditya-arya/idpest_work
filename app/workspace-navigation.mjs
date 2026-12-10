import {can} from './workspace-model.mjs';
import {SALES_NAV} from './sales-domain.mjs';
import {CRM_NAV} from './crm-domain.mjs';

// Read upward: CRM intake, CRM oversight, Sales, then business administration.
export const VIEWING_ROLES = ['Admin', 'Sales', 'CRM Manager', 'CRM Executive'];
export function navigationFor(state, user) {
  const intake = can(state, user, 'intake');
  const sales = user.role.startsWith('Sales');
  if(sales)return SALES_NAV.map(([page,label])=>[page,label]);
  if(user.role.startsWith('CRM'))return CRM_NAV.map(entry=>[...entry]);
  const entries = [['Overview', 'Overview']];
  const add = (page, label) => entries.push([page, label]);
  if (user.role === 'Admin') {add('CRM', 'CRM');add('Admin Sales workspace','Sales workspace');}
  if (intake&&user.role!=='Admin') add('Enquiries', 'Enquiries');
  add('Leads', 'All leads');
  if (!sales && can(state, user, 'quote')) add('Quotations', 'Quotations');
  if (can(state, user, 'approve')) add('Approvals', 'Discount approvals');
  add('Activity', user.role === 'Admin' ? 'Audit log' : 'Activity');
  if (can(state, user, 'users')) add('Team & access', 'Team & access');
  return entries;
}
// Executives still start with their working queue; Overview is a separate destination.
export function startPage(state, user) {
  const pages = navigationFor(state, user).map(([page]) => page);
  if (user.role === 'CRM Executive') return pages.includes('Leads') ? 'Leads' : 'Overview';
  return 'Overview';
}
