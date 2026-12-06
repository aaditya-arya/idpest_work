'use client';
import WorkspaceSelect from './workspace-select';

import {useRef, useState} from 'react';
import {Phone, Clock3, Send, IndianRupee, Users, SlidersHorizontal, History, CalendarDays} from 'lucide-react';
import RecordRow from './record-row';
import TableFilters from './table-filters';
import WorkspaceRecordTable from './workspace-record-table';
import {crmOverview} from '../crm-overview.mjs';
import {activityText, day} from '../workspace-model.mjs';
import GlanceCard,{workspacePreview,previewColumn} from './glance-card';

const money = value => new Intl.NumberFormat('en-IN', {style:'currency', currency:'INR', maximumFractionDigits:0}).format(value);
const dateLabel = value => value ? new Date(value + 'T12:00:00+05:30').toLocaleDateString('en-IN', {day:'numeric',month:'short'}) : 'No date set';
const queueLabels = {attention:'Needs attention', enquiries:'Open enquiries', overdue:'Overdue follow-ups', sales:'Handed to Sales', pipeline:'Active pipeline'};

export default function AdminCRM({state, onOpen, onCreate}) {
  const [team, setTeam] = useState('All'), [queue, setQueue] = useState('attention'), [expanded, setExpanded] = useState(false);
  const [sourceQuery,setSourceQuery]=useState('');
  const queueRef = useRef(null), today = day();
  const data = crmOverview(state, {team, today});
  const owners = id => state.users.find(user => user.id === id)?.name || 'Unassigned';
  const metricRows={
    enquiries:data.openEnquiries.map(record=>({...record,kind:'enquiry'})),
    overdue:data.overdue,
    sales:data.handed.map(record=>({...record,kind:'lead'})),
    pipeline:data.leads.filter(lead=>lead.stage!=='Lost'&&lead.quote?.status!=='Accepted').map(record=>({...record,kind:'lead'}))
  };
  const metrics = [
    {id:'enquiries', label:'Open enquiries', value:data.openEnquiries.length, hint:'Conversations still with CRM', Icon:Phone},
    {id:'overdue', label:'Overdue follow-ups', value:data.overdue.length, hint:`${data.dueToday.length} more due today`, Icon:Clock3},
    {id:'sales', label:'Handed to Sales', value:data.handed.length, hint:`${data.handed.filter(lead => !lead.quote).length} awaiting a quotation`, Icon:Send},
    {id:'pipeline', label:'Active pipeline', value:money(data.pipeline), hint:'Estimated or current quoted value', Icon:IndianRupee}
  ];
  const stage = queue.startsWith('stage:') ? queue.slice(6) : null;
  const person = queue.startsWith('owner:') ? state.users.find(user => user.id === queue.slice(6)) : null;
  const source = queue.startsWith('source:') ? queue.slice(7) : null;
  const rows = source ? [...data.enquiries.filter(record=>record.source===source).map(record=>({...record,kind:'enquiry'})),...data.leads.filter(record=>record.source===source).map(record=>({...record,kind:'lead'}))] : metricRows[queue] || (stage ? data.leads.filter(record => record.stage === stage).map(record => ({...record,kind:'lead'}))
    : person ? [...data.openEnquiries.filter(record => record.owner === person.id).map(record => ({...record,kind:'enquiry'})), ...data.openLeads.filter(record => record.owner === person.id).map(record => ({...record,kind:'lead'}))]
    : data.attention);
  function selectQueue(value) {
    setQueue(value); setExpanded(false);
    queueRef.current?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  }

  return <div className="admin-crm">
    <h1 className="sr-only">CRM at a glance</h1>
    <div className="crm-metrics" aria-label="CRM at a glance">{metrics.map(({id,label,value,hint,Icon}) => <GlanceCard key={id} className={`crm-metric crm-metric-${id}`} title={label} value={value} hint={hint} columnLabel={previewColumn(id)} Icon={Icon} rows={metricRows[id].map(record=>workspacePreview(record,id))} selected={queue===id} onOpen={()=>selectQueue(id)} onOpenRow={record=>onOpen(record.kind==='enquiry'?'enquiryReview':'detail',record.id)}/>)}</div>
    <div className="crm-view-tools"><div><h2>CRM at a glance</h2><p>{data.enquiries.length} enquiries · {data.leads.length} leads · {team === 'All' ? 'All teams' : team + ' team'}</p></div><div className="crm-view-controls"><label><SlidersHorizontal size={17} aria-hidden="true"/><span className="sr-only">CRM team</span><WorkspaceSelect aria-label="CRM team" value={team} onChange={event => {setTeam(event.target.value);setExpanded(false)}}><option value="All">All teams</option>{data.teams.map(name => <option key={name}>{name}</option>)}</WorkspaceSelect></label>{onCreate && <button className="primary" onClick={onCreate}><Phone size={18} aria-hidden="true"/>New enquiry</button>}</div></div>
    <div className="crm-main-grid">
      <section className="panel crm-queue" ref={queueRef} aria-labelledby="crm-queue-title"><div className="panelhead"><div><h2 id="crm-queue-title">{person ? person.name + ' · open work' : stage || (source ? source+' records' : queueLabels[queue])}</h2><p>{rows.length} records{queue === 'attention' ? ' · oldest follow-up first' : ''}</p></div>{queue !== 'attention' && <button className="textbutton" onClick={() => selectQueue('attention')}>Needs attention</button>}</div>
        <WorkspaceRecordTable key={queue+team} records={rows} limit={expanded?undefined:5} users={state.users} role="Admin" context={queue} label={queueLabels[queue]||'CRM records'} onOpen={(type,record)=>onOpen(type,record.id)}/>
        {rows.length > 5 && <button className="crm-list-toggle" onClick={() => setExpanded(!expanded)}>{expanded?'Show fewer':`Show all ${rows.length} records`}</button>}
      </section>
      <section className="panel crm-funnel"><div className="panelhead"><div><h2>Lead pipeline</h2><p>Current stage of every active record</p></div><span className="crm-total">{data.leads.length}</span></div><div className="crm-stage-list">{data.stages.map(({name,count},index) => <button key={name} className={stage === name?'selected':''} aria-pressed={stage === name} onClick={() => selectQueue('stage:'+name)}><span>{name}<strong>{count}</strong></span><span className="crm-stage-track"><i className={`stage-${index}`} style={{width:`${data.leads.length ? count/data.leads.length*100 : 0}%`}}/></span></button>)}</div><div className="crm-handoff-summary"><Send size={20} aria-hidden="true"/><span><strong>{data.leads.length?Math.round(data.handed.length/data.leads.length*100):0}% with Sales</strong><small>Share of current leads handed off</small></span></div></section>
    </div>
    <div className="crm-secondary-grid">
      <section className="panel"><div className="panelhead"><div><h2>CRM workload</h2><p>Open enquiries and leads by owner</p></div><Users size={21} aria-hidden="true"/></div><div className="crm-workload">{data.workload.map(person => <button key={person.id} onClick={() => selectQueue('owner:'+person.id)}><span className="avatar">{person.name.split(' ').map(part=>part[0]).slice(0,2).join('')}</span><span><strong>{person.name}</strong><small>{person.team} · {person.enquiries} enquiries · {person.leads} leads</small></span><span className={person.overdue?'crm-late':'crm-clear'}>{person.overdue ? person.overdue+' overdue' : 'On track'}</span></button>)}{!data.workload.length && <p className="emptytext">No active CRM staff in this team.</p>}</div></section>
      <section className="panel"><div className="panelhead"><div><h2>Source performance</h2><p>Enquiries, leads and handoffs by source</p></div></div><TableFilters query={sourceQuery} onQuery={setSourceQuery} searchLabel="Search sources" placeholder="Search a source" count={data.sources.filter(source=>source.name.toLowerCase().includes(sourceQuery.toLowerCase())).length} total={data.sources.length} active={!!sourceQuery} onReset={()=>setSourceQuery('')}/><div className="tablewrap"><table className="crm-source-table"><thead><tr><th>Source</th><th>Enquiries</th><th>Leads</th><th>To Sales</th></tr></thead><tbody>{data.sources.filter(source=>source.name.toLowerCase().includes(sourceQuery.toLowerCase())).map(source => <RecordRow recordId={source.name} key={source.name} onOpen={()=>selectQueue('source:'+source.name)}><td><button type="button" className="record" onClick={()=>selectQueue('source:'+source.name)}>{source.name}</button></td><td>{source.enquiries}</td><td>{source.leads}</td><td>{source.handed}</td></RecordRow>)}</tbody></table></div><details className="crm-lost-reasons"><summary>Lost reasons <span>{data.lost.length}</span></summary>{data.lost.map(lead => <button key={lead.id} onClick={() => onOpen('detail', lead.id)}><strong>{lead.customer}</strong><small>{lead.lostReason || 'No reason recorded'}</small></button>)}{!data.lost.length && <p>No lost leads in this team.</p>}</details></section>
    </div>
    <section className="panel crm-recent"><div className="panelhead"><div><h2>Recent CRM activity</h2><p>Customer work across the selected teams</p></div><History size={21} aria-hidden="true"/></div><div className="crm-audit-list">{data.audit.map(event => <button key={event.id} onClick={() => onOpen(state.enquiries.some(record=>record.id===event.recordId)?'enquiryReview':'detail',event.recordId)}><span><strong>{activityText(event.action)}</strong><small>{event.record} · {event.actor}</small></span><time dateTime={event.at}><CalendarDays size={15} aria-hidden="true"/>{new Date(event.at).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</time></button>)}{!data.audit.length && <p className="emptytext">Customer activity will appear here.</p>}</div></section>
  </div>;
}
