import {day,net} from './workspace-model.mjs';
import {recordKind} from './record-filters.mjs';
import {quotationViewMatches} from './sales-insights.mjs';

export function pendingQuotationSummary(state,today=day()){
 const records=(state?.leads||[]).filter(lead=>!lead.deleted&&lead.stage==='Handed off'&&quotationViewMatches(lead,'Pending quotations',today));
 const stats=[['draft','Draft','Draft'],['approval','Approval','Pending approval'],['customer','With customer','Customer response']].map(([id,label,queue])=>{
  const subset=records.filter(lead=>quotationViewMatches(lead,queue,today));return {id,label,queue,count:subset.length,records:subset};
 });
 return {records,stats};
}

export const compactMoney=value=>{
 const number=Number(value)||0,absolute=Math.abs(number);
 const short=divisor=>new Intl.NumberFormat('en-IN',{maximumFractionDigits:2}).format(number/divisor);
 return absolute>=10000000?`₹${short(10000000)}Cr`:absolute>=100000?`₹${short(100000)}L`:absolute>=1000?`₹${short(1000)}K`:`₹${short(1)}`;
};
const future=(today,days)=>{const date=new Date(today+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+days);return date.toISOString().slice(0,10);};
const valueOf=record=>record.quote?net(record):Number(record.value)||0;

// Each tile owns the exact subset that it opens. Groups partition the card's
// already scoped records, including an explicit fallback for future statuses.
function groups(records,definitions,{currency=false,value=valueOf}={}){
 const remaining=new Set(records);
 const result=definitions.map(([id,label,match,extra={}])=>{
  const subset=records.filter(record=>remaining.has(record)&&match(record));
  for(const record of subset)remaining.delete(record);
  return {id,label,records:subset,count:subset.length,...extra,...(currency?{hint:compactMoney(subset.reduce((sum,record)=>sum+value(record),0))}:{})};
 });
 if(remaining.size){const subset=[...remaining];result.push({id:'other',label:'Other',count:subset.length,records:subset,...(currency?{hint:compactMoney(subset.reduce((sum,record)=>sum+value(record),0))}:{})});}
 return result;
}

export function workBreakdown(id,records,{today=day(),currency=false,scope='role'}={}){
 const expiry=record=>record.quote?.expiry;
 const soon=future(today,3),nextWeek=future(today,7),visit=record=>record.visit?.slice(0,10);
 let definitions;
 if(['overdue','today'].includes(id))definitions=[['enquiries','Enquiries',record=>recordKind(record)==='enquiry'],['leads','Leads',record=>recordKind(record)==='lead']];
 else if(id==='enquiries')definitions=[['new','New',record=>record.status==='New'],['follow-up','Follow-up',record=>record.status==='Follow-up']];
 else if(id==='leads')definitions=[['new','New',record=>record.stage==='New'],['contacted','Contacted',record=>record.stage==='Contacted'],['qualified','Qualified',record=>record.stage==='Qualified']];
 else if(['handed','sales'].includes(id))definitions=[['unquoted','Needs quote',record=>!record.quote],['active','In progress',record=>!!record.quote&&record.quote.status!=='Accepted'],['accepted','Accepted',record=>record.quote?.status==='Accepted',{tone:'positive'}]];
 else if(id==='pipeline'&&scope==='crm')definitions=[['crm','With CRM',record=>record.stage!=='Handed off'],['unquoted','To quote',record=>!record.quote],['quoted','Quoted',record=>!!record.quote]];
 else if(id==='pipeline')definitions=[['draft','Draft',record=>record.quote?.status==='Draft'],['approval','Approval',record=>record.quote?.status==='Pending approval',{tone:'attention'}],['waiting','Waiting',record=>record.quote?.status==='Awaiting customer']];
 else if(id==='unquoted')definitions=[['today','Visit today',record=>visit(record)===today],['planned','Visit planned',record=>visit(record)>today],['unscheduled','No visit planned',record=>!visit(record)||visit(record)<today]];
 else if(id==='visits')definitions=[['today','Today',record=>visit(record)===today],['week','Next 7 days',record=>visit(record)>today&&visit(record)<=nextWeek],['later','Later',record=>visit(record)>nextWeek]];
 else if(['awaiting','approvals','expiring'].includes(id))definitions=[['expired','Expired',record=>expiry(record)&&expiry(record)<today,{tone:'attention'}],[id==='expiring'?'today':'soon',id==='expiring'?'Today':'Due soon',record=>expiry(record)>=today&&expiry(record)<=(id==='expiring'?today:soon)],['later',id==='expiring'?'Next 3 days':'Later',record=>expiry(record)>(id==='expiring'?today:soon)]];
 else definitions=[];
 return groups(records,definitions,{currency});
}

export function managementBreakdown(id,records){
 const definitions={
  jobs:[['completed','Completed',record=>record.status==='Completed',{status:'Completed',tone:'positive'}],['progress','In progress',record=>record.status==='In progress',{status:'In progress'}],['pending','Pending',record=>record.status==='Scheduled',{status:'Scheduled',tone:'attention'}]],
  enquiries:[['new','New',record=>record.status==='New enquiry',{status:'New enquiry'}],['follow-up','Follow-up due',record=>record.status==='Follow-up due',{status:'Follow-up due',tone:'attention'}]],
  payments:[['overdue','Overdue',record=>record.status==='Overdue',{status:'Overdue',tone:'attention'}],['today','Due today',record=>record.status==='Due today',{status:'Due today'}],['upcoming','Upcoming',record=>record.status==='Upcoming',{status:'Upcoming'}]],
 }[id]||[];
 return groups(records,definitions,{currency:id==='payments',value:record=>record.amount||0});
}
