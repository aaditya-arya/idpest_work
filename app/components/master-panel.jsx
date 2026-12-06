'use client';

import React, {useEffect, useMemo, useRef, useState, useReducer} from 'react';
import {ArrowLeft, ArrowUpRight, ChevronRight, Users, FileText, CalendarDays, HardHat, Package, ShoppingCart, Phone, Wallet, CalendarCheck, UserRoundCheck} from 'lucide-react';
import {COLLECTIONS, DEPARTMENTS, MANAGEMENT_METRICS, rupees} from '../master-data.mjs';
import {buildCalendarEvents} from '../management-calendar.mjs';
import {initialManagementView,managementViewReducer} from '../management-navigation.mjs';
import {day} from '../workspace-model.mjs';
import {transitionWorkspace} from '../workspace-motion.mjs';
import WorkspaceDialog from './workspace-dialog';
import {RecordHero,RecordSection,RecordFields,RecordProgress,RecordNextStep,RecordScrollArea} from './record-detail';
import BusinessCalendar from './business-calendar';
import FieldLabel from './field-label';
import GlanceCard from './glance-card';
import RecordRow from './record-row';
import TableFilters from './table-filters';
import {filterCustomerType} from '../customer-type.mjs';
import {CustomerTypeBadge,CustomerTypeFilter} from './customer-type-controls';

const departmentIcons = {crm: Users, sales: FileText, purchase: ShoppingCart, store: Package, operations: CalendarDays, hr: UserRoundCheck, technician: HardHat};

const metricIcons = {jobs: CalendarCheck, enquiries: Phone, payments: Wallet, stock: Package};

export function ManagementHome({onSelect, onNavigate}) {
  return <>
    <h1 className="sr-only" id="master-title">Business overview</h1>
    <div className="master-metrics" aria-label="Business at a glance">
      {MANAGEMENT_METRICS.map(metric => {
        const records=COLLECTIONS[metric.id].rows;
        const priority=metric.id==='jobs'?[...records.filter(record=>record.status==='In progress').slice(0,2),...records.filter(record=>record.status==='Scheduled').slice(0,2),...records.filter(record=>record.status==='Completed').slice(0,1)]:[];
        const ordered=[...priority,...records.filter(record=>!priority.includes(record))];
        const rows=ordered.map(record=>({id:record.id,title:record.title,detail:metric.id==='payments'?`${record.id} · ${record.status}`:record.subtitle,trailing:metric.id==='payments'?record.subtitle.split(' · ')[0]:record.status,record}));
        const open=()=>onSelect({collection:metric.id});
        return <GlanceCard key={metric.id} className={`master-metric master-tone-${metric.tone}`} title={metric.label} columnLabel={metric.id==='payments'?'Outstanding':metric.id==='jobs'?'Stage':'Status'} value={metric.value} hint={metric.id==='jobs'?`${records.filter(row=>row.status==='Completed').length} completed · ${records.filter(row=>row.status==='In progress').length} in progress`:metric.hint} Icon={metricIcons[metric.id]} rows={rows} onOpen={open} onOpenRow={record=>onSelect({collection:metric.id,recordId:record.id})}>
          {metric.id==='stock'&&<div className="stock-glance" aria-label="Stock available against minimum">{records.slice(0,5).map((record,index)=><button type="button" key={record.id} onClick={()=>onSelect({collection:'stock',recordId:record.id})} title={record.title}><span className="stock-glance-name">{['Gloves','Cartridges','Sealing tape','Placards','Labels'][index]}</span><span className="stock-level-track" aria-hidden="true"><i style={{height:`${Math.min(100,record.quantity/record.minimum*100)}%`}}/></span><strong>{record.quantity}<small>{record.unit}</small><small>min {record.minimum}</small></strong></button>)}<p>Available / minimum level · select an item for details</p></div>}
        </GlanceCard>;
      })}
    </div>
    <div className="master-department-section"><div className="master-section-title"><h3>Departments</h3><span>7 connected teams</span></div>
    <div className="master-departments">
      {DEPARTMENTS.map(department => {
        const Icon = departmentIcons[department.id];
        return <button key={department.id} onClick={() => department.id === 'crm' ? onNavigate('CRM') : onSelect({department: department.id})}><span className="master-department-icon"><Icon size={20}/></span><span><strong>{department.name}</strong><small>{department.caption}</small></span><ChevronRight size={18}/></button>;
      })}
    </div>
    <button className="master-case-link" onClick={() => onNavigate('CRM')}><span><strong>Open CRM overview</strong><small>Current enquiries, follow-ups, pipeline and team workload</small></span><ArrowUpRight size={21}/></button></div>
  </>;
}

const field=(record,label)=>record.fields.find(([name])=>name===label)?.[1]||'?';
function ManagementRecords({records,collectionId,onSelect,selectedId}) {
  const [query,setQuery]=useState(''),[status,setStatus]=useState('All'),[type,setType]=useState('All');
  const matching=records.filter(record=>(status==='All'||record.status===status)&&[record.id,record.title,record.subtitle,record.phone,...record.fields.flat()].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const filtered=filterCustomerType(matching,type);
  const reset=()=>{setQuery('');setStatus('All');setType('All')};
  const extras={
    jobs:[['Location',row=>field(row,'Location')],['Time',row=>field(row,'Time')],['Technician',row=>field(row,'Assigned technician')]],
    enquiries:[['Contact',row=>field(row,'Contact')],['Phone number',row=>row.phone||'?'],['Customer type',row=><CustomerTypeBadge record={row}/>],['Source',row=>field(row,'Source')]],
    payments:[['Outstanding',row=>rupees(row.amount)],['Location',row=>field(row,'Location')]],
    stock:[['Available',row=>`${row.quantity} ${row.unit}`],['Minimum',row=>row.minimum],['Store',row=>field(row,'Store location')]],
    quotations:[['Value',row=>rupees(row.amount)],['Sales owner',row=>field(row,'Sales owner')]],
    purchases:[['Supplier',row=>field(row,'Supplier')],['Value',row=>rupees(row.amount)]],
    people:[['Department',row=>field(row,'Department')],['Role',row=>field(row,'Role')]],
    teams:[['Assignments',row=>row.subtitle]]
  }[collectionId]||[];
  return <div className="record-table-section"><TableFilters query={query} onQuery={setQuery} selects={[{label:collectionId==='jobs'?'Job stage':'Status',value:status,values:['All',...new Set(records.map(record=>record.status))],onChange:setStatus}]} count={filtered.length} total={records.length} onReset={reset} active={!!query||status!=='All'||type!=='All'}>{collectionId==='enquiries'&&<CustomerTypeFilter records={matching} value={type} onChange={setType}/>}</TableFilters><div className="tablewrap workspace-record-table"><table aria-label={COLLECTIONS[collectionId].title}><thead><tr><th scope="col">Reference</th><th scope="col">{collectionId==='stock'?'Item':collectionId==='people'||collectionId==='teams'?'Name':'Customer / subject'}</th>{extras.map(([label])=><th key={label} scope="col">{label}</th>)}<th scope="col">{collectionId==='jobs'?'Job stage':'Status'}</th></tr></thead><tbody>{filtered.map(record=><RecordRow recordId={record.id} key={record.id} data-selected={record.id===selectedId||undefined} onOpen={()=>onSelect(record)}><td>{record.id}</td><td><button type="button" className="record" onClick={()=>onSelect(record)}>{record.title}</button></td>{extras.map(([label,render])=><td key={label}>{render(record)}</td>)}<td><span className="badge">{record.status}</span></td></RecordRow>)}</tbody></table>{!filtered.length&&<p className="emptytext">No records match these filters.</p>}</div></div>;
}

export function ManagementRecordInfo({record,collectionId,onClose}) {
 const fields=record.fields.filter(([label])=>!['Next step','Status'].includes(label));
 const schedule=fields.filter(([label])=>/time|date|location|address/i.test(label));
 const people=fields.filter(([label])=>!schedule.some(([name])=>name===label)&&/technician|coordinator|owner|supplier|department|contact|phone|email|attendance|role/i.test(label));
 const details=fields.filter(([label])=>![...schedule,...people].some(([name])=>name===label));
 const next=record.fields.find(([label])=>label==='Next step')?.[1];
 const progress=['Scheduled','In progress','Completed'];
 return <div className="record-detail-view"><RecordScrollArea><div className="record-detail-body"><RecordHero reference={record.id} status={record.status} subtitle={COLLECTIONS[collectionId].title} amount={record.amount?rupees(record.amount):undefined} caption={collectionId==='payments'?'Outstanding amount':'Value'}/>{collectionId==='jobs'&&progress.includes(record.status)&&<RecordProgress steps={progress} current={progress.indexOf(record.status)}/>}</div><div className="record-tab-panel" data-view="details" data-layout="summary">
 {details.length>0&&<RecordSection title={collectionId==='stock'?'Stock details':collectionId==='payments'?'Payment details':collectionId==='people'?'Staff profile':'Record details'}><RecordFields fields={details}/></RecordSection>}
 {schedule.length>0&&<RecordSection title={collectionId==='jobs'?'Schedule & location':'Dates & location'}><RecordFields fields={schedule}/></RecordSection>}
 {people.length>0&&<RecordSection title={collectionId==='jobs'?'Assignment':collectionId==='purchases'?'Supplier':'People & responsibility'}><RecordFields fields={people}/></RecordSection>}
 {next&&<RecordNextStep>{next}</RecordNextStep>}
 </div></RecordScrollArea><div className="formfooter drawer-actionbar"><button type="button" onClick={onClose}>Close</button></div></div>;
}

export function ManagementDetail({selection,onNavigate,onSelect,selectedId}) {
 const department=DEPARTMENTS.find(item=>item.id===selection.department);
 const collectionId=department?.collection||selection.collection,collection=COLLECTIONS[collectionId];
 if(!collection)return null;
 return <>
  <div className="master-intro"><h2 id="master-title">{collection.title}</h2><p>{collection.description}</p></div>
  {department&&<div className="master-department-stats">{department.stats.map(([label,value])=><div key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>}
  <div className="master-section-title"><h3>{collection.rows.length} records</h3><span>Select a row to open details</span></div>
  <ManagementRecords records={collection.rows} collectionId={collectionId} selectedId={selectedId} onSelect={record=>onSelect({...selection,recordId:record.id})}/>
  {['crm','sales'].includes(department?.id)&&<button className="master-case-link" onClick={()=>onNavigate(department.id==='sales'?'Leads':'Enquiries')}><span><strong>{department.id==='sales'?'Open sales leads':'Open CRM enquiries'}</strong></span></button>}
 </>;
}

export default function AdminMaster({onNavigate}) {
  const [{selection,inspection},dispatch] = useReducer(managementViewReducer,initialManagementView);
  const [today] = useState(() => day());
  const events = useMemo(() => buildCalendarEvents(today), [today]);
  const content = useRef(null), back = useRef(null), previousSelection = useRef(null);
  const scope=selection?.department||selection?.collection||'overview';
  const select=next=>transitionWorkspace(()=>dispatch({type:'select',target:next}),{kind:next?.recordId?'drawer':'page',direction:!next?'back':'forward'});
  const inspectedCollection=DEPARTMENTS.find(item=>item.id===inspection?.department)?.collection||inspection?.collection;
  const inspected=COLLECTIONS[inspectedCollection]?.rows.find(record=>record.id===inspection?.recordId);
  const closeRecord=()=>dispatch({type:'close-record'});
  useEffect(() => {
    if (selection) {window.scrollTo({top: 0, behavior: 'instant'}); if(!selection.recordId)back.current?.focus({preventScroll: true});}
    else if (previousSelection.current) {window.scrollTo({top: 0, behavior: 'instant'}); content.current?.querySelector('button')?.focus({preventScroll: true});}
    previousSelection.current = selection;
  }, [scope]);
  return <><div className={`admin-master-layout ${selection?'master-detail-layout':'master-home-layout'}`}>
    <section className="master-main" aria-label="Business overview" ref={content}>
      {selection && <div className="master-detail-nav"><button ref={back} className="master-page-back" onClick={() => select(null)}><ArrowLeft size={19}/>Back to overview</button><span>{selection.department ? 'Department' : 'Business overview'}</span></div>}
      <div key={selection?.department || selection?.collection || 'overview'} className="master-view">{selection ? <ManagementDetail selection={selection} selectedId={inspection?.recordId} onNavigate={onNavigate} onSelect={select}/> : <ManagementHome onSelect={select} onNavigate={onNavigate}/>}</div>
    </section>
    {!selection&&<BusinessCalendar events={events} today={today}/>}
  </div>{inspected&&<WorkspaceDialog key={inspectedCollection+inspected.id} title={inspected.title} subtitle={COLLECTIONS[inspectedCollection].title} onClose={closeRecord}>{({onCancel})=><ManagementRecordInfo record={inspected} collectionId={inspectedCollection} onClose={onCancel}/>}</WorkspaceDialog>}</>;
}
