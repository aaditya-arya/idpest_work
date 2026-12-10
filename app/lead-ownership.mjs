const UPDATES = new Set([
 'Lead created', 'Lead created from enquiry', 'Lead updated', 'Sales lead details updated',
 'Lead source updated', 'Owner reassigned', 'Lead qualified', 'Handed off to Sales',
 'Lead reopened', 'Lead marked lost', 'Visit scheduled', 'Quotation saved',
 'Discount approved', 'Quotation marked sent', 'Customer approval recorded',
 'Service order transferred to Operations', 'Lead archived', 'Lead restored',
 'Sales opportunity created','Opportunity updated','Quotation revision started','Customer quotation response',
]);

export function leadOwnership(state, lead) {
 const person = id => state.users.find(user => user.id === id) || null;
 const events = state.audit.filter(event => event.recordId === lead.id);
 return {
  current: person(lead.stage === 'Handed off' ? lead.salesOwner : lead.owner),
  department: lead.stage === 'Handed off' ? 'Sales' : 'CRM',
  crm: person(lead.owner),
  sales: person(lead.salesOwner),
  lastUpdate: events.find(event => UPDATES.has(event.action)) || null,
  history: events.filter(event => ['Owner reassigned', 'Handed off to Sales', 'Lead reopened'].includes(event.action)),
 };
}
