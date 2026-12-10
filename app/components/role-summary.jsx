'use client';
import {useRef,useState} from 'react';
import {Clock3,Phone,CalendarDays,Users,Send,FileText,IndianRupee,ShieldCheck,X} from 'lucide-react';
import WorkspaceRecordTable from './workspace-record-table';
import {transitionWorkspace} from '../workspace-motion.mjs';
import {roleWork} from '../role-work.mjs';
import GlanceCard from './glance-card';
import {workBreakdown} from '../overview-breakdown.mjs';

const money = value => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
const icons = {overdue:Clock3,enquiries:Phone,today:CalendarDays,leads:Users,handed:Send,unquoted:FileText,visits:CalendarDays,awaiting:Clock3,expiring:Clock3,approvals:ShieldCheck,pipeline:IndianRupee};

export default function RoleSummary({data,onOpen}) {
  const [selected,setSelected] = useState(null), [selectedStat,setSelectedStat]=useState(null), [expanded,setExpanded] = useState(false);
  const drilldown=useRef(null);
  const {metrics} = roleWork(data);
  const cards=metrics.map(metric=>({...metric,stats:workBreakdown(metric.id,metric.records,{currency:metric.currency})}));
  const detail = cards.find(metric => metric.id === selected);
  const segment=detail?.stats.find(stat=>stat.id===selectedStat),records=segment?.records||detail?.records||[];
  const detailLabel=detail?detail.label+(segment?' · '+segment.label:''):'';
  function selectMetric(id,stat=null) {
    setSelected(id);setSelectedStat(stat);setExpanded(false);
    requestAnimationFrame(()=>drilldown.current?.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'}));
  }
  return <div className="role-summary">
    <div className="work-metrics" aria-label={`${data.user.role} at a glance`}>{cards.map(metric => <GlanceCard key={metric.id} className={`work-metric work-tone-${metric.tone || 'plain'}`} title={metric.label} value={metric.currency?money(metric.value):metric.value} hint={['leads','awaiting'].includes(metric.id)?metric.hint:undefined} Icon={icons[metric.id]||FileText} stats={metric.stats} selected={selected===metric.id} selectedStat={selectedStat} onOpen={()=>selectMetric(metric.id)} onOpenStat={stat=>selectMetric(metric.id,stat.id)}/>)}</div>
    {detail && <section ref={drilldown} className="panel work-drilldown" aria-label={detailLabel}><div className="panelhead"><div><h2>{detailLabel}</h2><p>{records.length} records · select one to continue</p></div><div className="actions">{segment&&<button className="textbutton" onClick={()=>selectMetric(detail.id)}>View all {detail.label.toLowerCase()}</button>}<button className="icon" onClick={() => transitionWorkspace(()=>setSelected(null),{direction:'back'})} aria-label="Close work summary"><X size={20}/></button></div></div><WorkspaceRecordTable key={detail.id+':'+(selectedStat||'all')} records={records} limit={expanded?undefined:5} users={data.users} role={data.user.role} context={detail.id} label={detailLabel} onOpen={onOpen} empty="Nothing waiting in this view."/>{records.length > 5 && <button className="work-show-all" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer' : `Show all ${records.length} records`}</button>}</section>}
  </div>;
}
