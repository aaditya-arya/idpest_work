'use client';
import {useRef,useState} from 'react';
import {Clock3,Phone,CalendarDays,Users,Send,FileText,IndianRupee,ShieldCheck,X} from 'lucide-react';
import WorkspaceRecordTable from './workspace-record-table';
import {transitionWorkspace} from '../workspace-motion.mjs';
import {roleWork} from '../role-work.mjs';
import GlanceCard,{workspacePreview,previewColumn} from './glance-card';

const money = value => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
const icons = {overdue:Clock3,enquiries:Phone,today:CalendarDays,leads:Users,handed:Send,unquoted:FileText,visits:CalendarDays,awaiting:Clock3,expiring:Clock3,approvals:ShieldCheck,pipeline:IndianRupee};

export default function RoleSummary({data,onOpen}) {
  const [selected,setSelected] = useState(null), [expanded,setExpanded] = useState(false);
  const drilldown=useRef(null);
  const {metrics} = roleWork(data);
  const detail = metrics.find(metric => metric.id === selected);
  function selectMetric(id) {
    setSelected(id);setExpanded(false);
    requestAnimationFrame(()=>drilldown.current?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
  }
  return <div className="role-summary">
    <div className="work-metrics" aria-label={`${data.user.role} at a glance`}>{metrics.map(metric => <GlanceCard key={metric.id} className={`work-metric work-tone-${metric.tone || 'plain'}`} title={metric.label} value={metric.currency?money(metric.value):metric.value} hint={metric.hint} columnLabel={previewColumn(metric.id)} Icon={icons[metric.id]||FileText} rows={metric.records.map(record=>workspacePreview(record,metric.id))} selected={selected===metric.id} onOpen={()=>selectMetric(metric.id)} onOpenRow={record=>onOpen(record.kind==='enquiry'?'enquiryReview':'detail',record)}/>)}</div>
    {detail && <section ref={drilldown} className="panel work-drilldown" aria-label={detail.label}><div className="panelhead"><div><h2>{detail.label}</h2><p>{detail.records.length} records · select one to continue</p></div><button className="icon" onClick={() => transitionWorkspace(()=>setSelected(null),{direction:'back'})} aria-label="Close work summary"><X size={20}/></button></div><WorkspaceRecordTable key={detail.id} records={detail.records} limit={expanded?undefined:5} users={data.users} role={data.user.role} context={detail.id} label={detail.label} onOpen={onOpen} empty="Nothing waiting in this view."/>{detail.records.length > 5 && <button className="work-show-all" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer' : `Show all ${detail.records.length} records`}</button>}</section>}
  </div>;
}
