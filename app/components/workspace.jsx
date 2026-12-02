'use client';
import React,{useState,useEffect,useContext,createContext,useId} from 'react';
import Dashboard from './dashboard';
import {Enquiries,EnquiryDialog,LeadFields,QuotationFields} from './enquiries';
import WorkspaceRecordTable from './workspace-record-table';
import WorkspaceDialog from './workspace-dialog';
import {navigationFor,startPage} from '../workspace-navigation.mjs';
import AdminMaster from './master-panel';
import AdminCRM from './admin-crm';
import WorkspaceSidebar,{DeviceNotice} from './workspace-sidebar';
import RoleSummary from './role-summary';
import {CustomerTypeBadge,CustomerTypeFilter} from './customer-type-controls';
import {customerType,filterCustomerType,UNRECORDED_TYPE} from '../customer-type.mjs';
import FieldLabel from './field-label';
import {recordActions} from '../record-actions.mjs';
import {useFluidFeedback} from './fluid-motion';
import {LayoutDashboard,LayoutGrid,Users,FileText,History,Settings,Plus,X,LockKeyhole,ShieldCheck,RotateCcw,Info,Check,Search,Phone,PackageCheck,Pencil,ArrowUpRight,Archive,UserRound,CalendarDays,BadgeCheck,CircleX} from 'lucide-react';
import {ROLES,STAGES,CAPS,seed,current,can,visible,missing,net,reason,apply,day,activityText,isBusinessActivity,migrateWorkspace,visibleEnquiry} from '../workspace-model.mjs';
const KEY='idpest-workspace-v1';
// Read the earlier storage key once so existing browser records are preserved.
const LEGACY_KEY='idpest-frontend-demo-v1';
const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
const stamp=s=>new Date(s).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const Badge=({text})=><span className={'badge '+text.toLowerCase().replaceAll(' ','-')}>{text}</span>;
const Panel=({title,subtitle,children,action})=><section className="panel"><div className="panelhead"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>{children}</section>;
const AccessContext=createContext(null);
function Action({cap,l,label,description,onClick,extra='',primary=false,action=''}){
 const {state,user,notify}=useContext(AccessContext),tipId=useId();
 const why=reason(state,user,cap,l,action)||extra;
 const Icon=action==='accept'?BadgeCheck:action==='visit'?CalendarDays:({intake:Plus,edit:Pencil,handoff:ArrowUpRight,quote:FileText,approve:ShieldCheck,assign:UserRound,reopen:RotateCcw,archive:Archive,lost:CircleX}[cap]||Check);
 const explain=()=>{if(why)notify(why)};
 return <span className="actionwrap" tabIndex={why?0:undefined} aria-label={why?`${label}: ${why}`:undefined} onClick={explain} onKeyDown={e=>{if(why&&['Enter',' '].includes(e.key)){e.preventDefault();explain()}}}><button type="button" disabled={!!why} aria-describedby={why?tipId:undefined} className={primary?'primary':''} onClick={onClick}><Icon size={18} aria-hidden="true"/>{description?<span><strong>{label}</strong><small>{description}</small></span>:label}</button>{why&&<span id={tipId} className="tip" role="tooltip">{why}</span>}</span>;
}
export default function Workspace(){
 useFluidFeedback();
 const [hydrated,setHydrated]=useState(false);
 const [masterVersion,setMasterVersion]=useState(0);
 const [sidebarExpanded,setSidebarExpanded]=useState(true);
 const [state,setState]=useState(seed),[page,setPage]=useState('Enquiries'),[modal,setModal]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[query,setQuery]=useState(''),[filter,setFilter]=useState('All'),[customerFilter,setCustomerFilter]=useState('All'),[showRules,setShowRules]=useState(false);
 const u=current(state),allLeads=state.leads.filter(l=>visible(state,u,l)),allEnquiries=state.enquiries.filter(e=>visibleEnquiry(state,u,e)),leads=allLeads,enquiries=allEnquiries,active=leads.filter(l=>!l.deleted),quotes=active.filter(l=>l.quote),overdue=active.filter(l=>['New','Contacted'].includes(l.stage)&&l.followUp<day()),due=active.filter(l=>['New','Contacted'].includes(l.stage)&&l.followUp===day()),pending=quotes.filter(l=>l.quote.status==='Pending approval');
 const names=id=>state.users.find(x=>x.id===id)?.name||'Unassigned';
 const icons={Overview:u.role==='Admin'?LayoutGrid:LayoutDashboard,CRM:LayoutDashboard,Enquiries:Phone,Leads:Users,Quotations:FileText,Approvals:ShieldCheck,Activity:History,'Team & access':Settings};
 const destinations=navigationFor(state,u);
 const nav=destinations.map(([name,label])=>[name,icons[name],label]);
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem(LEGACY_KEY));if(saved){const next=migrateWorkspace(saved);setState(next);setPage(startPage(next,current(next)))}}catch{}setHydrated(true)},[]);
 useEffect(()=>{if(!hydrated)return;try{localStorage.setItem(KEY,JSON.stringify(state))}catch{setNotice('Browser storage is unavailable. Changes will last until this tab is closed.')}},[state,hydrated]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),4000);return()=>clearTimeout(timer)},[notice]);
 useEffect(()=>{window.scrollTo({top:0,left:0,behavior:'instant'})},[page,state.active]);
 useEffect(()=>{if(!destinations.some(([n])=>n===page))setPage(startPage(state,u))},[state.active,state.permissions,page]);
 useEffect(()=>{
  setSidebarExpanded(window.matchMedia('(min-width:1101px)').matches);
  const keyboard=event=>{
   if(event.defaultPrevented||event.target.closest?.('input,textarea,select,[contenteditable="true"],[role="dialog"]'))return;
   if((event.ctrlKey||event.metaKey)&&!event.shiftKey&&!event.altKey&&event.key.toLowerCase()==='b'){
    event.preventDefault();if(!event.repeat)setSidebarExpanded(value=>!value);
   }else if(event.key==='Escape'&&window.matchMedia('(max-width:1100px)').matches)setSidebarExpanded(false);
  };
  window.addEventListener('keydown',keyboard);
  return()=>window.removeEventListener('keydown',keyboard);
 },[]);

 const open=(type,id)=>{setError('');setModal({type,id})};
 function run(action,p={}){
  const result=apply(state,action,p);setState(result.state);setError(result.error||'');
  if(!result.error){
   if(action!=='focus')setNotice(action==='switch'?`Viewing as ${current(result.state).name} / ${current(result.state).role}`:'Changes saved. Action recorded in the activity log.');
   if(action==='switch'){setCustomerFilter('All');setModal(null);setPage(startPage(result.state,current(result.state)));setFilter('All');setQuery('')}
   else if(action.startsWith('enquiry')){
    if(result.enquiryId){setPage('Leads');setFilter('All');setQuery('');setModal({type:'detail',id:result.id});setNotice(result.state.leads.find(l=>l.id===result.id)?.stage==='Handed off'?'Confirmed and sent directly to Sales.':'Lead created.')}
    else if(action==='enquiryEdit')setModal({type:'enquiryReview',id:result.id});
    else {setModal(null);if(action==='enquiryCreate')setPage('Enquiries')}
   }else if(['create','edit','handoff','quote','approve','reopen','assign','visit','send','accept','archive','lost','qualify'].includes(action))setModal(result.id?{type:'detail',id:result.id}:null);
  }
  return result;
 }

 function switchRole(role){const target=state.users.find(x=>x.role===role&&x.active);if(target)run('switch',{userId:target.id})}
 function openMaster(){setModal(null);setPage('Overview');setMasterVersion(value=>value+1)}
 function navigateFromMaster(target){setCustomerFilter('All');setPage(target);setFilter('All');setQuery('')}
 function navigate(name){setCustomerFilter('All');if(name==='Overview'&&u.role==='Admin')openMaster();else setPage(name);setFilter('All');setQuery('')}
 function findCustomer(){navigate('Leads');setTimeout(()=>document.querySelector('[aria-label="Search records"]')?.focus(),0)}

 function Table({rows,quotation=false}){return <WorkspaceRecordTable records={rows.map(record=>({...record,kind:'lead'}))} users={state.users} role={u.role} context={quotation?'quotations':'leads'} onOpen={(type,record)=>open(type,record.id)} label={quotation?'Quotations':'Leads'} empty="No records match this view."/>}

 const audit=state.audit.filter(a=>isBusinessActivity(a)&&(u.role==='Admin'||a.recordId&&(allLeads.some(l=>l.id===a.recordId)||allEnquiries.some(e=>e.id===a.recordId))||a.actor===u.name||u.role.endsWith('Manager')&&a.team===u.team));
 const Audit=({limit})=><div className="list audit">{audit.slice(0,limit||audit.length).map(a=><div key={a.id}><History size={18}/><strong>{activityText(a.action)}<small>{a.record} · {activityText(a.detail)}</small></strong><span>{a.actor}<small>{a.role} · {stamp(a.at)}</small></span></div>)}</div>;
 const pageLabel=destinations.find(([name])=>name===page)?.[1]||page;
 function ApprovalQueue(){return <WorkspaceRecordTable records={pending.map(record=>({...record,kind:'lead'}))} users={state.users} role={u.role} context="approvals" label="Discount approval queue" onOpen={(type,record)=>open(type,record.id)} empty="All visible discount requests have been reviewed." renderAction={record=><Action cap="approve" l={record} label="Approve discount" onClick={()=>run('approve',{id:record.id})}/>}/>}
 const matchingRows=(page==='Quotations'?quotes:leads).filter(l=>filter==='Archived'?l.deleted:!l.deleted).filter(l=>(filter==='All'||filter==='Archived'||filter==='Overdue'&&overdue.some(x=>x.id===l.id)||l.stage===filter||l.quote?.status===filter)&&`${l.customer} ${l.contact} ${l.phone}`.toLowerCase().includes(query.toLowerCase()));
 const scopedRows=filterCustomerType(matchingRows,customerFilter);

 const selected=state.leads.find(l=>l.id===modal?.id),selectedEnquiry=state.enquiries.find(e=>e.id===modal?.id);
 const selectedActions=recordActions(state,u,selected);
 if(!hydrated)return <><DeviceNotice/><main className="loading"><p className="eyebrow">ID PEST</p><h1>Opening your workspace...</h1></main></>;
 return <AccessContext.Provider value={{state,user:u,notify:setNotice}}><DeviceNotice/><div className={`app workspace-shell${sidebarExpanded ? " sidebar-expanded" : ""}`}><div className="corner-brand" aria-hidden="true"><img src="/leaf-mark.svg" alt="" width="280" height="280"/></div><WorkspaceSidebar items={nav} page={page} user={u} users={state.users} onSwitchRole={switchRole} onRules={()=>{setShowRules(value=>!value);window.scrollTo({top:0,behavior:'smooth'})}} onReset={()=>open('reset')} expanded={sidebarExpanded} onToggle={()=>setSidebarExpanded(value=>!value)} onNavigate={navigate} onSearch={findCustomer}/>{sidebarExpanded&&<button type="button" className="sidebar-backdrop" aria-label="Close navigation sidebar" onClick={()=>setSidebarExpanded(false)}/>}<main className="main"><div className="content" key={page+u.id}> {showRules&&<Panel title="Workflow rules"><div className="list"><div><strong>Discount approval threshold</strong><span>Above 10% requires Sales Manager approval.</span></div><div><strong>Before a lead</strong><span>Capture the person and optional company. Confirm and send directly to a Sales Executive, follow up, or close with a reason.</span></div><div><strong>Mandatory handoff fields</strong><span>Customer name, phone and source. Sales collects service and site requirements.</span></div><div><strong>Quotation ownership</strong><span>Assigned Sales Executive owns the quote; team manager can edit and approve.</span></div></div></Panel>}{u.role!=='Admin'&&['Enquiries','Leads','Quotations'].includes(page)&&<RoleSummary data={{user:u,users:state.users,leads,enquiries}} onOpen={(type,record)=>open(type,record.id)}/>}
 {!['Overview','CRM'].includes(page)&&<div className="heading compact-heading"><h1>{pageLabel}</h1>{['Enquiries','Leads'].includes(page)&&<Action cap="intake" label="New enquiry" primary onClick={()=>open('enquiryCreate')}/>}</div>}


 {page==='Enquiries'&&<Enquiries state={state} user={u} records={enquiries} onOpen={open}/>}

 {page==='Overview'&&u.role==='Admin'&&<AdminMaster key={masterVersion} onNavigate={navigateFromMaster}/>}
 {page==='CRM'&&u.role==='Admin'&&<AdminCRM state={state} onOpen={open} onCreate={can(state,u,'intake')?()=>open('enquiryCreate'):undefined}/>}
 {page==='Overview'&&u.role!=='Admin'&&<Dashboard data={{...state,user:u,leads,enquiries,discountLimit:10,audit}} onOpen={(type,record)=>open(type,record?.id)} onNavigate={(target,status='All')=>{setPage(target);setFilter(status);setQuery('')}}/>}
 {['Leads','Quotations'].includes(page)&&<Panel title={page==='Leads'?(u.role.startsWith('Sales')?'Ready for Sales':'Lead records'):'Quotations'} subtitle={`${u.role.endsWith('Executive')?'Own records':u.role==='Admin'?'All teams':'Your team'} · ${scopedRows.length} records`}><div className="toolbar"><div className="search"><Search size={18}/><input aria-label="Search records" placeholder="Search customer, contact or phone" value={query} onChange={e=>setQuery(e.target.value)}/></div><CustomerTypeFilter records={matchingRows} value={customerFilter} onChange={setCustomerFilter} label="Filter records by customer type" includeUnrecorded={customerFilter===UNRECORDED_TYPE||leads.some(record=>customerType(record)===UNRECORDED_TYPE)}/><select aria-label="Filter records" value={filter} onChange={e=>setFilter(e.target.value)}>{['All',...(page==='Quotations'?['Draft','Pending approval','Awaiting customer','Accepted']:STAGES),...(page==='Leads'?['Overdue','Archived']:[])].map(x=><option key={x}>{x}</option>)}</select></div>{page==='Quotations'&&<p className="rule">Assigned Sales owner controls the quotation. </p>}<Table rows={scopedRows} quotation={page==='Quotations'}/></Panel>}
 {page==='Approvals'&&<Panel title="Discount approval queue" subtitle="Discounts above 10% require approval" ><ApprovalQueue/></Panel>}
 {page==='Activity'&&<Panel title="Who did what, and when" subtitle="Customer updates, handoffs, quotations and approvals."><Audit/></Panel>}
 {page==='Team & access'&&<><Panel title="Editable permission matrix" subtitle="Checkboxes take effect immediately. Ownership, team scope and stage locks still apply."><div className="tablewrap"><table className="matrix"><thead><tr><th>Capability</th>{ROLES.map(r=><th key={r}>{r}</th>)}</tr></thead><tbody>{Object.entries(CAPS).map(([cap,label])=><tr key={cap}><td>{label}</td>{ROLES.map(role=><td key={role}><input type="checkbox" role="switch" aria-label={`${role}: ${label}`} checked={state.permissions[role][cap]} onChange={e=>run('permission',{role,cap,enabled:e.target.checked})}/></td>)}</tr>)}</tbody></table></div><p className="footnote">Permission changes apply immediately. Reset workspace restores the original records, roles and permissions.</p></Panel><Panel title="Team members" subtitle="Changing a user's role changes their next viewing session."><div className="list">{state.users.map(person=><div key={person.id}><strong>{person.name}<small>{person.team} team</small></strong><select aria-label={`${person.name} role`} value={person.role} onChange={e=>run('user',{userId:person.id,role:e.target.value})}>{ROLES.map(r=><option key={r}>{r}</option>)}</select></div>)}</div></Panel></>}
 {error&&!modal&&<div role="alert" className="error">{error}</div>}</div></main></div>
 {notice&&<div className="notice" role="status">{notice}<button aria-label="Dismiss notification" onClick={()=>setNotice('')}><X size={16}/></button></div>}
 {modal&&<WorkspaceDialog key={modal.type+modal.id} title={modal.type==='detail'?selected?.customer:modal.type.startsWith('enquiry')?(modal.type==='enquiryCreate'?'New enquiry':modal.type==='enquiryEdit'?'Edit contact details':'Review enquiry'):({create:'New lead',edit:'Edit contact details',handoff:'Confirm & send to Sales',quote:'Prepare quotation',reopen:'Reopen for CRM',assign:'Change owner',archive:'Archive / restore',visit:'Schedule site visit',lost:'Close lead as lost',reset:'Reset workspace'}[modal.type])} wide={['detail','enquiryReview'].includes(modal.type)} error={error} onClose={()=>setModal(null)}>{({onCancel,onLeave})=><>
 {modal.type.startsWith('enquiry')?<EnquiryDialog key={modal.type+modal.id} type={modal.type} enquiry={selectedEnquiry} state={state} user={u} onSave={run} onOpen={(type,id)=>onLeave(()=>open(type,id))} onCancel={onCancel}/>:modal.type==='detail'&&selected?<div className="detail">{selected.stage==='Handed off'&&<div className="lockbanner"><LockKeyhole size={20}/><div>Handed to Sales on {stamp(selected.handedAt)}. Ownership: {names(selected.salesOwner)}<small>CRM fields are read-only. Reopening requires an authorized manager and a written reason.</small></div></div>}<div className="detailstatus"><Badge text={selected.stage}/>{selected.deleted&&<Badge text="Archived"/>}<span>{selected.value?`${money(selected.value)} estimated`:'Awaiting quotation'}</span></div>{selectedActions.primary.length>0&&<div className="actions">{selectedActions.primary.map(item=><Action key={item.id} cap={item.cap} l={selected} label={item.label} primary={item.id!=='edit'} onClick={()=>open(item.id,selected.id)}/>)}</div>}<div className="detail-customer-type"><FieldLabel label="Customer type"/><CustomerTypeBadge record={selected}/></div><div className="detailsgrid">{[['Contact',selected.contact],['Phone',selected.phone],['Email',selected.email],['Address',selected.address]].map(([k,v])=><div key={k}><FieldLabel label={k}/><p>{v||'Not captured'}</p></div>)}</div><details className="record-options site-details"><summary>Site & ownership details</summary><div className="detailsgrid">{[['Source',selected.source],['CRM owner',names(selected.owner)],['Sales owner',names(selected.salesOwner)],['Requirement',selected.notes],['Service',selected.service],[selected.siteType==='Container'?'Containers':'Area (sq ft)',selected.siteType==='Container'?selected.quantity:selected.area],['Follow-up',selected.followUp]].map(([k,v])=><div key={k}><FieldLabel label={k}/><p>{v||'Not captured'}</p></div>)}</div></details>{selected.stage!=='Handed off'&&missing(selected).length>0&&<div className="rule">Before sending to Sales<p>Complete: {missing(selected).join(', ')}</p></div>}
 {selected.orderId&&<div className="linked-order"><PackageCheck size={21}/><div><strong>{state.orders.find(order=>order.id===selected.orderId)?.number} / Confirmed service order</strong><small>Transferred to Operations with the accepted quotation and site details.</small></div></div>}
 {selected.quote&&<div className="quoteview"><div><h3>Quotation</h3><Badge text={selected.quote.status}/></div><strong>{money(net(selected))}</strong><p>{selected.quote.scope}</p><small>{selected.quote.discount}% discount / valid until {selected.quote.expiry}</small>
 {selected.quote.status==='Pending approval'&&<p className="quote-next-step">Waiting for Sales Manager discount approval.</p>}
 {selected.quote.status==='Draft'&&can(state,u,'quote')&&<div className="quote-next-step"><p>Use after sharing the quotation with the customer.</p><Action cap="quote" l={selected} label="Mark quote as sent" primary onClick={()=>run('send',{id:selected.id})}/></div>}
 {selected.quote.status==='Pending approval'&&can(state,u,'approve')&&<div className="actions"><Action cap="approve" l={selected} label="Approve discount" primary onClick={()=>run('approve',{id:selected.id})}/></div>}
 {selected.quote.status==='Awaiting customer'&&can(state,u,'quote')&&<div className="quote-next-step"><p>Use after the customer accepts this quotation. A service order will be created for Operations.</p><Action cap="quote" action="accept" l={selected} label="Customer accepted quote" primary onClick={()=>run('accept',{id:selected.id})}/></div>}
 </div>}
 {selectedActions.secondary.length>0&&<details className="record-options"><summary>Other options</summary><div className="record-action-list">{selectedActions.secondary.map(item=><Action key={item.id} cap={item.cap} action={item.action} l={selected} label={item.label} description={item.description} onClick={()=>open(item.id,selected.id)}/>)}</div></details>}<details className="record-options"><summary>Record activity</summary><div className="list audit">{state.audit.filter(a=>a.recordId===selected.id).map(a=><div key={a.id}><strong>{activityText(a.action)}<small>{activityText(a.detail)}</small></strong><span>{a.actor}<small>{stamp(a.at)}</small></span></div>)}</div></details></div>:modal.type==='reset'?<div className="formbody"><p>Restore the original enquiries, leads, permissions, users, orders and workflow progress in this browser? Changes made since the last reset will be replaced.</p><div className="actions"><button onClick={onCancel}>Cancel</button><button className="primary" onClick={()=>{setState(seed());setPage(startPage(seed(),current(seed())));setModal(null);setError('');setNotice('Workspace reset. Original records and permissions restored.')}}>Reset workspace</button></div></div>:<form key={modal.type+modal.id} onSubmit={e=>{e.preventDefault();run(modal.type,{...Object.fromEntries(new FormData(e.currentTarget)),id:modal.id})}}><div className="formbody">
 {['create','edit'].includes(modal.type)&&<LeadFields key={modal.type+modal.id} lead={selected}/>}
 {modal.type==='handoff'&&<><p>Sales receives the lead immediately. CRM fields become read-only.</p><label><FieldLabel label="Assign Sales owner"/><select name="salesOwner" defaultValue={selected?.salesOwner||'se'}>{state.users.filter(x=>x.active&&x.role==='Sales Executive'&&x.team===selected.team).map(x=><option key={x.id} value={x.id}>{x.name} · {x.role}</option>)}</select></label></>}
 {modal.type==='quote'&&<QuotationFields lead={selected} owner={names(selected.salesOwner)}/>}
 {modal.type==='visit'&&<><label><FieldLabel label="Visit date and time"/><input name="visit" type="datetime-local" required defaultValue={selected.visit}/></label><label><FieldLabel label="Visit notes"/><textarea name="notes" defaultValue={selected.visitNotes}/></label></>}
 {modal.type==='assign'&&<label><FieldLabel label="New owner"/><select name="owner">{state.users.filter(x=>x.active&&x.team===selected.team&&(selected.stage==='Handed off'?x.role.startsWith('Sales'):x.role.startsWith('CRM'))).map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</select></label>}
 {['reopen','assign','archive','lost'].includes(modal.type)&&<><p>{modal.type==='reopen'?'This withdraws the Sales handoff and current quotation, restoring CRM editing. The reason remains in the audit trail.':'This action is saved to the visible audit log.'}</p><label><FieldLabel label="Written reason"/><textarea name="reason" required/></label></>}
 </div><div className="formfooter"><button type="button" onClick={onCancel}>Cancel</button><button type="submit" className="primary">{modal.type==='handoff'?'Confirm & send to Sales':'Save changes'}</button></div></form>}</>}</WorkspaceDialog>}
 </AccessContext.Provider>;
}

