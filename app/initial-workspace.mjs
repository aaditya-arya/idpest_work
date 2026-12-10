import {seed as baseWorkspace,migrateWorkspace,day} from './workspace-model.mjs';
import {createFumigationDraft} from './fumigation-quotation.mjs';
import {createPestDraft} from './pest-quotation.mjs';
import {addSalesStarterData} from './sales-starter-data.mjs';

export const WORKSPACE_DATA_VERSION=3;
// One linked, editable starting dataset. No display-only records are injected.
// Versioning retires the previous temporary frontend data once, then preserves
// everything entered in the new workspace on subsequent visits.
export function createWorkspace(){
 const state=baseWorkspace();state.dataVersion=WORKSPACE_DATA_VERSION;state.enquiries=[];state.leads=[];state.audit=[];state.orders=[];state.crm={activities:[],feedback:[]};state.sales={...state.sales,customers:[],activities:[],rates:[],contracts:[]};
 state.users.find(u=>u.id==='ce').name='Rahul Shah';state.users.find(u=>u.id==='ce2').name='Neha Patel';
 const stories=[
  ['ABC Rice Exports','Rakesh Shah','Ahmedabad','Fumigation','20 Feet','Exporter','Manual prospecting','Contacted','ce','se',0,'100 containers / month',250000,'Currently using another fumigation provider. Interested in comparing prices. Call after the purchase review.'],
  ['Rivaan Logistics','Dev Mehta','Mundra','Fumigation','40 Feet','Logistics','Referral','New','ce','se',1,'24 containers / month',72000,'Request a site contact and confirm the container loading schedule before discussing rates.'],
  ['Kesar Food Industries','Anjali Patel','Sanand','GPC (General Pest Control)','','Manufacturer','Website','Qualified','ce','se',0,'4 visits / month',20000,'Production and finished-goods areas need monthly coverage. Treatment must be outside production hours.'],
  ['Skyline Agro Exports','Vivek Joshi','Unjha','Fumigation','20 Feet','Exporter','Trade directory','Handed off','ce','se',1,'20 containers / month',50000,'Requirement verified. Purchase is reviewing the commercial proposal for twenty containers.'],
  ['Aashray Multispeciality Hospital','Dr. Nisha Shah','Ahmedabad','GPC (General Pest Control)','','Healthcare','Referral','Handed off','ce','se',2,'4 visits / month',36000,'Monthly preventive treatment for service areas; coordinate access with the facilities manager.'],
  ['West Coast Rice Traders','Pranav Shah','Gandhidham','Fumigation','40 Feet','Exporter','Manual prospecting','Lost','ce','se',-2,'12 containers / month',36000,'Customer renewed its existing annual arrangement. Revisit before the next renewal.'],
  ['Deccan Spice Processors','Meera Rao','Kochi','Fumigation','20 Feet','Exporter','Website','New','ce3','se3',0,'30 containers / month',75000,'Confirm packaging, service address and the planned shipment date on the first call.'],
  ['Konkan Agro Products','Arun Menon','Kochi','Fumigation','20 Feet','Exporter','Referral','Handed off','ce3','se3',3,'10 containers / month',25000,'Written acceptance received for ten container treatments. Site readiness to be verified by Operations.'],
  ['Meridian Warehousing','Bhavin Desai','Vadodara','GPC (General Pest Control)','','Logistics','Business directory','Contacted','ce2','se2',-1,'2 visits / month',16000,'Warehouse manager requested a field visit to assess loading bays and storage areas.'],
 ];
 for(const [index,row]of stories.entries()){
  const [customer,contact,city,service,serviceVariant,businessCategory,source,stage,owner,salesOwner,follow,potentialVolume,value,notes]=row,team=owner==='ce3'?'South':'West',id='LEAD-'+String(42+index).padStart(4,'0'),customerId='CUST-'+String(101+index).padStart(4,'0'),createdAt=day(-10+index)+'T09:15:00+05:30',email='purchase@'+customer.toLowerCase().replace(/[^a-z]/g,'')+'.example.com',phone='987650'+String(1100+index),address=`${12+index}, ${city==='Ahmedabad'?'GIDC Industrial Estate':'Industrial Area'}, ${city}`;
  const contacts=[{id:customerId+'-purchase',name:contact,role:businessCategory==='Healthcare'?'Facilities manager':'Purchase manager',phone,email},{id:customerId+'-site',name:['Amit Patel','Sonal Desai','Manish Shah','Nirali Patel','Asha Mehta','Dhruv Shah','Rohit Nair','Sana Menon','Nitin Desai'][index],role:'Site coordinator',phone:'987651'+String(1100+index),email:'site@'+email.split('@')[1]}];
  state.sales.customers.push({id:customerId,name:customer,onBehalf:'Company',team,crmOwner:owner,salesOwner,phone,email,address,billingAddress:address,city,businessCategory,segment:stage==='Handed off'?'Regular customer':'Potential customer',tags:[businessCategory==='Exporter'?'Exporter':businessCategory==='Logistics'?'Logistics':businessCategory==='Healthcare'?'Healthcare':'Manufacturer',...(index===0?['Key Account']:stage==='Handed off'?['Regular']:[])],contacts,notes,createdAt});
  const lead={id,number:id,customer,company:customer,onBehalf:'Company',customerId,contact,phone,email,address,billingAddress:address,city,businessCategory,potentialVolume,source,leadType:'OPPORTUNITY',service,serviceVariant,quantity:service.includes('Fumigation')?[100,24,0,20,0,12,30,10,0][index]:'',area:service.includes('Fumigation')?'':12000,siteType:service.includes('Fumigation')?'Container':'Commercial premises',value,notes,stage,crmStatus:index===0?'Call back later':stage==='Contacted'?'Interested':stage,owner,salesOwner,team,followUp:stage==='Lost'?'':day(follow),createdAt,deleted:false,quote:null,...(stage==='Handed off'?{handedAt:day(-3)+'T14:30:00+05:30'}:{}),...(stage==='Lost'?{lostReason:'Renewed contract with existing service provider',lostAt:day(-2)+'T11:00:00+05:30'}:{})};
  if(stage==='Handed off'){
   const quote={number:'QT-2026-'+String(101+index),revision:1,issuedOn:day(-3),expiry:day(30),createdAt:day(-3)+'T15:00:00+05:30',amount:value,discount:index===4?15:0,status:index===4?'Pending approval':index===7?'Accepted':'Awaiting customer',scope:notes,taxPercent:18,extraCharges:0,advance:0,paymentTerms:'30 days from invoice',recipient:{customer,contact,phone,email,address,onBehalf:'Company'}};
   if(service.includes('Fumigation')){const draft=createFumigationDraft(lead);Object.assign(draft.lines[0],{rate:2500,ratePer:'Per Container',quantity:index===7?10:20,remarks:'Subject to confirmed loading schedule'});quote.fumigation=draft;}
   else{const draft=createPestDraft(lead);Object.assign(draft.treatments[0],{service,frequency:'Four visits per month',specification:notes,charge:value});draft.billingBasis='per month';quote.pest=draft;}
   lead.quote=quote;
   if(quote.status==='Accepted'){lead.salesStage='Won';lead.orderId='SO-2026-0108';state.orders.push({id:lead.orderId,number:lead.orderId,leadId:id,customerId,customer,contact,phone,address,onBehalf:'Company',service,serviceVariant,salesOwner,team,value:29500,quantity:10,unit:'containers',status:'Awaiting Operations',quotation:structuredClone(quote),createdAt:day(-1)+'T16:00:00+05:30',paymentTerms:quote.paymentTerms});}
  }
  state.leads.push(lead);
  const person=state.users.find(u=>u.id===owner);state.audit.push({id:'created:'+id,at:createdAt,actor:person.name,role:person.role,action:'Lead created',record:customer,recordId:id,team,detail:`${source}; ${potentialVolume}.`});
  if(stage==='Handed off')state.audit.push({id:'handoff:'+id,at:lead.handedAt,actor:person.name,role:person.role,action:'Handed off to Sales',record:customer,recordId:id,team,detail:'Contact, requirement and service address confirmed.',assignment:{department:'Sales',fromId:owner,fromName:person.name,toId:salesOwner,toName:state.users.find(u=>u.id===salesOwner).name}});
  if(stage==='Lost')state.audit.push({id:'lost:'+id,at:lead.lostAt,actor:person.name,role:person.role,action:'Lead marked lost',record:customer,recordId:id,team,detail:lead.lostReason});
  if(!['Lost','Handed off'].includes(stage))state.crm.activities.push({id:'next:'+id,recordId:id,customer,owner,team,title:index===8?'Warehouse assessment visit':index===2?'Confirm service scope':'Discuss service requirements',type:index===8?'Field visit':index===2?'Meeting':'Call',due:day(follow),status:'Pending',notes,createdAt});
  state.crm.activities.push({id:'call:'+id,recordId:id,customer,owner,team,title:'Initial requirement call',type:'Call',due:day(index%2===0?0:-1),status:'Done',completedAt:day(index%2===0?0:-1)+'T10:30:00+05:30',notes:index===5?lead.lostReason:'Verified '+contact+' as the primary contact. '+notes,createdAt});
 }
 state.audit.sort((a,b)=>b.at.localeCompare(a.at));return addSalesStarterData(state);
}
export function restoreWorkspace(value){return value?.dataVersion===WORKSPACE_DATA_VERSION?addSalesStarterData(migrateWorkspace(value)):createWorkspace();}
