'use client';
import React, {useMemo, useState} from 'react';
import FieldLabel from './field-label';
import {ChevronLeft, ChevronRight, CheckCheck, FileText, Package} from 'lucide-react';
import {EVENT_TYPES, dateLabel, shiftDate, shiftMonth, monthDays, eventsOnDate, dailyTotals} from '../management-calendar.mjs';

const icons = {job: CheckCheck, invoice: FileText, stock: Package};
export function CalendarActivity({events, selectedDate, category = 'all'}) {
  const rows = eventsOnDate(events, selectedDate, category);
  return <div className="calendar-events" aria-live="polite" aria-label={`Activity on ${dateLabel(selectedDate)}`}>
    {rows.map(event => {
      const type = EVENT_TYPES.find(item => item.id === event.type), Icon = icons[event.type];
      return <details key={event.id} className={`calendar-event event-${event.type}`}><summary><span className="calendar-event-icon"><Icon size={17}/></span><span><small>{type.singular}</small><strong>{event.title}</strong><small>{event.subtitle}</small></span><ChevronRight size={16}/></summary><dl>{event.fields.map(([label, value]) => <div key={label}><dt><FieldLabel label={label}/></dt><dd>{value}</dd></div>)}</dl></details>;
    })}
    {!rows.length && <p className="calendar-empty">{category === 'all' ? 'No activity recorded for this date.' : `No ${EVENT_TYPES.find(type => type.id === category).label.toLowerCase()} recorded for this date.`}</p>}
  </div>;
}

export default function BusinessCalendar({events, today}) {
  const [selectedDate, setSelectedDate] = useState(today), [month, setMonth] = useState(today), [category, setCategory] = useState('all');
  const totals = dailyTotals(events, selectedDate), cells = monthDays(month);
  const byDate = useMemo(() => {
    const result = new Map();
    for (const event of events) {if (!result.has(event.date)) result.set(event.date, new Set()); result.get(event.date).add(event.type);}
    return result;
  }, [events]);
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
      <div className="calendar-weekdays" aria-hidden="true">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(day => <span key={day}>{day}</span>)}</div>
      <div className="calendar-days" role="group" aria-label={dateLabel(month, {month: 'long', year: 'numeric'})}>{cells.map((date, index) => date ? <button key={date} data-calendar-date={date} className={(date === selectedDate ? 'selected ' : '') + (date === today ? 'is-today' : '')} aria-pressed={date === selectedDate} aria-current={date === today ? 'date' : undefined} aria-label={`${dateLabel(date)}${date === today ? ', today' : ''}${byDate.has(date) ? ', activity available' : ', no activity'}`} onClick={() => chooseDate(date)} onKeyDown={event => moveSelection(event, date)}><span>{Number(date.slice(-2))}</span><span className="calendar-dots" aria-hidden="true">{EVENT_TYPES.filter(type => byDate.get(date)?.has(type.id)).map(type => <i className={`event-dot dot-${type.id}`} key={type.id}/>)}</span></button> : <span key={`blank-${index}`} aria-hidden="true"/>)}</div>
      <div className="calendar-legend">{EVENT_TYPES.map(type => <span key={type.id}><i className={`event-dot dot-${type.id}`}/>{type.id === 'job' ? 'Jobs' : type.id === 'invoice' ? 'Invoices' : 'Stock'}</span>)}</div>
    </div>
    <section className="calendar-daily"><div className="calendar-daily-heading"><h3>{selectedDate === today ? 'Today' : dateLabel(selectedDate, {weekday: 'long'})}</h3><span>{dateLabel(selectedDate, {day: 'numeric', month: 'short'})}</span></div>
      <div className="calendar-totals" aria-label="Filter daily activity">{EVENT_TYPES.map(type => <button key={type.id} className={`daily-total event-${type.id}`} aria-pressed={category === type.id} onClick={() => setCategory(category === type.id ? 'all' : type.id)}><span className="daily-total-value">{React.createElement(icons[type.id], {size:19,'aria-hidden':true})}<strong>{totals[type.id]}</strong></span><span>{type.label}</span></button>)}</div>
      {category !== 'all' && <button className="calendar-show-all textbutton" onClick={() => setCategory('all')}>Show all activity</button>}
      <CalendarActivity key={`${selectedDate}-${category}`} events={events} selectedDate={selectedDate} category={category}/>
    </section>
  </aside>;
}
