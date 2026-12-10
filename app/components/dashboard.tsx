'use client';

import {CalendarDays, Clock3, Users, Phone} from 'lucide-react';
import RoleSummary from './role-summary';
import {roleWork} from '../role-work.mjs';
import {day as today,net} from '../workspace-model.mjs';
import {salesData,opportunityStage} from '../sales-domain.mjs';

type Props = {
  data: any;
  onOpen: (type: string, record?: any) => void;
  onNavigate: (page: string, filter?: string) => void;
};
type SalesLead = {salesStage?: string; quote?: {status: string}};
type SalesActivity = {status: string; due: string};
type SalesOrder = {status: string};
const money = (value: number) => new Intl.NumberFormat('en-IN', {style: 'currency', currency: 'INR', maximumFractionDigits: 0}).format(value);
const initials = (name: string) => name.split(' ').map(part => part[0]).slice(0, 2).join('');
const shortDate = (value: string) => value ? new Date(value.length === 10 ? value + 'T12:00:00+05:30' : value).toLocaleDateString('en-IN', {timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short'}) : 'Unscheduled';

export default function Dashboard({data, onOpen, onNavigate}: Props) {
  const {user, users} = data;
  const role = user.role;
  const sales = role.startsWith('Sales');
  const commercial = sales ? salesData(data,user) : null;
  const manager = role === 'CRM Manager';
  const date = today();
  const openEnquiries = (data.enquiries || []).filter((enquiry: any) => ['New','Follow-up'].includes(enquiry.status));
  const leads = data.leads.filter((lead: any) => !lead.deleted);
  const open = leads.filter((lead: any) => ['New', 'Contacted', 'Qualified'].includes(lead.stage));
  const overdue = open.filter((lead: any) => lead.followUp && lead.followUp < date);
  const quotes = leads.filter((lead: any) => lead.quote);
  const awaiting = quotes.filter((lead: any) => lead.quote.status === 'Awaiting customer');
  const approvals = quotes.filter((lead: any) => lead.quote.status === 'Pending approval');
  const visits = leads.filter((lead: any) => lead.visit && lead.visit >= date).sort((a: any, b: any) => a.visit.localeCompare(b.visit));
  const work = roleWork(data, date);
  const agendaRows = role === 'Sales' ? approvals.map((record: any) => ({...record,kind:'lead'})) : sales ? visits.map((record: any) => ({...record,kind:'lead'})) : [...work.overdue,...work.due];
  const owner = (lead: any) => users.find((person: any) => person.id === (sales ? lead.salesOwner : lead.owner))?.name || 'Unassigned';
  const priority = (sales ? leads : open).slice().sort((a: any, b: any) => (a.followUp || '9999').localeCompare(b.followUp || '9999')).slice(0, 5);

  function Empty({text}: {text: string}) {
    return <div className="quiet-empty"><Users size={22}/><p>{text}</p><button className="textbutton" onClick={() => onNavigate('Leads')}>View leads</button></div>;
  }
  function Cards() {
    return <div className="opportunity-grid">{priority.map((lead: any, index: number) => <button className={`opportunity tone-${index}`} key={lead.id} onClick={() => onOpen('detail', lead)}><div className="card-top"><span className="card-date"><CalendarDays size={16} aria-hidden="true"/>{shortDate(lead.createdAt || lead.followUp)}</span></div><h3>{lead.customer}</h3><p>{lead.service || 'Site requirements pending'}</p><div className="card-bottom"><strong>{lead.quote ? money(net(lead)) : lead.value ? money(lead.value) : lead.stage}</strong><span className="owner-initials" title={owner(lead)}>{initials(owner(lead))}</span></div></button>)}{!priority.length && <Empty text={sales ? 'New handoffs will appear here.' : 'A clear space for your next opportunity.'}/>}</div>;
  }
  function Funnel() {
    const stages = ['New', 'Contacted', 'Qualified', 'Handed off', 'Lost'];
    return <div className="stage-summary"><div className="stage-track">{stages.map((stage, index) => <span key={stage} style={{flex: Math.max(0.4, leads.filter((lead: any) => lead.stage === stage).length)}} className={`stage-${index}`}/>)}</div><div className="stage-legend">{stages.map((stage, index) => <button key={stage} onClick={() => onNavigate('Leads', stage)}><i className={`stage-${index}`}/><span>{stage}</span><strong>{leads.filter((lead: any) => lead.stage === stage).length}</strong></button>)}</div></div>;
  }

  return <><h1 className="sr-only">{sales?'Sales Dashboard':'Overview'}</h1><RoleSummary data={data} onOpen={onOpen}/>
    {sales&&commercial&&<div className="sales-dashboard-summary"><button type="button" onClick={()=>onNavigate('Leads')}><span>Active leads</span><strong>{commercial.leads.filter((r:SalesLead)=>!['Won','Lost'].includes(opportunityStage(r))).length}</strong></button><button type="button" onClick={()=>onNavigate('Sales Activities')}><span>Activities due / overdue</span><strong>{commercial.activities.filter((r:SalesActivity)=>r.status!=='Done'&&r.due<=date).length}</strong></button><button type="button" onClick={()=>onNavigate('Sales Orders')}><span>Confirmed orders</span><strong>{commercial.orders.filter((r:SalesOrder)=>r.status!=='Withdrawn').length}</strong></button><button type="button" onClick={()=>onNavigate('Sales Reports')}><span>Customer wins</span><strong>{commercial.leads.filter((r:SalesLead)=>opportunityStage(r)==='Won').length}</strong></button></div>}
    {!sales && openEnquiries.length>0 && <section className="intake-next"><Phone size={21}/><div><strong>{openEnquiries.length} enquir{openEnquiries.length===1?'y needs':'ies need'} attention</strong><p>Review the conversation before it enters the lead pipeline.</p></div><button onClick={()=>onNavigate('Enquiries')}>Review enquiries</button></section>}
    <><div className={'overview-layout' + (!manager && !sales || role === 'Sales' ? ' priority-agenda' : '')}><section className="panel opportunity-panel"><div className="panelhead"><div><h2>{sales ? 'Sales leads' : 'Priority leads'}</h2><p>{sales ? 'Ready for your next conversation' : 'A focused view of what needs you next'}</p></div><button className="textbutton" onClick={() => onNavigate('Leads')}>View all</button></div><Cards/></section><section className={`panel agenda ${!sales && work.overdue.length ? 'has-overdue' : ''}`}><div className="panelhead"><div><h2>{role === 'Sales' ? 'Approvals waiting' : sales ? 'Upcoming visits' : 'Follow-ups'}</h2><p>{role === 'Sales' ? `Discounts above ${data.discountLimit}%` : sales ? 'Your next site conversations' : work.overdue.length ? `${work.overdue.length} overdue · start here` : 'Your upcoming conversations'}</p></div>{sales ? <CalendarDays size={19}/> : <Clock3 size={19}/>}</div><div className="agenda-list">{agendaRows.slice(0, 5).map((lead: any) => <button key={lead.id} onClick={() => onOpen(lead.kind === 'enquiry' ? 'enquiryReview' : 'detail', lead)}><span className="avatar">{initials(lead.customer || lead.company || lead.person)}</span><span><strong>{lead.customer || lead.company || lead.person}</strong><small>{role === 'Sales' ? `${lead.quote.discount}% discount · ${money(net(lead))}` : sales ? shortDate(lead.visit) : lead.followUp < date ? 'Overdue · ' + shortDate(lead.followUp) : 'Today'}</small></span></button>)}{!agendaRows.length && <div className="quiet-empty"><CalendarDays size={23}/><p>{sales ? 'Your schedule is clear.' : 'You’re all caught up.'}</p></div>}</div>{!sales && overdue.length > 0 && <button className="agenda-link" onClick={() => onNavigate('Leads', 'Overdue')}>Review overdue follow-ups</button>}</section></div>
    <div className={'overview-bottom ' + (!manager ? 'single-panel' : '')}><section className="panel"><div className="panelhead"><h2>{sales ? 'Customer decisions' : 'Stage overview'}</h2><span className="muted">{sales ? `${awaiting.length} awaiting customer` : `${leads.length} leads`}</span></div>{sales ? <div className="decision-list">{awaiting.slice(0, 5).map((lead: any) => <button key={lead.id} onClick={() => onOpen('detail', lead)}><span><strong>{lead.customer}</strong><small>Valid until {shortDate(lead.quote.expiry)}</small></span><strong>{money(net(lead))}</strong></button>)}{!awaiting.length && <p className="emptytext">Sent quotations awaiting a decision appear here.</p>}</div> : <Funnel/>}{manager && <details className="insight-details"><summary>Sources & lost reasons</summary><div className="decision-list">{[...new Set(leads.map((lead: any) => lead.source))].map((source: any) => <div key={source}><strong>{source || 'Not captured'}</strong><span>{leads.filter((lead: any) => lead.source === source).length} leads</span></div>)}{leads.filter((lead: any) => lead.stage === 'Lost').map((lead: any) => <div key={lead.id}><strong>{lead.customer}</strong><span>{lead.lostReason}</span></div>)}</div></details>}</section>{manager && <section className="panel"><div className="panelhead"><h2>Team workload</h2><button className="textbutton" onClick={() => onNavigate('Leads')}>View leads</button></div><div className="decision-list">{users.filter((person: any) => person.active && person.role === 'CRM Executive' && person.team === user.team).slice(0, 5).map((person: any) => <div key={person.id}><span className="avatar">{initials(person.name)}</span><strong>{person.name}</strong><span>{open.filter((lead: any) => lead.owner === person.id).length + openEnquiries.filter((enquiry: any) => enquiry.owner === person.id).length} open</span></div>)}</div></section>}</div></>
  </>;
}
