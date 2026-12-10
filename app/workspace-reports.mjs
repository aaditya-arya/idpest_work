import {crmReport,CRM_REPORTS} from './crm-reports.mjs';
import {salesData,opportunityStage,salesProgressStage} from './sales-domain.mjs';
import {crmData} from './crm-domain.mjs';
import {salesQueue,salesValue} from './sales-insights.mjs';
import {day,net} from './workspace-model.mjs';

export const REPORT_TYPES={Sales:[['pipeline','Pipeline & conversion'],['quotations','Quotation register'],['orders','Confirmed orders'],['owners','Salesperson performance'],['activities','Activities & follow-ups']],CRM:CRM_REPORTS};
const openCRM=record=>['New','Contacted','Qualified'].includes(record.stage);
const openEnquiry=record=>['New','Follow-up'].includes(record.status);
const created=record=>(record.createdAt||record.receivedAt||record.handedAt||record.quote?.createdAt||'').slice(0,10);
const name=(state,id)=>state.users.find(user=>user.id===id)?.name||'Unassigned';
const ratio=(part,total)=>total?Math.round(part/total*100)+'%':'0%';
const money=value=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(value||0);
const names=values=>[...new Set(values)].sort();
const validDate=value=>!value||/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;

export function workspaceReport(state,user,department,{type=REPORT_TYPES[department][0][0],from='',to='',owner='All',team='All',service='All',status='All',includeExamples=true,today=day()}={}){
 if(department==='CRM')return crmReport(state,user,{type,from,to,owner,team,service,status,includeExamples,today});
 const sales=department==='Sales',all=sales?salesData(state,user):crmData(state,user),ownerOf=record=>(sales?record.salesOwner:(record.crmOwner||record.owner))||'unassigned';
 if(!sales)all.leads=all.leads.filter(record=>record.originDepartment!=='Sales');
 const datesValid=validDate(from)&&validDate(to)&&(!from||!to||from<=to);
 const visible=record=>(includeExamples||!record.example)&&(team==='All'||record.team===team)&&(owner==='All'||ownerOf(record)===owner);
 const inPeriod=(record,activity=false)=>{const date=activity?(record.due||'').slice(0,10):created(record);return datesValid&&(!from||date&&date>=from)&&(!to||date&&date<=to);};
 const scope=Object.fromEntries(Object.entries(all).filter(([,rows])=>Array.isArray(rows)).map(([key,rows])=>[key,rows.filter(record=>record&&typeof record==='object'&&visible(record))]));
 const leads=(scope.leads||[]).filter(record=>inPeriod(record)),enquiries=(scope.enquiries||[]).filter(record=>inPeriod(record)),activities=(scope.activities||[]).filter(record=>inPeriod(record,true)),orders=(scope.orders||[]).filter(record=>record.status!=='Withdrawn'&&inPeriod(record));
 const dateStatus=record=>record.status==='Done'?'Done':record.due<today?'Overdue':record.due===today?'Due today':'Upcoming';
 const reminderLeads=type==='activities'?scope.leads||[]:leads,reminderEnquiries=type==='activities'?scope.enquiries||[]:enquiries;
 const followups=[...reminderLeads.filter(record=>record.followUp&&(sales?!['Won','Lost'].includes(opportunityStage(record)):openCRM(record))).map(record=>({...record,recordId:record.id,id:'followup:'+record.id,title:'Lead follow-up',type:'Reminder',due:record.followUp,status:'Pending',kind:'detail'})),...(!sales?reminderEnquiries.filter(record=>openEnquiry(record)&&record.followUp).map(record=>({...record,recordId:record.id,id:'followup:'+record.id,title:'Enquiry follow-up',customer:record.company||record.person,type:'Reminder',due:record.followUp,status:'Pending',kind:'enquiryReview'})):[])].filter(record=>inPeriod(record,true));
 const work=[...activities,...followups].map(record=>({...record,reportStatus:dateStatus(record)}));
 const active=sales?leads.filter(record=>!['Won','Lost'].includes(opportunityStage(record))):leads.filter(openCRM),handed=leads.filter(record=>record.stage==='Handed off'),quotes=leads.filter(record=>record.quote),won=quotes.filter(record=>record.quote.status==='Accepted');
 const pending=work.filter(record=>record.status!=='Done'),overdue=pending.filter(record=>record.due&&record.due<today);
 const metrics=sales?[['Open leads',active.length],['Quoted value',money(quotes.reduce((sum,lead)=>sum+net(lead),0))],['Confirmed orders',orders.length],['Confirmed value',money(orders.reduce((sum,order)=>sum+(Number(order.value)||0),0))]]:[['Open enquiries',enquiries.filter(openEnquiry).length],['Active CRM leads',active.length],['Handed to Sales',handed.length],['Overdue actions',overdue.length]];
 const ownerIds=names([...leads,...enquiries,...activities,...orders].map(ownerOf).filter(Boolean));
 let headers=[],rows=[],description='';
 const row=(record,values,kind='detail')=>({id:record.id,values,recordId:record.id,kind,example:record.example});
 if(sales&&type==='pipeline'){
  headers=['Commercial stage','Leads','Value','Share of leads'];description='Current commercial stage, value and conversion for the selected lead cohort.';
  const stages=names(leads.map(lead=>salesProgressStage(lead)));
  rows=stages.map(stage=>{const records=leads.filter(lead=>salesProgressStage(lead)===stage);return {id:stage,values:[stage,records.length,money(records.reduce((sum,lead)=>sum+salesValue(lead),0)),ratio(records.length,leads.length)]};});
 }else if(sales&&type==='quotations'){
  headers=['Quotation','Customer','Sales owner','Status','Value','Valid until'];description='The current proposal for each visible lead, including expired and accepted quotations.';
  rows=quotes.map(lead=>row(lead,[lead.quote.number||lead.id,lead.customer,name(state,lead.salesOwner),salesQueue(lead,today),money(net(lead)),lead.quote.expiry||'Not recorded'],'quotation'));
 }else if(sales&&type==='orders'){
  headers=['Order','Customer','Sales owner','Confirmed value','Status','Created'];description='Confirmed commercial orders; withdrawn orders are excluded. These values are not payments received.';
  rows=orders.map(order=>({id:order.id,values:[order.number,order.customer,name(state,order.salesOwner),money(order.value),order.status,created(order)||'Not recorded'],recordId:order.leadId,kind:'detail',example:order.example}));
 }else if(type==='owners'){
  headers=sales?['Salesperson','Leads','Won','Win rate','Quoted value','Confirmed value']:['CRM owner','Open enquiries','Active leads','To Sales','Pending actions','Overdue'];description='Performance and outstanding work grouped by the responsible owner within your visibility.';
  rows=ownerIds.map(id=>{const owned=leads.filter(record=>ownerOf(record)===id),wins=owned.filter(record=>record.quote?.status==='Accepted'),tasks=pending.filter(record=>ownerOf(record)===id);return {id,values:sales?[name(state,id),owned.length,wins.length,ratio(wins.length,owned.length),money(owned.filter(lead=>lead.quote).reduce((sum,lead)=>sum+net(lead),0)),money(orders.filter(order=>ownerOf(order)===id).reduce((sum,order)=>sum+(Number(order.value)||0),0))]:[name(state,id),enquiries.filter(record=>record.owner===id&&openEnquiry(record)).length,owned.filter(openCRM).length,owned.filter(record=>record.stage==='Handed off').length,tasks.length,tasks.filter(record=>record.due<today).length]};});
 }else if(type==='activities'){
  headers=['Activity','Customer','Owner','Type','Due','Status'];description='Saved activities and the next follow-up on open records. Date filters use the activity due date.';
  rows=work.slice().sort((a,b)=>(a.due||'').localeCompare(b.due||'')).map(activity=>({id:activity.id,values:[activity.title,activity.customer||'Not linked',name(state,ownerOf(activity)),activity.type,activity.due||'Not scheduled',activity.reportStatus],recordId:[...(scope.leads||[]),...(scope.enquiries||[])].some(record=>record.id===activity.recordId)?activity.recordId:undefined,kind:activity.kind||((scope.enquiries||[]).some(record=>record.id===activity.recordId)?'enquiryReview':'detail'),example:activity.example}));
 }else if(!sales&&type==='leads'){
  headers=['Customer','CRM owner','Stage','Source','Follow-up','Service'];description='Visible, active lead records with their CRM responsibility and next follow-up.';
  rows=leads.map(lead=>row(lead,[lead.customer,name(state,lead.owner),lead.stage,lead.source||'Not captured',lead.followUp||'Not scheduled',lead.service||'Not captured']));
 }else if(!sales&&type==='feedback'){
  headers=['Issue','Customer','Responsible department','Status','CRM owner','Created'];description='Customer feedback and escalations, including open and resolved issues.';
  rows=(scope.feedback||[]).filter(record=>inPeriod(record)).map(record=>({id:record.id,values:[record.title,record.customer,record.department,record.status,name(state,record.owner),created(record)||'Not recorded'],example:record.example}));
 }else{
  headers=['Source','Enquiries','Leads','Handed to Sales','Hand-off rate'];description='Enquiry intake and subsequent lead handoffs by source. Hand-off rate uses leads as its denominator.';
  rows=names([...leads,...enquiries].map(record=>record.source||'Not captured')).map(source=>{const sourceLeads=leads.filter(record=>(record.source||'Not captured')===source),handed=sourceLeads.filter(record=>record.stage==='Handed off');return {id:source,values:[source,enquiries.filter(record=>(record.source||'Not captured')===source).length,sourceLeads.length,handed.length,ratio(handed.length,sourceLeads.length)]};});
 }
 const breakdown=names(leads.map(lead=>sales?salesQueue(lead,today):lead.stage)).map(label=>({label,count:leads.filter(lead=>(sales?salesQueue(lead,today):lead.stage)===label).length}));
 const reasons=leads.filter(lead=>lead.stage==='Lost'||lead.salesStage==='Lost').map(lead=>({label:lead.lostReason||'Reason not recorded',count:1})).reduce((items,item)=>{const existing=items.find(entry=>entry.label===item.label);if(existing)existing.count++;else items.push(item);return items;},[]);
 const columnTypes=headers.map(header=>['Created','Valid until','Due'].includes(header)?'date':/value/i.test(header)?'money':'text');
 return {columnTypes,title:REPORT_TYPES[department].find(([id])=>id===type)?.[1]||'Report',headers,rows,description,metrics,breakdown,reasons,leadCount:leads.length,conversion:ratio(sales?won.length:handed.length,leads.length),overdue:overdue.length,pending:pending.length,
  undated:(scope.leads||[]).filter(record=>!created(record)).length,
  owners:ownerIds.map(id=>({id,name:name(state,id)})),teams:names([...all.leads,...(all.enquiries||[])].map(record=>record.team).filter(Boolean)),error:datesValid?'':'Choose a valid date range; the start date must be on or before the end date.'};
}

export function reportCSV(report){
 const cell=value=>{const text=String(value??''),safe=/^[\s]*[=+@-]/.test(text)?"'"+text:text;return '"'+safe.replaceAll('"','""')+'"';};
 return [report.headers,...report.rows.map(row=>row.values)].map(row=>row.map(cell).join(',')).join('\r\n');
}
