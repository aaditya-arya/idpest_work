'use client';
import {ArrowUpRight,CheckCheck,LoaderCircle,Clock3,CalendarDays,CalendarClock,AlarmClock,FilePenLine,ShieldCheck,Send} from 'lucide-react';

const statIcons={completed:CheckCheck,progress:LoaderCircle,pending:Clock3,overdue:AlarmClock,today:CalendarDays,upcoming:CalendarClock,draft:FilePenLine,approval:ShieldCheck,customer:Send};

export default function GlanceCard({title,value,hint,Icon,stats=[],onOpen,onOpenStat,className='',selected,selectedStat,children}) {
  const currency=String(value).includes('₹');
  return <section className={`glance-card ${className}`} aria-label={title} data-selected={selected || undefined}>
    <button type="button" className="glance-open" onClick={onOpen} aria-label={`View all ${title.toLowerCase()}: ${value}${currency?'':' records'}`}>
      <span className="glance-symbol" aria-hidden="true"><Icon size={30} strokeWidth={1.7}/></span><span className="glance-title">{title}</span>
      <ArrowUpRight className="glance-open-arrow" size={18} aria-hidden="true"/>
      {currency&&<strong className="glance-value glance-currency" title={String(value)}>{value}</strong>}{hint&&<span className="glance-hint" title={hint}>{hint}</span>}
    </button>
    {children || <div className="glance-stats" role="group" aria-label={`${title} breakdown`} style={{'--glance-columns':stats.length>3?2:Math.max(1,stats.length)}}>{stats.map(stat=>{const StatIcon=stat.Icon||statIcons[stat.id]||Icon;return <button key={stat.id} type="button" className="glance-stat" data-tone={stat.tone} aria-pressed={!!selected&&selectedStat===stat.id} aria-label={`${title}: ${stat.label}, ${stat.count} records${stat.hint?', '+stat.hint:''}`} onClick={()=>onOpenStat(stat)}><span className="glance-stat-watermark" aria-hidden="true"><StatIcon size={100} strokeWidth={1.25}/></span><strong>{stat.count}</strong><span className="glance-stat-label">{stat.label}</span>{stat.hint&&<small>{stat.hint}</small>}<ArrowUpRight className="glance-stat-arrow" size={14} aria-hidden="true"/></button>;})}</div>}
  </section>;
}
