'use client';
import {useState} from 'react';
import {Clock3,Phone,CalendarDays,Users,Send,FileText,IndianRupee,ShieldCheck,X} from 'lucide-react';
import {roleWork} from '../role-work.mjs';

const money = value => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value);
const icons = {overdue:Clock3,enquiries:Phone,today:CalendarDays,leads:Users,handed:Send,unquoted:FileText,visits:CalendarDays,awaiting:Clock3,expiring:Clock3,approvals:ShieldCheck,pipeline:IndianRupee};

export default function RoleSummary({data,onOpen}) {
  const [selected,setSelected] = useState(null), [expanded,setExpanded] = useState(false);
  const {metrics} = roleWork(data);
  const detail = metrics.find(metric => metric.id === selected);
  return <div className="role-summary">
    <div className="work-metrics" aria-label={`${data.user.role} at a glance`}>{metrics.map(metric => {const Icon=icons[metric.id] || FileText;return <button key={metric.id} className={`work-metric work-tone-${metric.tone || 'plain'}`} aria-pressed={selected === metric.id} onClick={() => {setSelected(selected === metric.id ? null : metric.id);setExpanded(false)}}><span><Icon size={21} aria-hidden="true"/>{metric.label}</span><strong>{metric.currency ? money(metric.value) : metric.value}</strong><small>{metric.hint}</small></button>})}</div>
    {detail && <section className="panel work-drilldown" aria-label={detail.label}><div className="panelhead"><div><h2>{detail.label}</h2><p>{detail.records.length} records · select one to continue</p></div><button className="icon" onClick={() => setSelected(null)} aria-label="Close work summary"><X size={20}/></button></div><div className="work-records">{(expanded ? detail.records : detail.records.slice(0,5)).map(record => <button key={record.kind+record.id} onClick={() => onOpen(record.kind === 'enquiry' ? 'enquiryReview' : 'detail',record)}><span><strong>{record.customer || record.company || record.person}</strong><small>{record.kind === 'enquiry' ? 'Enquiry' : record.stage} · {record.phone}</small></span><span>{record.quote?.status || (record.followUp || 'No follow-up set')}</span></button>)}{!detail.records.length && <p className="emptytext">Nothing waiting in this view.</p>}</div>{detail.records.length > 5 && <button className="work-show-all" onClick={() => setExpanded(!expanded)}>{expanded ? 'Show fewer' : `Show all ${detail.records.length} records`}</button>}</section>}
  </div>;
}
