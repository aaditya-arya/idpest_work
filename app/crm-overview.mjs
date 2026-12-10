import {day,net,isBusinessActivity,STAGES} from './workspace-model.mjs';

// CRM figures use the same browser records as the intake and lead screens.
export function crmOverview(state, {team = 'All', today = day()} = {}) {
  const inTeam = record => team === 'All' || record.team === team;
  const leads = state.leads.filter(lead => !lead.deleted && lead.originDepartment!=='Sales' && inTeam(lead));
  const enquiries = state.enquiries.filter(record=>record.department!=='Sales'&&inTeam(record));
  const openEnquiries = enquiries.filter(record => ['New', 'Follow-up'].includes(record.status));
  const openLeads = leads.filter(record => ['New', 'Contacted', 'Qualified'].includes(record.stage));
  const handed = leads.filter(record => record.stage === 'Handed off');
  const due = [...openEnquiries.map(record => ({...record, kind: 'enquiry'})), ...openLeads.map(record => ({...record, kind: 'lead'}))];
  const overdue = due.filter(record => record.followUp && record.followUp < today);
  const dueToday = due.filter(record => record.followUp === today);
  const attention = due.filter(record => (record.followUp && record.followUp <= today) || (record.kind === 'enquiry' && record.status === 'New'))
    .sort((a, b) => (a.followUp || today).localeCompare(b.followUp || today));
  const pipeline = leads.filter(record => record.stage !== 'Lost' && record.quote?.status !== 'Accepted')
    .reduce((sum, record) => sum + (record.quote ? net(record) : Number(record.value) || 0), 0);
  const workload = state.users.filter(user => user.active && ['CRM Executive','CRM Manager'].includes(user.role) && inTeam(user))
    .map(user => ({...user, enquiries: openEnquiries.filter(record => record.owner === user.id).length, leads: openLeads.filter(record => record.owner === user.id).length, overdue: overdue.filter(record => record.owner === user.id).length}));
  const sources = [...new Set([...enquiries, ...leads].map(record => record.source || 'Not captured'))].map(source => ({
    name: source,
    enquiries: enquiries.filter(record => (record.source || 'Not captured') === source).length,
    leads: leads.filter(record => (record.source || 'Not captured') === source).length,
    handed: handed.filter(record => (record.source || 'Not captured') === source).length
  })).sort((a,b) => b.handed - a.handed || b.leads - a.leads);
  const recordIds = new Set([...leads, ...enquiries].map(record => record.id));
  return {leads, enquiries, openEnquiries, openLeads, handed, overdue, dueToday, attention, pipeline, workload, sources,
    stages: STAGES.map(name => ({name, count: leads.filter(record => record.stage === name).length})),
    lost: leads.filter(record => record.stage === 'Lost'),
    audit: state.audit.filter(event => isBusinessActivity(event) && recordIds.has(event.recordId)).slice().sort((a,b) => b.at.localeCompare(a.at)).slice(0,5),
    teams: [...new Set([...state.users, ...state.leads, ...state.enquiries].map(record => record.team).filter(Boolean))].sort()
  };
}
