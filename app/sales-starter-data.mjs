import {day} from './workspace-model.mjs';
import {createFumigationDraft,sixMonthsFrom} from './fumigation-quotation.mjs';
import {createPestDraft} from './pest-quotation.mjs';
import {commercialTotals} from './sales-pricing.mjs';

export const SALES_STARTER_VERSION=1;
// Add the linked Sales examples once, including to an already edited workspace.
// Reloading never overwrites edits or brings back a deleted starter record.
export function addSalesStarterData(state){
 if(state.salesStarterVersion>=SALES_STARTER_VERSION)return state;
 const today=day(),[year,month,date]=today.split('-').map(Number);
 const at=(offset,dom=12)=>{
  const target=new Date(Date.UTC(year,month-1+offset,1));
  target.setUTCDate(offset===0?Math.max(1,Math.min(dom,date)):dom);
  return target.toISOString().slice(0,10);
 };
 const companies=['Harbour Grain Exports','Prakash Food Processing','Malabar Spice Traders','Apex Rice International','Silverline Warehousing','Cochin Agro Logistics','Narmada Cereal Exports','Crest Packaging Industries','Palm Coast Foods','Sundar Agro Commodities','Greenfield Cold Storage','Southern Harvest Exports','Kutch Grain Terminal','Unity Healthcare Centre','Kerala Food Ingredients','Sapphire Rice Mills','Orchid Business Park','Coral Spice Exports','Vardhan Agro Exports','Maple Foods Manufacturing','Trident Logistics Hub','Lotus Specialty Hospital','Oceanic Grain Traders','Evergreen Food Industries'];
 const contacts=['Ravi Mehta','Kavya Desai','Arun Nair','Jay Shah','Nisha Patel','Meera Menon'];
 const insert=(rows,record)=>{if(!rows.some(row=>row.id===record.id))rows.push(record);};
 companies.forEach((customer,index)=>{
  const won=index<18,south=index%3===2,team=south?'South':'West',salesOwner=south?'se3':index%3===0?'se':'se2',offset=won?Math.floor(index/3)-5:0;
  const issuedOn=at(offset,won?5+index%3:Math.max(1,date-3)),createdAt=issuedOn+'T10:30:00+05:30';
  const id='SALES-START-'+String(index+1).padStart(3,'0'),customerId='ACCOUNT-START-'+String(index+1).padStart(3,'0');
  const fumigation=index%2===0,service=fumigation?'Fumigation':'GPC (General Pest Control)',serviceVariant=fumigation?'20 Feet':'',quantity=fumigation?12+index:1;
  const contact=contacts[index%contacts.length],phone='987662'+String(1000+index),email='purchase@'+customer.toLowerCase().replace(/[^a-z]/g,'')+'.example.com',city=south?'Kochi':index%3===0?'Mundra':'Ahmedabad',address=`Plot ${31+index}, Industrial Estate, ${city}`;
  const stage=won?'Won':['New','Contacted','Requirement understood','Quotation sent','Negotiation','Lost'][index-18];
  const status=won?'Accepted':[null,null,'Draft','Pending approval','Negotiation','Rejected'][index-18];
  const lead={id,number:id,customer,company:customer,customerId,onBehalf:'Company',contact,phone,email,address,billingAddress:address,city,businessCategory:fumigation?'Exporter':'Manufacturer',service,serviceVariant,quantity,area:fumigation?'':18000+index*1000,siteType:fumigation?'Container':'Commercial premises',source:index%2?'Referral':'Website',leadType:'OPPORTUNITY',originDepartment:'Sales',stage:'Handed off',salesStage:stage,owner:salesOwner,salesOwner,team,createdAt,handedAt:createdAt,followUp:won||stage==='Lost'?'':day(index-20),notes:fumigation?'Container fumigation requested. Confirm loading schedule and site readiness with the dispatch team.':'Monthly preventive pest control for storage and service areas. Coordinate visits with the facility supervisor.',value:fumigation?quantity*(2500+index*50):18000+index*1800,quote:null,deleted:false,...(stage==='Lost'?{lostReason:'Customer postponed the procurement budget.'}:{})};
  insert(state.sales.customers,{id:customerId,name:customer,onBehalf:'Company',salesOwner,team,phone,email,address,billingAddress:address,city,businessCategory:lead.businessCategory,segment:won?'Regular customer':'Potential customer',tags:[fumigation?'Exporter':'Manufacturer',...(won?['Regular']:[])],contacts:[{id:customerId+'-contact',name:contact,role:'Purchase manager',phone,email}],notes:lead.notes,createdAt});
  if(status){
   const quote={number:'QT-START-'+String(index+1).padStart(3,'0'),revision:1,issuedOn,expiry:sixMonthsFrom(issuedOn),createdAt,amount:lead.value,discount:status==='Pending approval'?12:0,status,scope:lead.notes,taxPercent:18,extraCharges:0,advance:0,paymentTerms:'30 days from invoice',recipient:{customer,contact,phone,email,address,onBehalf:'Company'}};
   if(fumigation){const draft=createFumigationDraft(lead);Object.assign(draft.lines[0],{id:id+'-treatment',fumigant:'ALP',dose:'9 Gram/MT',rate:2500+index*50,ratePer:'Per Container',country:'UAE',remarks:'Confirm the loading schedule before deployment.'});quote.fumigation=draft;}
   else{const draft=createPestDraft(lead,index%3===0?'detailed':'exporter');Object.assign(draft.treatments[0],{id:id+'-treatment',service,frequency:'Monthly — four scheduled visits',specification:lead.notes,area:'Storage and service areas',totalArea:String(lead.area)+' sq ft',pests:'Crawling insects and rodents',charge:lead.value,rate:lead.value,unit:'Per month'});draft.billingBasis='per month';quote.pest=draft;}
   lead.quote=quote;
   if(won){lead.orderId='SO-START-'+String(index+1).padStart(3,'0');insert(state.orders,{id:lead.orderId,number:lead.orderId,leadId:id,customerId,customer,contact,phone,address,onBehalf:'Company',service,serviceVariant,salesOwner,team,value:commercialTotals(quote).total,quantity,unit:fumigation?'containers':'monthly plan',status:'Awaiting Operations',quotation:structuredClone(quote),createdAt,paymentTerms:quote.paymentTerms});}
  }
  insert(state.leads,lead);
  insert(state.sales.activities,{id:'ACT-'+id,recordId:id,customer,team,salesOwner,title:won?'Record purchase confirmation':index%2?'Review service proposal':'Confirm shipment requirement',type:won?'Email':'Call',due:won?issuedOn:lead.followUp||today,status:won||stage==='Lost'?'Done':'Pending',notes:won?'Purchase confirmation and agreed commercial terms recorded.':lead.notes,createdAt});
 });
 for(const team of ['West','South']){
  const rates=[{code:'FUM-20',service:'Fumigation',serviceVariant:'20 Feet',rate:2500,unit:'Per Container'},{code:'GPC-VISIT',service:'GPC (General Pest Control)',serviceVariant:'',rate:4500,unit:'Per visit'}];
  for(const item of rates)insert(state.sales.rates,{...item,id:'RATE-START-'+team+'-'+item.code,team,description:item.service==='Fumigation'?'Standard 20-foot container treatment':'Preventive pest control programme',minimum:1,tax:18,active:true,customerId:'',locations:team==='West'?'Gujarat':'Kerala',additionalCharges:'Site access and outstation travel quoted separately.',createdAt:today+'T09:00:00+05:30'});
 }
 for(const index of [0,1,2]){
  const customerId='ACCOUNT-START-'+String(index+1).padStart(3,'0'),account=state.sales.customers.find(c=>c.id===customerId);
  insert(state.sales.contracts,{id:'AGREEMENT-START-'+index,number:'AGR-2026-'+String(201+index),title:account.name+' — annual service agreement',customerId,team:account.team,salesOwner:account.salesOwner,start:at(-2,1),end:sixMonthsFrom(sixMonthsFrom(today)),status:'Active',terms:'Visits by prior appointment. Each confirmed job is billed at the accepted quotation rate. Payment within 30 days; GST as applicable.',createdAt:at(-2,1)+'T12:00:00+05:30'});
 }
 state.salesStarterVersion=SALES_STARTER_VERSION;return state;
}
