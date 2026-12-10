import {crmData,crmPending} from './crm-domain.mjs';
export const CRM_REPORTS=[['employees','Employee performance'],['calling','Daily calling report'],['pending','Pending follow-ups'],['services','Service-wise leads'],['handover','Sales handover'],['lost','Lost leads']];
const validDate=value=>!value||/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const date=record=>(record.createdAt||record.receivedAt||'').slice(0,10);
const active=lead=>['New','Contacted','Qualified'].includes(lead.stage);
const unique=values=>[...new Set(values)].filter(Boolean).sort();
export function crmReport(state,user,{type='employees',from='',to='',owner='All',team='All',service='All',status='All',includeExamples=true,today}={}){
 const data=crmData(state,user),name=id=>state.users.find(p=>p.id===id)?.name||'Unassigned';
 const datesValid=validDate(from)&&validDate(to)&&(!from||!to||from<=to),period=value=>datesValid&&(!from||value&&value>=from)&&(!to||value&&value<=to);
 const visible=r=>(includeExamples||!r.example)&&(owner==='All'||(r.crmOwner||r.owner)===owner)&&(team==='All'||r.team===team);
 const scoped=data.leads.filter(r=>visible(r)&&(service==='All'||r.service===service)&&(status==='All'||r.stage===status||r.crmStatus===status)),leads=scoped.filter(r=>period(date(r))),ids=new Set(scoped.flatMap(l=>[l.id,l.customerId,l.enquiryId].filter(Boolean)));
 const workData={...data,leads:scoped,activities:data.activities.filter(r=>visible(r)&&(service==='All'&&status==='All'||ids.has(r.recordId)))};
 const work=crmPending(workData,today).filter(a=>period(a.due)),overdue=work.filter(a=>a.due<today),handover=scoped.filter(l=>l.stage==='Handed off'&&period(l.handedAt?.slice(0,10))),lost=scoped.filter(l=>l.stage==='Lost'&&period((l.lostAt||state.audit.find(e=>e.recordId===l.id&&e.action==='Lead marked lost')?.at||l.createdAt||'').slice(0,10)));
 const calls=workData.activities.filter(a=>a.type==='Call'&&a.status==='Done'&&period((a.completedAt||a.due).slice(0,10))&&((from||to)||(a.completedAt||a.due).slice(0,10)===today));
 const ownerIds=new Set([...data.leads,...data.activities].map(r=>r.crmOwner||r.owner));
 const staff=state.users.filter(p=>p.active&&(p.role.startsWith('CRM')||ownerIds.has(p.id))&&(user.role==='Admin'||p.team===user.team)&&(user.role!=='CRM Executive'||p.id===user.id)&&(owner==='All'||p.id===owner)&&(team==='All'||p.team===team));
 let headers=[],rows=[],description='',columnTypes=[];
 const row=(record,values)=>({id:record.id,recordId:record.id,kind:'detail',values,example:record.example});
 if(type==='employees'||type==='owners'){
  headers=['Employee','New leads','Calls completed','Handed to Sales','Potential value (INR)','Pending follow-ups','Overdue'];columnTypes=['text','number','number','number','money','number','number'];description='Lead generation by creation date; completed calls and Sales handovers by their actual dates. Pending work uses due dates.';
  rows=staff.map(p=>{const handed=handover.filter(l=>l.owner===p.id),tasks=work.filter(a=>a.owner===p.id);return {id:p.id,values:[p.name,leads.filter(l=>l.owner===p.id).length,workData.activities.filter(a=>a.owner===p.id&&a.type==='Call'&&a.status==='Done'&&period((a.completedAt||a.due).slice(0,10))).length,handed.length,handed.reduce((n,l)=>n+(Number(l.value)||0),0),tasks.length,tasks.filter(a=>a.due<today).length]};});
 }else if(type==='calling'){
  headers=['Customer','CRM employee','Call date','Activity','Outcome / notes','Next follow-up'];columnTypes=['text','text','date','text','text','date'];description=from||to?'Completed calls in the selected period, using completion dates.':'Calls completed today. Choose dates to review another day or period.';
  rows=calls.map(a=>({id:a.id,recordId:data.leads.find(l=>l.id===a.recordId)?.id,kind:'detail',values:[a.customer,name(a.owner),(a.completedAt||a.due).slice(0,10),a.title,a.notes||'No outcome recorded',data.leads.find(l=>l.id===a.recordId)?.followUp||''],example:a.example}));
 }else if(type==='pending'||type==='activities'){
  headers=['Customer','Activity','CRM owner','Type','Follow-up date','Status','Notes'];columnTypes=['text','text','text','text','date','text','text'];description='Open follow-ups, meetings and visits ordered by due date. A scheduled activity replaces the same-day lead reminder.';
  rows=work.map(a=>({id:a.id,recordId:data.leads.find(l=>l.id===a.recordId)?.id,kind:'detail',values:[a.customer,a.title,name(a.owner),a.type,a.due,a.filterStatus,a.notes||''],example:a.example}));
 }else if(type==='services'||type==='sources'){
  headers=['Service','Leads','Open CRM leads','Handed to Sales','Lost leads','Potential value (INR)'];columnTypes=['text','number','number','number','number','money'];description='Service demand for leads created in the selected period. Estimated value is potential business, not collected revenue.';
  rows=unique(leads.map(l=>l.service||'To confirm')).map(service=>{const items=leads.filter(l=>(l.service||'To confirm')===service);return {id:service,values:[service,items.length,items.filter(active).length,items.filter(l=>l.stage==='Handed off').length,items.filter(l=>l.stage==='Lost').length,items.reduce((sum,l)=>sum+(Number(l.value)||0),0)]};});
 }else if(type==='handover'){
  headers=['Customer','CRM owner','Salesperson','Service','Handover date','Potential value (INR)','Quotation status'];columnTypes=['text','text','text','text','date','money','text'];description='Confirmed CRM requirements transferred to Sales during the selected period, including the responsible salesperson.';
  rows=handover.map(l=>row(l,[l.customer,name(l.owner),name(l.salesOwner),l.service,l.handedAt?.slice(0,10)||'',Number(l.value)||0,l.quote?.status||'Needs quotation']));
 }else if(type==='lost'){
  headers=['Customer','CRM owner','Service','Source','Lost date','Lost reason','Potential value (INR)'];columnTypes=['text','text','text','text','date','text','money'];description='Closed leads and the recorded reason for losing the opportunity. Dates use the recorded loss event.';
  rows=lost.map(l=>row(l,[l.customer,name(l.owner),l.service,l.source,(l.lostAt||state.audit.find(e=>e.recordId===l.id&&e.action==='Lead marked lost')?.at||l.createdAt||'').slice(0,10),l.lostReason||'Reason not recorded',Number(l.value)||0]));
 }else{
  headers=['Customer','CRM owner','Stage','Source','Follow-up','Service'];columnTypes=['text','text','text','text','date','text'];description='Leads created during the selected period.';rows=leads.map(l=>row(l,[l.customer,name(l.owner),l.stage,l.source,l.followUp,l.service]));
 }
 const breakdown=unique(leads.map(l=>l.stage)).map(label=>({label,count:leads.filter(l=>l.stage===label).length})),reasons=lost.reduce((items,l)=>{const label=l.lostReason||'Reason not recorded',existing=items.find(r=>r.label===label);if(existing)existing.count++;else items.push({label,count:1});return items;},[]);
 return {title:CRM_REPORTS.find(([id])=>id===type)?.[1]||'Lead register',headers,rows:datesValid?rows:[],description,columnTypes,metrics:[['Active CRM leads',leads.filter(active).length],['Calls completed today',calls.filter(a=>(a.completedAt||a.due).slice(0,10)===today).length],['Handed to Sales',handover.length],['Overdue follow-ups',overdue.length]],breakdown,reasons,leadCount:leads.length,conversion:leads.length?Math.round(leads.filter(l=>l.stage==='Handed off').length/leads.length*100)+'%':'0%',pending:work.length,overdue:overdue.length,undated:scoped.filter(l=>!date(l)).length,owners:state.users.filter(p=>p.active&&(p.role.startsWith('CRM')||ownerIds.has(p.id))&&(user.role==='Admin'||p.team===user.team)&&(user.role!=='CRM Executive'||p.id===user.id)).map(p=>({id:p.id,name:p.name})),teams:unique(data.leads.map(l=>l.team)),services:unique(data.leads.map(l=>l.service)),error:datesValid?'':'Choose a valid date range; the start date must be on or before the end date.'};
}
