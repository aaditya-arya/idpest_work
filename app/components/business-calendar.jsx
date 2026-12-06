'use client';
import React, {useMemo, useState} from 'react';
import {transitionWorkspace} from '../workspace-motion.mjs';
import WorkspaceDialog from './workspace-dialog';
import {RecordHero,RecordSection,RecordFields,RecordScrollArea} from './record-detail';
import {ChevronLeft, ChevronRight, CheckCheck, FileText, Package} from 'lucide-react';
import {EVENT_TYPES, dateLabel, shiftDate, shiftMonth, monthDays, eventsOnDate, dailyTotals, activityPreview} from '../management-calendar.mjs';

const icons = {job: CheckCheck, invoice: FileText, stock: Package};
export function CalendarActivity({events, selectedDate, category = 'all'}) {
  const rows = eventsOnDate(events, selectedDate, category);
  const [expanded,setExpanded]=useState(false),[activeEvent,setActiveEvent]=useState(null);
  const preview=expanded?rows:activityPreview(rows);
  return <div className="calendar-events" aria-live="polite" aria-label={`Activity on ${dateLabel(selectedDate)}`}>
    {!!rows.length&&<p className="calendar-preview-caption">{expanded?rows.length:Math.min(5,rows.length)} of {rows.length} activities{category==='all'?' · jobs, invoices & stock':''}</p>}
    {preview.map(event => {
      const type = EVENT_TYPES.find(item => item.id === event.type), Icon = icons[event.type];
      return <button type="button" key={event.id} className={`calendar-event calendar-event-open event-${event.type}`} aria-label={`Open ${type.singular.toLowerCase()}: ${event.title}`} onClick={()=>transitionWorkspace(()=>setActiveEvent(event),{kind:'drawer'})}><span className="calendar-event-icon"><Icon size={17}/></span><span><small>{type.singular}</small><strong>{event.title}</strong><small>{event.subtitle}</small></span><ChevronRight size={16}/></button>;
    })}
    {!rows.length && <p className="calendar-empty">{category === 'all' ? 'No activity recorded for this date.' : `No ${EVENT_TYPES.find(type => type.id === category).label.toLowerCase()} recorded for this date.`}</p>}
    {activeEvent&&<WorkspaceDialog title={activeEvent.title} subtitle={`${EVENT_TYPES.find(type=>type.id===activeEvent.type).singular} / ${dateLabel(selectedDate)}`} onClose={()=>setActiveEvent(null)}>{({onCancel})=><div className="record-detail-view"><RecordScrollArea><div className="record-detail-body"><RecordHero reference={activeEvent.id} status={activeEvent.type==='job'?'Completed':activeEvent.type==='invoice'?'Created':'Low stock'} subtitle={activeEvent.subtitle} Icon={icons[activeEvent.type]}/></div><div className="record-tab-panel" data-view="details"><RecordSection title="Activity details"><RecordFields fields={activeEvent.fields}/></RecordSection></div></RecordScrollArea><div className="formfooter drawer-actionbar"><button type="button" onClick={onCancel}>Close</button></div></div>}</WorkspaceDialog>}
    {rows.length>5&&<button type="button" className="textbutton calendar-expand" onClick={()=>setExpanded(value=>!value)}>{expanded?'Show five activities':`View all ${rows.length} activities`}</button>}
  </div>;
}

export default function BusinessCalendar({events, today}) {
  const [selectedDate, setSelectedDate] = useState(today), [month, setMonth] = useState(today), [category, setCategory] = useState('all');
  const totals = dailyTotals(events, selectedDate), cells = monthDays(month);
  const byDate = useMemo(() => {
    const result = new Map();
    for (const event of events) {if (!result.has(event.date)) result.set(event.date,{job:0,invoice:0,stock:0}); result.get(event.date)[event.type]++;}
    return result;
  }, [events]);
  const monthTotals=Object.fromEntries(EVENT_TYPES.map(type=>[type.id,events.filter(event=>event.type===type.id&&event.date.startsWith(month.slice(0,7))).length]));
  const chooseDate = date => {setSelectedDate(date); setMonth(date); setCategory('all');};
  function moveSelection(event, date) {
    const offset = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7}[event.key];
    if (offset === undefined) return;
    event.preventDefault(); const next = shiftDate(date, offset); chooseDate(next);
    requestAnimationFrame(() => document.querySelector(`[data-calendar-date="${next}"]`)?.focus());
  }
  return <aside className="business-calendar" aria-label="Business activity calendar">
    <div className="calendar-panel"><div className="calendar-heading"><h2>Calendar</h2><button className="textbutton" onClick={() => chooseDate(today)}>Today</button></div>
      <div className="calendar-month-nav"><button className="icon" aria-label="Previous month" onClick={() => setMonth(shiftMonth(month, -1))}><ChevronLeft size={18}/></button><h3 aria-live="polite">{dateLabel(month, {month: 'long', year: 'numeric'})}</h3><button className="icon" aria-label="Next month" onClick={() => setMonth(shiftMonth(month, 1))}><ChevronRight size={18}/></button></div>
      <div className="calendar-month-totals" aria-label="Activity recorded this month">{EVENT_TYPES.map(type=><div key={type.id}>{React.createElement(icons[type.id],{size:17,'aria-hidden':true})}<strong>{monthTotals[type.id]}</strong><span>{type.id==='job'?'Jobs done':type.id==='invoice'?'Invoices':'Stock alerts'}</span></div>)}</div>
      <div className="calendar-weekdays" aria-hidden="true">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <span key={day}>{day}</span>)}</div>
      <div key={month.slice(0,7)} className="calendar-days" role="group" aria-label={dateLabel(month, {month: 'long', year: 'numeric'})}>{cells.map((date,index)=>{
        if(!date)return <span key={`blank-${index}`} aria-hidden="true"/>;
        const counts=byDate.get(date),total=counts?Object.values(counts).reduce((sum,count)=>sum+count,0):0;
        return <button key={date} data-calendar-date={date} className={(date===selectedDate?'selected ':'')+(date===today?'is-today':'')} aria-pressed={date===selectedDate} aria-current={date===today?'date':undefined} aria-label={`${dateLabel(date)}${date===today?', today':''}${counts?`, ${counts.job} jobs done, ${counts.invoice} invoices, ${counts.stock} stock alerts`:', no activity'}`} onClick={()=>chooseDate(date)} onKeyDown={event=>moveSelection(event,date)}><span>{Number(date.slice(-2))}</span><span className={`calendar-cell-count${total?' has-activity':''}`} aria-hidden="true">{total||'–'}</span></button>;
      })}</div>
      <p className="calendar-count-key">Counts show daily activity</p>
    </div>
    <section className="calendar-daily"><div className="calendar-daily-heading"><h3>{selectedDate === today ? 'Today' : dateLabel(selectedDate, {weekday: 'long'})}</h3><span>{dateLabel(selectedDate, {day: 'numeric', month: 'short'})}</span></div>
      <div className="calendar-totals" aria-label="Filter daily activity">{EVENT_TYPES.map(type => <button key={type.id} className={`daily-total event-${type.id}`} aria-pressed={category === type.id} onClick={() => setCategory(category === type.id ? 'all' : type.id)}><span className="daily-total-value">{React.createElement(icons[type.id], {size:19,'aria-hidden':true})}<strong>{totals[type.id]}</strong></span><span>{type.label}</span></button>)}</div>
      {category !== 'all' && <button className="calendar-show-all textbutton" onClick={() => setCategory('all')}>Show all activity</button>}
      <CalendarActivity key={`${selectedDate}-${category}`} events={events} selectedDate={selectedDate} category={category}/>
    </section>
  </aside>;
}
