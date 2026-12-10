import {quotationStatus} from './sales-domain.mjs';
import {customerType} from './customer-type.mjs';
export const recordKind=record=>record.kind||(record.person&&!record.stage?'enquiry':'lead');
export const recordOwner=record=>record.department==='Sales'||recordKind(record)!=='enquiry'&&record.stage==='Handed off'?record.salesOwner||record.owner:record.owner;
export const expiryContext=context=>['quotations','pipeline','expiring','awaiting','approvals'].includes(context);
export const visitContext=(role,context)=>context==='visits'||role.startsWith('Sales')&&['leads','unquoted'].includes(context);
export function recordDate(record,{role='',context=''}={}){
 return expiryContext(context)?record.quote?.expiry:visitContext(role,context)?record.visit:['handed','sales'].includes(context)?record.handedAt:record.followUp;
}
export function recordStatus(record,{role='',context=''}={}){
 if(record.deleted)return 'Archived';
 if(recordKind(record)==='enquiry')return record.status||'Not set';
 return role.startsWith('Sales')||expiryContext(context)||['handed','sales'].includes(context)?quotationStatus(record,new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())):record.stage||'Not set';
}
export function filterRecords(records,filters={},options={}){
 const {query='',status='All',type='All',owner='All',source='All',date='All',today,leadType='All'}=filters;
 const end=new Date((today||'2000-01-01')+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+7);const nextWeek=end.toISOString().slice(0,10);
 return records.filter(record=>{
  if(status==='Archived'?!record.deleted:record.deleted)return false;
  if(status==='Overdue'){
   if(!record.followUp||record.followUp.slice(0,10)>=today||!(recordKind(record)==='enquiry'?['New','Follow-up'].includes(record.status):['New','Contacted','Qualified'].includes(record.stage)))return false;
  }else if(status!=='All'&&status!== 'Archived'&&recordStatus(record,options)!==status&&!(options.context==='leads'&&!options.role?.startsWith('Sales')&&record.stage===status))return false;
  const text=['id','customer','company','person','contact','phone','email','address','locality','city','region','service','serviceVariant','source','leadType','remarks'].map(key=>record[key]||'').join(' ').toLowerCase();
  if(query.trim()&&!text.includes(query.trim().toLowerCase()))return false;
  if(type!=='All'&&customerType(record)!==type)return false;
  if(owner!=='All'&&recordOwner(record)!==owner)return false;
  if(leadType!=='All'&&(record.leadType||(recordKind(record)==='enquiry'?'ENQUIRY':''))!==leadType)return false;
  if(source!=='All'&&record.source!==source)return false;
  const when=recordDate(record,options)?.slice(0,10);
  if(date==='Today'&&when!==today)return false;
  if(date==='Overdue'&&(!when||when>=today))return false;
  if(date==='Next 7 days'&&(!when||when<today||when>nextWeek))return false;
  if(date==='Not scheduled'&&when)return false;
  return true;
 });
}
