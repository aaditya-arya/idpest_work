'use client';

import React, {useEffect, useMemo, useRef, useState} from 'react';
import {ArrowLeft, ArrowUpRight, ChevronRight, Users, FileText, CalendarDays, HardHat, Package, ShoppingCart, Phone, Wallet, CalendarCheck, UserRoundCheck} from 'lucide-react';
import {COLLECTIONS, DEPARTMENTS, MANAGEMENT_METRICS} from '../master-data.mjs';
import {buildCalendarEvents} from '../management-calendar.mjs';
import {day} from '../workspace-model.mjs';
import BusinessCalendar from './business-calendar';
import FieldLabel from './field-label';

const departmentIcons = {crm: Users, sales: FileText, purchase: ShoppingCart, store: Package, operations: CalendarDays, hr: UserRoundCheck, technician: HardHat};

const metricIcons = {jobs: CalendarCheck, enquiries: Phone, payments: Wallet, stock: Package};
const recordIcons = {jobs: CalendarCheck, enquiries: Phone, payments: Wallet, stock: Package, purchases: ShoppingCart, quotations: FileText, teams: HardHat, people: Users};

export function ManagementHome({onSelect, onNavigate}) {
  return <>
    <h1 className="sr-only" id="master-title">Master business overview</h1>
    <div className="master-metrics" aria-label="Business at a glance">
      {MANAGEMENT_METRICS.map(metric => {const Icon=metricIcons[metric.id];return <button key={metric.id} className={`master-metric master-tone-${metric.tone}`} onClick={() => onSelect({collection: metric.id})} aria-label={`${metric.label}: ${metric.value}. ${metric.hint}`}>
        <span><span className="master-metric-label"><Icon size={20} aria-hidden="true"/>{metric.label}</span><ArrowUpRight size={18}/></span><strong>{metric.value}</strong><small>{metric.hint}</small>
      </button>})}
    </div>
    <div className="master-section-title"><h3>Departments</h3><span>7 connected teams</span></div>
    <div className="master-departments">
      {DEPARTMENTS.map(department => {
        const Icon = departmentIcons[department.id];
        return <button key={department.id} onClick={() => department.id === 'crm' ? onNavigate('CRM') : onSelect({department: department.id})}><span className="master-department-icon"><Icon size={20}/></span><span><strong>{department.name}</strong><small>{department.caption}</small></span><ChevronRight size={18}/></button>;
      })}
    </div>
    <button className="master-case-link" onClick={() => onNavigate('CRM')}><span><strong>Open CRM overview</strong><small>Current enquiries, follow-ups, pipeline and team workload</small></span><ArrowUpRight size={21}/></button>
  </>;
}

export function ManagementDetail({selection, onNavigate}) {
  const department = DEPARTMENTS.find(item => item.id === selection.department);
  const collection = COLLECTIONS[department?.collection || selection.collection];
  if (!collection) return null;
  const RowIcon=recordIcons[department?.collection || selection.collection]||FileText;
  return <>
    <div className="master-intro"><p className="eyebrow">{department ? 'DEPARTMENT OVERVIEW' : 'BUSINESS OVERVIEW'}</p><h2 id="master-title">{department?.name || collection.title}</h2><p>{department?.summary || collection.description}</p></div>
    {department && <div className="master-department-stats">{department.stats.map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>}
    <div className="master-section-title"><h3>{collection.title}</h3><span>{collection.rows.length} {collection.rows.length === 1 ? 'record' : 'records'}</span></div>
    <p className="master-list-hint">Select a record for its details and next step.</p>
    <div className="master-records">{collection.rows.map(record => <details key={record.id} className="master-record">
      <summary><span className="master-record-symbol"><RowIcon size={23} aria-hidden="true"/></span><span className="master-record-summary-body"><small className="master-record-id">{record.id}</small><strong>{record.title}</strong><small>{record.subtitle}</small><span className="master-record-status">{record.status}</span></span><ChevronRight size={18}/></summary>
      <dl>{record.fields.map(([label, value]) => <div key={label}><dt><FieldLabel label={label}/></dt><dd>{value}</dd></div>)}</dl>
    </details>)}</div>
    {['crm', 'sales'].includes(department?.id) && <button className="master-case-link" onClick={() => onNavigate(department.id === 'sales' ? 'Leads' : 'Enquiries')}><span><strong>{department.id === 'sales' ? 'Open sales opportunities' : 'Open CRM enquiries'}</strong><small>Continue in the current workspace</small></span><ArrowUpRight size={21}/></button>}
  </>;
}

export default function AdminMaster({onNavigate}) {
  const [selection, setSelection] = useState(null);
  const [today] = useState(() => day());
  const events = useMemo(() => buildCalendarEvents(today), [today]);
  const content = useRef(null), back = useRef(null), previousSelection = useRef(null);
  useEffect(() => {
    if (selection) {window.scrollTo({top: 0, behavior: 'instant'}); back.current?.focus({preventScroll: true});}
    else if (previousSelection.current) {window.scrollTo({top: 0, behavior: 'instant'}); content.current?.querySelector('button')?.focus({preventScroll: true});}
    previousSelection.current = selection;
  }, [selection]);
  return <div className="admin-master-layout">
    <section className="master-main" aria-label="Master business overview" ref={content}>
      {selection && <div className="master-detail-nav"><button ref={back} className="master-page-back" onClick={() => setSelection(null)}><ArrowLeft size={19}/>Back to overview</button><span>{selection.department ? 'Department' : 'Business overview'}</span></div>}
      <div key={selection?.department || selection?.collection || 'overview'} className="master-view">{selection ? <ManagementDetail selection={selection} onNavigate={onNavigate}/> : <ManagementHome onSelect={setSelection} onNavigate={onNavigate}/>}</div>
    </section>
    <BusinessCalendar events={events} today={today}/>
  </div>;
}
