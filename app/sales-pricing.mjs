import {quotationTotals} from './fumigation-quotation.mjs';
export function commercialTotals(quote){
 const subtotal=quote?.fumigation?quotationTotals(quote.fumigation,quote.discount).total:Number(quote?.amount||0)*(1-Number(quote?.discount||0)/100);
 const beforeTax=Math.round((subtotal+Number(quote?.extraCharges||0))*100)/100;
 const tax=quote?.taxPercent===null||quote?.taxPercent===undefined?null:Math.round(beforeTax*Number(quote.taxPercent))/100;
 return {beforeTax,tax,total:Math.round((beforeTax+(tax||0))*100)/100};
}
export function applicableRates(state,lead,selection=lead){
 const matches=r=>!r.example&&r.team===lead.team&&r.service===selection.service&&(!r.serviceVariant||r.serviceVariant===selection.serviceVariant);
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 const contracted=(state.sales?.contracts||[]).filter(c=>!c.example&&lead.customerId&&c.customerId===lead.customerId&&c.team===lead.team&&c.status==='Active'&&c.start<=today&&c.end>=today&&c.rateSnapshot&&matches(c.rateSnapshot)).map(c=>({...c.rateSnapshot,id:'agreement:'+c.id,customerId:c.customerId,agreementId:c.id,code:c.rateSnapshot.code+' / '+c.number}));
 if(contracted.length)return contracted;
 return (state.sales?.rates||[]).filter(r=>r.active&&matches(r)&&(!r.customerId||r.customerId===lead.customerId));
}
export function checkRate(rates,id,quantity,rate,unit){
 const approved=rates.find(r=>r.id===id);
 if(!approved)return 'Select an active approved rate for this service and customer.';
 if(!(Number(quantity)>=approved.minimum)||Math.abs(Number(rate)-approved.rate)>.001||unit&&unit.toLowerCase()!==approved.unit.toLowerCase())return 'The approved unit price, pricing unit and minimum quantity must be retained.';
 return '';
}
