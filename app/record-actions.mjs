import {can, visible} from './workspace-model.mjs';

export function recordActions(state, user, lead) {
  const primary = [], secondary = [];
  if (!lead || !visible(state, user, lead)) return {primary, secondary};
  const allowed = cap => can(state, user, cap), open = ['New', 'Contacted'].includes(lead.stage), handed = lead.stage === 'Handed off';
  if (!lead.deleted) {
    if (allowed('salesEdit') && user.role.startsWith('Sales') && handed && lead.quote?.status !== 'Accepted') primary.push({id: 'salesEdit', cap: 'salesEdit', label: 'Edit lead details'});
    if (allowed('edit') && open) primary.push({id: 'edit', cap: 'edit', label: 'Edit contact details'});
    if (allowed('handoff') && !handed && lead.stage !== 'Lost') primary.push({id: 'handoff', cap: 'handoff', label: 'Confirm & send to Sales'});
    if (allowed('quote') && handed && !['Awaiting customer', 'Accepted', 'Negotiation', 'Rejected'].includes(lead.quote?.status)) primary.push({id: 'quote', cap: 'quote', label: lead.quote ? 'Edit quotation' : 'Prepare quotation'});
    if (allowed('quote') && handed) secondary.push({id: 'visit', cap: 'quote', action: 'visit', label: 'Schedule site visit', description: 'Set when Sales will inspect the customer’s site.'});
    if (allowed('assign') && lead.stage !== 'Lost') secondary.push({id: 'assign', cap: 'assign', label: 'Change owner', description: 'Assign this record to another person in the team.'});
    if (allowed('reopen') && handed) secondary.push({id: 'reopen', cap: 'reopen', label: 'Reopen for CRM', description: 'Return the lead to CRM for corrections. A reason is required.'});
    if (allowed('edit') && open) secondary.push({id: 'lost', cap: 'edit', label: 'Close lead as lost', description: 'Stop follow-ups and record why it did not proceed.'});
  }
  if (allowed('archive')) secondary.push({id: 'archive', cap: 'archive', label: lead.deleted ? 'Restore record' : 'Archive record', description: lead.deleted ? 'Return this record to the active lists.' : 'Hide from active lists while keeping its history.'});
  return {primary, secondary};
}
