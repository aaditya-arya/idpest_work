'use client';
import WorkspaceDate from './workspace-date';
import ValidatedForm from './validated-form';
import WorkspaceSelect from './workspace-select';
import React,{useState,useEffect,useContext,createContext,useId} from 'react';
import Dashboard from './dashboard';
import {Enquiries,EnquiryDialog,LeadFields,QuotationFields} from './enquiries';
import WorkspaceRecordTable from './workspace-record-table';
import TableFilters from './table-filters';
import WorkspaceDialog from './workspace-dialog';
import LeadDetails from './lead-details';
import EditableLeadDropdown from './editable-lead-dropdown';
import {LEAD_SOURCES} from '../lead-classification.mjs';
import {navigationFor,startPage} from '../workspace-navigation.mjs';
import AdminMaster from './master-panel';
import SalesWorkspace from './sales-workspace';
import CRMWorkspace from './crm-workspace';
import {createWorkspace,restoreWorkspace} from '../initial-workspace.mjs';
import AdminWorkspaceBrowser from './admin-workspace-browser';
import {exampleWrite} from '../workspace-examples.mjs';
import useWorkspaceTheme from './workspace-theme';
import WorkspaceSidebar,{DeviceNotice} from './workspace-sidebar';
import FieldLabel from './field-label';
import {transitionWorkspace} from '../workspace-motion.mjs';
import {recordActions} from '../record-actions.mjs';
import {useFluidFeedback} from './fluid-motion';
import {LayoutDashboard,LayoutGrid,Users,FileText,History,Settings,Plus,X,ShieldCheck,RotateCcw,Info,Check,Phone,PackageCheck,Pencil,ArrowUpRight,Archive,UserRound,CalendarDays,BadgeCheck,CircleX,TrendingUp,BookOpen,Handshake,ChartNoAxesCombined} from 'lucide-react';
import {ROLES,CAPS,current,can,visible,reason,apply,activityText,isBusinessActivity,visibleEnquiry} from '../workspace-model.mjs';
const KEY='idpest-workspace-v1';
// Retire the old temporary dataset once; keep all new-version browser work.
const LEGACY_KEY='idpest-frontend-demo-v1';
const stamp=s=>new Date(s).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const Panel=({title,subtitle,children,action})=><section className="panel"><div className="panelhead"><div><h2>{title}</h2>{subtitle&&<p>{subtitle}</p>}</div>{action}</div>{children}</section>;
const AccessContext=createContext(null);
function Action({cap,l,label,description,onClick,extra='',primary=false,action=''}){
 const {state,user,notify}=useContext(AccessContext),tipId=useId();
 const why=reason(state,user,cap,l,action)||extra;
 const Icon=action==='accept'?BadgeCheck:action==='visit'?CalendarDays:({intake:Plus,edit:Pencil,salesEdit:Pencil,handoff:ArrowUpRight,quote:FileText,approve:ShieldCheck,assign:UserRound,reopen:RotateCcw,archive:Archive,lost:CircleX}[cap]||Check);
 const explain=()=>{if(why)notify(why)};
 return <span className="actionwrap" tabIndex={why?0:undefined} aria-label={why?`${label}: ${why}`:undefined} onClick={explain} onKeyDown={e=>{if(why&&['Enter',' '].includes(e.key)){e.preventDefault();explain()}}}><button type="button" disabled={!!why} aria-describedby={why?tipId:undefined} className={primary?'primary':''} onClick={onClick}><Icon size={18} aria-hidden="true"/>{description?<span><strong>{label}</strong><small>{description}</small></span>:label}</button>{why&&<span id={tipId} className="tip" role="tooltip">{why}</span>}</span>;
}
const Audit=({audit,limit})=><div className="list audit">{audit.slice(0,limit||audit.length).map(a=><div key={a.id}><History size={18}/><strong>{activityText(a.action)}<small>{a.record} · {activityText(a.detail)}</small></strong><span>{a.actor}<small>{a.role} · {stamp(a.at)}</small></span></div>)}</div>;
 function ApprovalQueue({pending,state,u,open,run}){return <WorkspaceRecordTable records={pending.map(record=>({...record,kind:'lead'}))} users={state.users} role={u.role} context="approvals" label="Discount approval queue" onOpen={(type,record)=>open(type,record.id)} empty="All visible discount requests have been reviewed." renderAction={record=><Action cap="approve" l={record} label="Approve discount" onClick={()=>run('approve',{id:record.id})}/>}/>}
export default function Workspace(){
 useFluidFeedback();
 const {theme,toggleTheme}=useWorkspaceTheme();
 const [hydrated,setHydrated]=useState(false);

 const [accessQuery,setAccessQuery]=useState('');
 const [listVersion,setListVersion]=useState(0);
 const [masterVersion,setMasterVersion]=useState(0);
 const [sidebarExpanded,setSidebarExpanded]=useState(()=>typeof window==='undefined'||window.matchMedia('(min-width:1101px)').matches);
 const [state,setState]=useState(createWorkspace),[requestedPage,setPage]=useState('Leads'),[modal,setModal]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState(''),[filter,setFilter]=useState('All');
 const viewState=state;
 const page=navigationFor(state,current(state)).some(([name])=>name===requestedPage)?requestedPage:startPage(state,current(state));
 const u=current(state),allLeads=viewState.leads.filter(l=>visible(viewState,u,l)),allEnquiries=viewState.enquiries.filter(e=>visibleEnquiry(viewState,u,e)),leads=allLeads,enquiries=allEnquiries,active=leads.filter(l=>!l.deleted),quotes=active.filter(l=>l.quote),pending=quotes.filter(l=>l.quote.status==='Pending approval');
 const names=id=>state.users.find(x=>x.id===id)?.name||'Unassigned';
 const sales=u.role.startsWith('Sales'),crm=u.role.startsWith('CRM');
 const icons={Overview:u.role==='Admin'?LayoutGrid:LayoutDashboard,CRM:LayoutDashboard,Enquiries:Phone,Leads:sales?TrendingUp:Users,Quotations:FileText,Approvals:ShieldCheck,Activity:History,'Team & access':Settings,'Sales Activities':CalendarDays,'Sales Customers':Users,'Sales Rates':BookOpen,'Sales Orders':PackageCheck,'Sales Contracts':Handshake,'Sales Reports':ChartNoAxesCombined,'CRM Accounts':Users,'CRM Contacts':UserRound,'CRM Activities':CalendarDays,'CRM Visits':CalendarDays,'CRM History':History,'CRM Segments':LayoutGrid,'CRM Feedback':Info,'CRM Reports':ChartNoAxesCombined,'CRM Transfer':FileText,'Admin CRM workspace':LayoutDashboard,'Admin Sales workspace':TrendingUp};
 const destinations=navigationFor(state,u);
 const nav=destinations.map(([name,label])=>[name,icons[name],label]);
 // eslint-disable-next-line react-hooks/set-state-in-effect -- Restore browser-only data after server hydration.
 useEffect(()=>{try{const saved=JSON.parse(localStorage.getItem(KEY)||localStorage.getItem(LEGACY_KEY));if(saved){const next=restoreWorkspace(saved);setState(next);setPage(startPage(next,current(next)))}}catch{}setHydrated(true)},[]);
 // eslint-disable-next-line react-hooks/set-state-in-effect -- Report an external storage failure to the user.
 useEffect(()=>{if(!hydrated)return;try{localStorage.setItem(KEY,JSON.stringify(state))}catch{setNotice('Browser storage is unavailable. Changes will last until this tab is closed.')}},[state,hydrated]);
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(''),4000);return()=>clearTimeout(timer)},[notice]);
 useEffect(()=>{window.scrollTo({top:0,left:0,behavior:'instant'})},[page,state.active]);
 useEffect(()=>{
  const keyboard=event=>{
   if(event.defaultPrevented||event.target.closest?.('input,textarea,select,[role="combobox"],[contenteditable="true"],[role="dialog"]'))return;
   if((event.ctrlKey||event.metaKey)&&!event.shiftKey&&!event.altKey&&event.key.toLowerCase()==='b'){
    event.preventDefault();if(!event.repeat)setSidebarExpanded(value=>!value);
   }else if(event.key==='Escape'&&window.matchMedia('(max-width:1100px)').matches)setSidebarExpanded(false);
  };
  window.addEventListener('keydown',keyboard);
  return()=>window.removeEventListener('keydown',keyboard);
 },[]);

 const open=(type,id,tab)=>{
  if(id){
   const lead=viewState.leads.find(record=>record.id===id),enquiry=viewState.enquiries.find(record=>record.id===id);
   if(!lead&&!enquiry||lead&&!visible(viewState,u,lead)||enquiry&&!visibleEnquiry(viewState,u,enquiry)){
    setNotice('This record is outside your assigned records or is no longer available.');return;
   }
  }
  return transitionWorkspace(()=>{setError('');setModal({type,id,tab:typeof tab==='string'?tab:(['Quotations','Approvals'].includes(page)?'quotation':'details'),prefill:type==='create'&&typeof tab==='object'?tab:undefined})},{kind:'drawer'});
 };
 function run(action,p={}){
  if(exampleWrite(p)){const message='Demo records are read-only. Create a new record to test saving your own data.';setNotice(message);return {state,error:message};}
  const result=apply(state,action,p);
  const commitResult=()=>{setState(result.state);setError(result.error||'');
  if(!result.error){
   if(action==='switch')setNotice('');else if(action!=='focus')setNotice('Changes saved. Action recorded in the activity log.');
   if(action==='switch'){setModal(null);setPage(startPage(result.state,current(result.state)));setFilter('All');}
   else if(action==='salesRevise')setModal({type:'quote',id:result.id});
   else if(action.startsWith('enquiry')){
    if(result.enquiryId){setPage('Leads');setFilter('All');;setModal({type:'detail',id:result.id});setNotice(result.state.leads.find(l=>l.id===result.id)?.stage==='Handed off'?'Confirmed and sent directly to Sales.':'Lead created.')}
    else if(action==='enquiryEdit')setModal(null);
    else {setModal(null);if(action==='enquiryCreate'){setPage('Enquiries');setFilter('All');setListVersion(value=>value+1);}}
   }else if(action==='archive')setModal(null);
   else if(['create','edit','salesEdit','source','handoff','quote','approve','reopen','assign','visit','send','accept','archive','lost','qualify'].includes(action))setModal(result.id?{type:'detail',id:result.id,tab:['quote','approve','send','accept'].includes(action)?'quotation':'details'}:null);
  }
  };
  if(!result.error&&!['switch','focus','permission','user'].includes(action))transitionWorkspace(commitResult,{kind:'records',recordIds:[p.id,result.id,result.enquiryId]});else commitResult();
  return result;
 }

 function switchRole(role){const target=state.users.find(x=>x.role===role&&x.active);if(target&&target.id!==u.id)transitionWorkspace(()=>run('switch',{userId:target.id}),{kind:'role'})}
 function openMaster(){setModal(null);setPage('Overview');setMasterVersion(value=>value+1)}
 function navigateFromMaster(target,status='All'){if(target==='Quotations')navigate('Admin Sales workspace','Quotations:'+status);else navigate(target,status);}
 function navigate(name,status='All'){if(name==='Admin CRM workspace')name='CRM';if(name===page&&name!=='Overview'){setFilter(status);return;}const direction=destinations.findIndex(([key])=>key===name)<destinations.findIndex(([key])=>key===page)?'back':'forward';transitionWorkspace(()=>{if(name==='Overview'&&u.role==='Admin')openMaster();else setPage(name);setFilter(status);},{direction});}
 function findCustomer(){navigate(sales?'Sales Customers':u.role.startsWith('CRM')?'CRM Accounts':'Leads');setTimeout(()=>document.querySelector('[aria-label="Search records"]')?.focus(),0)}

 const audit=state.audit.filter(a=>isBusinessActivity(a)&&(u.role==='Admin'||a.recordId&&(allLeads.some(l=>l.id===a.recordId)||allEnquiries.some(e=>e.id===a.recordId))||a.actor===u.name||u.role.endsWith('Manager')&&a.team===u.team));

 const pageLabel=destinations.find(([name])=>name===page)?.[1]||page;

 const selected=viewState.leads.find(l=>l.id===modal?.id),selectedEnquiry=viewState.enquiries.find(e=>e.id===modal?.id);
 const selectedActions=recordActions(state,u,selected);
 if(!hydrated)return <><DeviceNotice/><main className="loading"><p className="eyebrow">ID PEST</p><h1>Opening your workspace...</h1></main></>;
 return <AccessContext.Provider value={{state:viewState,user:u,notify:setNotice}}><DeviceNotice/><div className={`app ${u.role==='Admin'||sales?'labels-inline ':''}workspace-shell${sales||page==='Admin Sales workspace'?' sales-reference-shell':''}${sidebarExpanded ? " sidebar-expanded" : ""}`}><div className="corner-brand" aria-hidden="true"><img src="/leaf-mark.svg" alt="" width="280" height="280"/></div><WorkspaceSidebar theme={theme} onToggleTheme={toggleTheme} items={nav} page={page} user={u} users={state.users} onSwitchRole={switchRole} onReset={()=>open('reset')} expanded={sidebarExpanded} onToggle={()=>setSidebarExpanded(value=>!value)} onNavigate={navigate} onSearch={findCustomer}/>{sidebarExpanded&&<button type="button" className="sidebar-backdrop" aria-label="Close navigation sidebar" onClick={()=>setSidebarExpanded(false)}/>}<main className="main"><div className="content" key={page+u.id}>


 {!sales&&!crm&&!['Overview','CRM','CRM Reports','Admin CRM workspace','Admin Sales workspace'].includes(page)&&<div className="heading compact-heading"><h1>{pageLabel}</h1><div className="actions">{page==='Leads'&&!sales&&can(state,u,'create')&&<Action cap="create" label="New lead" primary onClick={()=>open('create')}/>} {page==='Enquiries'&&can(state,u,'intake')&&<Action cap="intake" label="New enquiry" primary onClick={()=>open('enquiryCreate')}/>}</div></div>}


 {page==='Enquiries'&&<Enquiries key={listVersion} state={viewState} user={u} records={enquiries} selectedId={modal?.id} onOpen={open}/>}

 {page==='Overview'&&u.role==='Admin'&&<AdminMaster key={masterVersion} state={viewState} onNavigate={navigateFromMaster}/>}
 {u.role==='Admin'&&['Admin CRM workspace','Admin Sales workspace'].includes(page)&&<AdminWorkspaceBrowser key={page+filter} department={page==='Admin CRM workspace'?'CRM':'Sales'} initialPage={page==='Admin Sales workspace'&&filter.startsWith('Quotations:')?'Quotations':'Overview'} initialQueue={page==='Admin Sales workspace'&&filter.startsWith('Quotations:')?filter.slice(11):'All'} state={viewState} user={u} onRun={run} onOpen={open}/>}
 {page==='CRM'&&u.role==='Admin'&&<AdminWorkspaceBrowser department="CRM" state={viewState} user={u} onRun={run} onOpen={open}/>}

 {page==='Overview'&&u.role!=='Admin'&&!sales&&!crm&&<Dashboard data={{...viewState,user:u,leads,enquiries,discountLimit:10,audit}} onOpen={(type,record)=>open(type,record?.id)} onNavigate={(target,status='All')=>transitionWorkspace(()=>{setPage(target);setFilter(status);})}/>}
 {(!sales&&!crm&&(page==='Leads'||page==='Quotations'))&&<Panel title={page==='Leads'?'Lead records':'Quotations'} subtitle={`${u.role.endsWith('Executive')?'Own records':u.role==='Admin'?'All teams':'Your team'} · ${(page==='Quotations'?quotes:leads.filter(lead=>!lead.deleted)).length} records`}>{page==='Quotations'&&<p className="rule">Sales manages quotations for its team. </p>}<WorkspaceRecordTable records={(page==='Quotations'?quotes:leads).map(record=>({...record,kind:'lead'}))} users={state.users} role={u.role} selectedId={modal?.id} context={page==='Quotations'?'quotations':'leads'} status={filter} onStatusChange={setFilter} onOpen={(type,record)=>open(type,record.id)} label={page==='Quotations'?'Quotations':'Leads'} empty="No records match this view." renderAction={u.role.startsWith('Sales')&&page==='Leads'?record=><Action cap="salesEdit" l={record} label="Edit details" onClick={()=>open('salesEdit',record.id)}/>:undefined}/></Panel>}
 {crm&&['Overview','Leads','CRM Accounts','CRM Activities','CRM Reports'].includes(page)&&<CRMWorkspace initialQueue={filter} key={page+u.id+filter} page={page} state={viewState} user={u} onRun={run} onOpenLead={open} onNavigate={navigate}/>}
 {sales&&<SalesWorkspace key={page+u.id+filter} initialQueue={filter} page={page} state={viewState} user={u} onRun={run} onOpenLead={open} onNavigate={navigate}/> }
 {page==='Approvals'&&<Panel title="Discount approval queue" subtitle="Discounts above 10% require approval" ><ApprovalQueue pending={pending} state={viewState} u={u} open={open} run={run}/></Panel>}
 {page==='Activity'&&<Panel title="Who did what, and when" subtitle="Customer updates, handoffs, quotations and approvals."><Audit audit={audit}/></Panel>}
 {page==='Team & access'&&<><Panel title="Editable permission matrix" subtitle="Checkboxes take effect immediately. Ownership, team scope and stage locks still apply."><TableFilters query={accessQuery} onQuery={setAccessQuery} searchLabel="Search capabilities" placeholder="Find a capability" count={Object.values(CAPS).filter(label=>label.toLowerCase().includes(accessQuery.toLowerCase())).length} total={Object.keys(CAPS).length} active={!!accessQuery} onReset={()=>setAccessQuery('')}/><div className="tablewrap"><table className="matrix"><thead><tr><th>Capability</th>{ROLES.map(r=><th key={r}>{r}</th>)}</tr></thead><tbody>{Object.entries(CAPS).filter(([,label])=>label.toLowerCase().includes(accessQuery.toLowerCase())).map(([cap,label])=><tr key={cap}><td>{label}</td>{ROLES.map(role=><td key={role}><input type="checkbox" role="switch" aria-label={`${role}: ${label}`} checked={state.permissions[role][cap]} onChange={e=>run('permission',{role,cap,enabled:e.target.checked})}/></td>)}</tr>)}</tbody></table></div><p className="footnote">Permission changes apply immediately. Reset workspace restores the original records, roles and permissions.</p></Panel><Panel title="Team members" subtitle="Changing a user's role changes their next viewing session."><div className="list">{state.users.map(person=><div key={person.id}><strong>{person.name}<small>{person.team} team</small></strong><WorkspaceSelect aria-label={`${person.name} role`} value={person.role} onChange={e=>run('user',{userId:person.id,role:e.target.value})}>{ROLES.map(r=><option key={r}>{r}</option>)}</WorkspaceSelect></div>)}</div></Panel></>}
 {error&&!modal&&<div role="alert" className="error">{error}</div>}</div></main></div>
 {notice&&<div className="notice" role="status">{notice}<button aria-label="Dismiss notification" onClick={()=>setNotice('')}><X size={16}/></button></div>}
 {modal&&<WorkspaceDialog editor={modal.type==='quote'?'quotation':undefined} initialMaximized={modal.type==='quote'} formLayout={u.role==='Admin'?'inline':'stacked'} recordName={selected?.customer||selectedEnquiry?.company||selectedEnquiry?.person} presentation={modal.type==='quote'||sales||page==='Admin Sales workspace'?'sales':modal.type==='detail'?'crm':'default'} preview={modal.type==='detail'} variant={modal.type==='reset'?'confirmation':'drawer'} subtitle={modal.type==='detail'?'Lead record':modal.type==='enquiryReview'?'Enquiry record':modal.type.startsWith('enquiry')?selectedEnquiry?.company||selectedEnquiry?.person||'New enquiry':modal.type==='reset'?'Workspace settings':selected?.customer||'New lead'} key={modal.type+modal.id} title={modal.type==='detail'?selected?.customer:modal.type.startsWith('enquiry')?(modal.type==='enquiryCreate'?'New enquiry':modal.type==='enquiryEdit'?'Edit contact details':selectedEnquiry?.company||selectedEnquiry?.person||'Review enquiry'):({create:'New lead',edit:'Edit contact details',source:'Edit lead source',salesEdit:'Edit lead details',handoff:'Confirm & send to Sales',quote:'Prepare quotation',reopen:'Reopen for CRM',assign:'Change owner',archive:'Archive / restore',visit:'Schedule site visit',lost:'Close lead as lost',reset:'Reset workspace'}[modal.type])} example={!!(selected?.example||selectedEnquiry?.example)} wide={['detail','enquiryReview','salesEdit','quote'].includes(modal.type)} error={error} onClose={()=>setModal(null)}>{({onCancel,onLeave})=><>
 {modal.type.startsWith('enquiry')?<EnquiryDialog key={modal.type+modal.id} type={modal.type} enquiry={selectedEnquiry} state={viewState} user={u} onSave={run} onOpen={(type,id)=>onLeave(()=>open(type,id))} onCancel={onCancel}/>:modal.type==='detail'&&selected?<LeadDetails presentation={sales||page==='Admin Sales workspace'?'sales':'crm'} onLeave={onLeave} initialTab={modal.tab||'details'} lead={selected} state={viewState} user={u} actions={selectedActions} Action={Action} onOpen={open} onRun={run} onClose={onCancel}/>:modal.type==='reset'?<div className="formbody"><p>Restore the original enquiries, leads, permissions, users, orders and workflow progress in this browser? Changes made since the last reset will be replaced.</p><div className="actions"><button onClick={onCancel}>Cancel</button><button className="primary" onClick={()=>{setState(createWorkspace());setPage(startPage(createWorkspace(),current(createWorkspace())));setModal(null);setError('');setNotice('Workspace reset. Original records and permissions restored.')}}>Reset workspace</button></div></div>:modal.type==='quote'?<QuotationFields lead={selected} owner={names(selected.salesOwner)} state={viewState} onCancel={onCancel} onSave={values=>run('quote',{...values,id:modal.id})}/>:<ValidatedForm key={modal.type+modal.id} onSubmit={e=>{e.preventDefault();run(modal.type,{...Object.fromEntries(new FormData(e.currentTarget)),id:modal.id})}}><div className="formbody">
 {['create','edit','salesEdit'].includes(modal.type)&&<LeadFields showSalutation={u.role==='CRM Executive'} key={modal.type+modal.id} lead={selected||modal.prefill} sales={modal.type==='salesEdit'}/>}
 {modal.type==='source'&&<><p>Choose where this lead came from, or add another source.</p><EditableLeadDropdown label="Lead source" name="source" options={LEAD_SOURCES} value={selected?.source||''} required/></>}
 {modal.type==='handoff'&&<><p>Sales receives the lead immediately. CRM fields become read-only.</p><label><FieldLabel label="Assign Sales owner"/><WorkspaceSelect name="salesOwner" defaultValue={selected?.salesOwner||'se'}>{state.users.filter(x=>x.active&&x.role==='Sales'&&x.team===selected.team).map(x=><option key={x.id} value={x.id}>{x.name} · {x.role}</option>)}</WorkspaceSelect></label></>}
 {modal.type==='visit'&&<><label><FieldLabel label="Visit date and time"/><WorkspaceDate name="visit" type="datetime-local" required defaultValue={selected.visit}/></label><label><FieldLabel label="Visit notes"/><textarea name="notes" defaultValue={selected.visitNotes}/></label></>}
 {modal.type==='assign'&&<label><FieldLabel label="New owner"/><WorkspaceSelect name="owner" defaultValue="" required><option value="" disabled>Select new owner</option>{state.users.filter(x=>x.active&&x.id!==(selected.stage==='Handed off'?selected.salesOwner:selected.owner)&&x.team===selected.team&&(selected.stage==='Handed off'?x.role.startsWith('Sales'):x.role.startsWith('CRM'))).map(x=><option value={x.id} key={x.id}>{x.name}</option>)}</WorkspaceSelect></label>}
 {['reopen','assign','archive','lost'].includes(modal.type)&&<><p>{modal.type==='reopen'?'This withdraws the Sales handoff and current quotation, restoring CRM editing. The reason remains in the audit trail.':'This action is saved to the visible audit log.'}</p><label><FieldLabel label="Written reason"/><textarea name="reason" required/></label></>}
 </div><div className="formfooter"><button type="button" onClick={onCancel}>Cancel</button><button type="submit" className="primary">{modal.type==='handoff'?'Confirm & send to Sales':({create:'Create lead',edit:'Save contact details',source:'Save source',salesEdit:'Save lead details',quote:'Save quotation',visit:'Save visit',assign:'Reassign owner',reopen:'Reopen lead',lost:'Close as lost',archive:selected?.deleted?'Restore lead':'Archive lead'}[modal.type]||'Save changes')}</button></div></ValidatedForm>}</>}</WorkspaceDialog>}
 </AccessContext.Provider>;
}

