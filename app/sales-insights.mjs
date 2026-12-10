import {opportunityStage,quotationStatus} from './sales-domain.mjs';
import {net} from './workspace-model.mjs';

export const salesValue=lead=>lead.quote?net(lead):Number(lead.value)||0;
export const salesQueue=(lead,today)=>opportunityStage(lead)==='Lost'?'Lost':quotationStatus(lead,today);
export const PENDING_QUOTATION_QUEUES=['Draft','Pending approval','Awaiting customer','Negotiation'];
export function quotationViewMatches(lead,view,today){
 const queue=salesQueue(lead,today);
 return view==='Pending quotations'?PENDING_QUOTATION_QUEUES.includes(queue):view==='Customer response'?['Awaiting customer','Negotiation'].includes(queue):queue===view;
}
export const SALES_QUEUES=['Needs quotation','Draft','Pending approval','Awaiting customer','Negotiation','Expired','Rejected','Accepted','Lost'];
export function salesHistory(orders,today,months=6){
 const [year,month]=today.split('-').map(Number);
 const buckets=Array.from({length:months},(_,index)=>{
  const at=new Date(Date.UTC(year,month-months+index,1));
  return {key:at.toISOString().slice(0,7),label:at.toLocaleDateString('en-IN',{month:'short',timeZone:'UTC'}),value:0,count:0};
 });
 let undated=0;
 for(const order of orders){if(order.status==='Withdrawn')continue;if(!order.createdAt){undated++;continue;}const bucket=buckets.find(item=>item.key===order.createdAt.slice(0,7));if(bucket){bucket.value+=Number(order.value)||0;bucket.count++;}}
 return {buckets,undated,total:buckets.reduce((sum,item)=>sum+item.value,0)};
}
export function salesInsights(data,today){
 const leads=data.leads,quotes=leads.filter(lead=>lead.quote),active=leads.filter(lead=>!['Won','Lost'].includes(opportunityStage(lead)));
 const pipeline=SALES_QUEUES.map(label=>{const records=leads.filter(lead=>salesQueue(lead,today)===label);return {label,count:records.length,value:records.reduce((sum,lead)=>sum+salesValue(lead),0)};});
 const pending=data.activities.filter(activity=>activity.status!=='Done');
 const reminders=active.filter(lead=>lead.followUp).map(lead=>({id:'followup-'+lead.id,recordId:lead.id,title:'Customer follow-up',customer:lead.customer,due:lead.followUp,salesOwner:lead.salesOwner,status:'Pending',generated:true}));
 const work=[...pending,...reminders].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 const accepted=quotes.filter(lead=>lead.quote.status==='Accepted').length;
 const orders=data.orders.filter(order=>order.status!=='Withdrawn');
 return {leads,quotes,active,pipeline,work,accepted,orders,overdue:work.filter(item=>item.due&&item.due<today).length,pipelineValue:active.reduce((sum,lead)=>sum+salesValue(lead),0),orderValue:orders.reduce((sum,order)=>sum+(Number(order.value)||0),0),acceptance:quotes.length?Math.round(accepted/quotes.length*100):0};
}
