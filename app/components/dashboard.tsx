'use client';

import {CalendarDays, Clock3, LockKeyhole, MoreHorizontal, Users, Phone} from 'lucide-react';
import {day as today, activityText} from '../workspace-model.mjs';

type Props = {
  data: any;
  onOpen: (type: string, record?: any) => void;
  onNavigate: (page: string, filter?: string) => void;
};
const money = (value: number) => new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', maximumFractionDigits: 0}).format(value);
const net = (lead: any) => lead.quote ? lead.quote.amount * (1 - lead.quote.discount / 100) : 0;
const initials = (name: string) => name.split(' ').map(part => part[0]).slice(0, 2).join('');
const shortDate = (value: string) => value ? new Date(value.length === 10 ? value + 'T12:00:00+05:30' : value).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short'}) : 'Unscheduled';

export default function Dashboard({data, onOpen, onNavigate}: Props) {
  const {user, users, audit} = data;
  const role = user.role;
  const admin = role === 'Admin';
  const sales = role.startsWith('Sales');
  const manager = role === 'CRM Manager';
  const date = today();
  const openEnquiries = (data.enquiries || []).filter((enquiry: any) => ['New','Follow-up'].includes(enquiry.status));
  const leads = data.leads.filter((lead: any) => !lead.deleted);
  const open = leads.filter((lead: any) => ['New', 'Contacted'].includes(lead.stage));
  const overdue = open.filter((lead: any) => lead.followUp && lead.followUp < date);
  const due = open.filter((lead: any) => lead.followUp === date);
  const quotes = leads.filter((lead: any) => lead.quote);
  const awaiting = quotes.filter((lead: any) => lead.quote.status === 'Awaiting customer');
  const approvals = quotes.filter((lead: any) => lead.quote.status === 'Pending approval');
  const visits = leads.filter((lead: any) => lead.visit && lead.visit >= date).sort((a: any, b: any) => a.visit.localeCompare(b.visit));
  const pipeline = quotes.filter((lead: any) => lead.quote.status !== 'Accepted').reduce((sum: number, lead: any) => sum + net(lead), 0);
  const metrics: [string, string | number][] = admin
    ? [['Active members', users.filter((person: any) => person.active).length], ['Assigned roles', new Set(users.filter((person: any) => person.active).map((person: any) => person.role)).size], ['Recorded actions', audit.length]]
    : sales
      ? [['Quoted pipeline', money(pipeline)], ['Awaiting customer', awaiting.length], [role === 'Sales Manager' ? 'Pending approvals' : 'Upcoming visits', role === 'Sales Manager' ? approvals.length : visits.length]]
      : [['Open leads', open.length], ['Follow-ups today', due.length], ['Estimated pipeline', money(leads.filter((lead: any) => lead.stage !== 'Lost').reduce((sum: number, lead: any) => sum + (Number(lead.value) || 0), 0))]];
  const owner = (lead: any) => users.find((person: any) => person.id === (sales ? lead.salesOwner : lead.owner))?.name || 'Unassigned';
  const priority = (sales ? leads : open).slice().sort((a: any, b: any) => (a.followUp || '9999').localeCompare(b.followUp || '9999')).slice(0, 4);

  function Activity() {
    return <div className="activity-list">{audit.slice(0, 4).map((event: any) => <div key={event.id}><span className="activity-mark"/><div><strong>{event.actor}</strong><p>{activityText(event.action)}</p></div><time>{shortDate(event.at)}</time></div>)}{!audit.length && <p className="emptytext">Your team’s next action will appear here.</p>}</div>;
  }
  function Empty({text}: {text: string}) {
    return <div className="quiet-empty"><Users size={22}/><p>{text}</p><button className="textbutton" onClick={() => onNavigate(admin ? 'Team & access' : 'Leads')}>{admin ? 'Manage your team' : 'View leads'}</button></div>;
  }
  function Cards() {
    return <div className="opportunity-grid">{priority.map((lead: any, index: number) => <button className={`opportunity tone-${index}`} key={lead.id} onClick={() => onOpen('detail', lead)}><div className="card-top"><span>{shortDate(lead.createdAt || lead.followUp)}</span><MoreHorizontal size={19}/></div><h3>{lead.customer}</h3><p>{lead.service || 'Site requirements pending'}</p><div className="card-bottom"><strong>{lead.quote ? money(net(lead)) : lead.value ? money(lead.value) : lead.stage}</strong><span className="owner-initials" title={owner(lead)}>{initials(owner(lead))}</span></div></button>)}{!priority.length && <Empty text={sales ? 'New handoffs will appear here.' : 'A clear space for your next opportunity.'}/>}</div>;
  }
  function Funnel() {
    const stages = ['New', 'Contacted', 'Qualified', 'Handed off', 'Lost'];
    return <div className="stage-summary"><div className="stage-track">{stages.map((stage, index) => <span key={stage} style={{flex: Math.max(0.4, leads.filter((lead: any) => lead.stage === stage).length)}} className={`stage-${index}`}/>)}</div><div className="stage-legend">{stages.map((stage, index) => <button key={stage} onClick={() => onNavigate('Leads', stage)}><i className={`stage-${index}`}/><span>{stage}</span><strong>{leads.filter((lead: any) => lead.stage === stage).length}</strong></button>)}</div></div>;
  }

  return <><div className="metrics">{metrics.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
    {!admin && !sales && openEnquiries.length>0 && <section className="intake-next"><Phone size={21}/><div><strong>{openEnquiries.length} enquir{openEnquiries.length===1?'y needs':'ies need'} attention</strong><p>Review the conversation before it enters the lead pipeline.</p></div><button onClick={()=>onNavigate('Enquiries')}>Review enquiries</button></section>}
    {admin ? <div className="overview-layout"><section className="panel team-overview"><div className="panelhead"><h2>People & access</h2><button className="textbutton" onClick={() => onNavigate('Team & access')}>Manage team</button></div><div className="role-tiles">{['CRM', 'Sales', 'Admin', 'Viewer'].map((department, index) => <button key={department} className={`role-tile tone-${index}`} onClick={() => onNavigate('Team & access')}><Users size={21}/><h3>{department === 'Viewer' ? 'Management' : department}</h3><strong>{users.filter((person: any) => person.active && person.role.startsWith(department)).length}<span> members</span></strong></button>)}</div><div className="access-note"><LockKeyhole size={17}/><span>Staff access follows their assigned role.</span></div></section><section className="panel"><div className="panelhead"><h2>Recent activity</h2><button className="textbutton" onClick={() => onNavigate('Activity')}>View all</button></div><Activity/></section></div>
    : <><div className="overview-layout"><section className="panel"><div className="panelhead"><div><h2>{sales ? 'Sales opportunities' : 'Priority leads'}</h2><p>{sales ? 'Ready for your next conversation' : 'A focused view of what needs you next'}</p></div><button className="textbutton" onClick={() => onNavigate('Leads')}>View all</button></div><Cards/></section><section className={`panel agenda ${!sales && overdue.length ? 'has-overdue' : ''}`}><div className="panelhead"><div><h2>{role === 'Sales Manager' ? 'Approvals waiting' : sales ? 'Upcoming visits' : 'Follow-ups'}</h2><p>{role === 'Sales Manager' ? `Discounts above ${data.discountLimit}%` : sales ? 'Your next site conversations' : overdue.length ? `${overdue.length} overdue · start here` : 'Your upcoming conversations'}</p></div>{sales ? <CalendarDays size={19}/> : <Clock3 size={19}/>}</div><div className="agenda-list">{(role === 'Sales Manager' ? approvals : sales ? visits : [...overdue, ...due]).slice(0, 4).map((lead: any) => <button key={lead.id} onClick={() => onOpen('detail', lead)}><span className="avatar">{initials(lead.customer)}</span><span><strong>{lead.customer}</strong><small>{role === 'Sales Manager' ? `${lead.quote.discount}% discount · ${money(net(lead))}` : sales ? shortDate(lead.visit) : lead.followUp < date ? 'Overdue · ' + shortDate(lead.followUp) : 'Today'}</small></span></button>)}{!(role === 'Sales Manager' ? approvals : sales ? visits : [...overdue, ...due]).length && <div className="quiet-empty"><CalendarDays size={23}/><p>{sales ? 'Your schedule is clear.' : 'You’re all caught up.'}</p></div>}</div>{!sales && overdue.length > 0 && <button className="agenda-link" onClick={() => onNavigate('Leads', 'Overdue')}>Review overdue follow-ups</button>}</section></div>
    <div className={'overview-bottom ' + (!manager ? 'single-panel' : '')}><section className="panel"><div className="panelhead"><h2>{sales ? 'Customer decisions' : 'Stage overview'}</h2><span className="muted">{sales ? `${awaiting.length} awaiting customer` : `${leads.length} leads`}</span></div>{sales ? <div className="decision-list">{awaiting.slice(0, 3).map((lead: any) => <button key={lead.id} onClick={() => onOpen('detail', lead)}><span><strong>{lead.customer}</strong><small>Valid until {shortDate(lead.quote.expiry)}</small></span><strong>{money(net(lead))}</strong></button>)}{!awaiting.length && <p className="emptytext">Sent quotations awaiting a decision appear here.</p>}</div> : <Funnel/>}{manager && <details className="insight-details"><summary>Sources & lost reasons</summary><div className="decision-list">{[...new Set(leads.map((lead: any) => lead.source))].map((source: any) => <div key={source}><strong>{source || 'Not captured'}</strong><span>{leads.filter((lead: any) => lead.source === source).length} leads</span></div>)}{leads.filter((lead: any) => lead.stage === 'Lost').map((lead: any) => <div key={lead.id}><strong>{lead.customer}</strong><span>{lead.lostReason}</span></div>)}</div></details>}</section>{manager && <section className="panel"><div className="panelhead"><h2>Team workload</h2><button className="textbutton" onClick={() => onNavigate('Leads')}>View leads</button></div><div className="decision-list">{users.filter((person: any) => person.active && person.role === 'CRM Executive' && person.team === user.team).slice(0, 4).map((person: any) => <div key={person.id}><span className="avatar">{initials(person.name)}</span><strong>{person.name}</strong><span>{open.filter((lead: any) => lead.owner === person.id).length} open</span></div>)}</div></section>}</div></>}
  </>;
}
