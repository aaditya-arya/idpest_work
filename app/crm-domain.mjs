import {serviceValues} from './service-catalog.mjs';
export const CRM_NAV=[['Overview','CRM Dashboard'],['Leads','Leads'],['CRM Accounts','Customers'],['CRM Activities','Follow-ups & Activities'],['CRM Reports','CRM Reports']];
export const CUSTOMER_TAGS=['Exporter','Regular','Dormant','Key Account','Manufacturer','Logistics'];
export const SEGMENTS=['Potential customer','New customer','Regular customer','Key account','Dormant customer','Lost customer','Contract customer'];
export const CRM_ACTIVITY_TYPES=['Call','Meeting','Field visit','Email','WhatsApp','Note','Reminder'];
export function ensureCRM(s){s.crm??={activities:[],feedback:[]};s.crm.activities??=[];s.crm.feedback??=[];for(const account of s.sales?.customers||[])for(const contact of account.contacts||[])contact.id??=crypto.randomUUID();return s.crm;}
const own=(u,r)=>u.role==='Admin'||r.team===u.team&&(u.role==='CRM Manager'||(r.crmOwner||r.owner)===u.id);
export function crmData(s,u){
 const leads=s.leads.filter(l=>!l.deleted&&l.originDepartment!=='Sales'&&own(u,l)),enquiries=s.enquiries.filter(e=>e.department!=='Sales'&&own(u,e));
 const accounts=(s.sales?.customers||[]).filter(a=>own(u,a)||[...leads,...enquiries].some(l=>l.customerId===a.id));
 const contacts=accounts.flatMap(a=>(a.contacts||[]).map((c,index)=>({...c,id:c.id||a.id+':'+index,accountId:a.id,account:a.name,owner:a.crmOwner||a.owner,team:a.team})));
 const ids=new Set([...leads,...enquiries,...accounts].map(r=>r.id));
 return {leads,enquiries,accounts,contacts,activities:(s.crm?.activities||[]).filter(r=>own(u,r)&&ids.has(r.recordId)),feedback:(s.crm?.feedback||[]).filter(r=>own(u,r)),history:s.audit.filter(e=>ids.has(e.recordId)&&!e.action.startsWith('Blocked:'))};
}
export const crmRecordName=r=>r.customer||r.company||r.person||r.name||r.title;
export function crmProfileData(s,u,record,kind='lead'){
 const data=crmData(s,u),account=kind==='customer'?data.accounts.find(a=>a.id===record.id):data.accounts.find(a=>a.id===record.customerId);
 const leads=kind==='customer'?data.leads.filter(l=>l.customerId===record.id):[record],enquiries=data.enquiries.filter(e=>kind==='customer'?e.customerId===record.id:e.leadId===record.id||e.id===record.enquiryId);
 const ids=new Set([...leads,...enquiries,...(account?[account]:[])].map(r=>r.id));
 const contacts=[...(account?.contacts||[]),...(kind==='lead'?(record.contacts||[]):[])];
 if(kind==='lead'&&record.contact&&!contacts.some(c=>c.name===record.contact&&c.phone===record.phone))contacts.unshift({id:record.id+':primary',name:record.contact,phone:record.phone,email:record.email,role:'Primary contact',primary:true});
 const activities=data.activities.filter(a=>ids.has(a.recordId)),history=data.history.filter(e=>ids.has(e.recordId));
 return {account,leads,enquiries,contacts,activities,history};
}
export function crmPending(data,today){
 const activities=data.activities.filter(a=>a.status!=='Done').map(a=>({...a,kind:'activity',recordId:a.recordId}));
 const reminders=data.leads.filter(l=>['New','Contacted','Qualified'].includes(l.stage)&&l.followUp&&!data.activities.some(a=>a.recordId===l.id&&a.due===l.followUp)).map(l=>({id:'followup:'+l.id,recordId:l.id,kind:'lead',title:l.crmStatus==='Call back later'?'Call customer back':'Lead follow-up',customer:l.customer,owner:l.owner,team:l.team,due:l.followUp,type:'Reminder',status:'Pending'}));
 return [...activities,...reminders].map(a=>({...a,filterStatus:a.due<today?'Overdue':a.due===today?'Due today':'Upcoming'})).sort((a,b)=>a.due.localeCompare(b.due));
}
const str=v=>String(v??'').trim(),validEmail=v=>!v||/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
const date=v=>/^\d{4}-\d{2}-\d{2}$/.test(v||'')&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
export function applyCRM(s,u,action,p,{can,log}){
 const deny=error=>({state:s,error});
 if(!['Admin','CRM Executive','CRM Manager'].includes(u.role)||!can(s,u,action==='crmImport'?'create':'edit'))return deny('CRM editing is disabled for this role.');
 const data=crmData(s,u),crm=ensureCRM(s),now=new Date().toISOString();
 const label=r=>({...r,customer:r.customer||r.company||r.person||r.name||r.title});
 const stamp=(action,r,detail='')=>log(s,u,action,label(r),detail);
 if(action==='crmAccountSave'){
  let account=data.accounts.find(a=>a.id===p.id);if(p.id&&!account)return deny('Account is outside your assigned records.');
  if(!str(p.name)||!['Individual','Company'].includes(p.onBehalf)||!validEmail(p.email))return deny('Account name, Individual/Company and a valid optional email are required.');
  const linkId=p.recordId||p.leadId,linked=linkId?[...data.leads,...data.enquiries].find(l=>l.id===linkId):null;if(linkId&&!linked)return deny('Select a lead or enquiry within your assigned records.');if(linked?.customerId&&linked.customerId!==account?.id)return deny('This record is already linked to an account. Open that account instead.');
  const tags=p.tags===undefined?account?.tags||[]:Array.isArray(p.tags)?p.tags:String(p.tags).split(',');if(tags.length>12||tags.some(tag=>!str(tag)||str(tag).length>40))return deny('Use up to 12 customer tags, each up to 40 characters.');
  if(!account){account={id:crypto.randomUUID(),team:linked?.team||u.team,crmOwner:linked?.owner||u.id,contacts:[],createdAt:now};s.sales.customers.unshift(account);}
  Object.assign(account,{name:str(p.name),onBehalf:p.onBehalf,phone:str(p.phone),email:str(p.email),address:str(p.address),segment:SEGMENTS.includes(p.segment)?p.segment:account.segment||'Potential customer',notes:str(p.notes),tags:[...new Set(tags.map(str))],businessCategory:str(p.businessCategory??account.businessCategory),billingAddress:str(p.billingAddress??account.billingAddress)});
  if(linked)linked.customerId=account.id;stamp('CRM account saved',account);return {state:s,id:account.id};
 }
 if(action==='crmContactSave'){
  const account=data.accounts.find(a=>a.id===p.accountId),lead=data.leads.find(l=>l.id===p.leadId);if(!account&&!lead)return deny('Select a customer or lead in your assigned records.');
  if(lead?.stage==='Handed off'||lead?.stage==='Lost')return deny('This lead is locked for CRM. Add the contact to its customer profile instead.');
  if(!str(p.name)||!validEmail(p.email))return deny('Contact name and a valid optional email are required.');
  const target=account||lead;let contact=(target.contacts||[]).find(c=>c.id===p.id);if(p.id&&!contact)return deny('Contact no longer exists on this customer or lead.');
  if(!contact){contact={id:crypto.randomUUID()};target.contacts??=[];target.contacts.push(contact);}
  Object.assign(contact,{name:str(p.name),role:str(p.role),phone:str(p.phone),email:str(p.email)});stamp('CRM contact saved',target,contact.name);return {state:s,id:contact.id};
 }
 if(action==='crmNeedsSave'){
  const lead=data.leads.find(l=>l.id===p.id);if(!lead||!['New','Contacted','Qualified'].includes(lead.stage))return deny('Select an open CRM lead within your assigned records.');
  if(p.value!==undefined&&(!Number.isFinite(Number(p.value))||Number(p.value)<0))return deny('Estimated value must be zero or more.');
  if(p.requiredDate&&!date(p.requiredDate))return deny('Enter a valid required completion date.');
  if(!str(p.notes))return deny('Record the service requirement before saving.');
  const selection=serviceValues(lead,p);
  for(const key of ['notes','potentialVolume','businessCategory','city','requiredDate','siteType','area','quantity'])if(p[key]!==undefined)lead[key]=str(p[key]);Object.assign(lead,selection);if(p.value!==undefined)lead.value=Number(p.value);stamp('Lead requirements updated',lead,lead.notes);return {state:s,id:lead.id};
 }
 if(action==='crmLeadStatus'){
  const lead=data.leads.find(l=>l.id===p.id);if(!lead||!['New','Contacted','Qualified'].includes(lead.stage))return deny('Select an open CRM lead within your assigned records.');
  if(!['New','Contacted','Call back later','Interested','Not reachable'].includes(p.crmStatus)||p.followUp&&!date(p.followUp))return deny('Choose a valid lead status and follow-up date.');
  lead.crmStatus=p.crmStatus;if(lead.stage!=='Qualified')lead.stage=p.crmStatus==='New'?'New':'Contacted';if(p.followUp!==undefined)lead.followUp=str(p.followUp);if(p.note)lead.notes=str(p.note);stamp('Lead status updated',lead,p.crmStatus);return {state:s,id:lead.id};
 }
 if(action==='crmActivitySave'||action==='crmActivityDone'){
  let activity=data.activities.find(a=>a.id===p.id);if(p.id&&!activity)return deny('Activity is outside your assigned records.');
  if(action==='crmActivityDone'){if(!activity)return deny('Select an existing activity.');activity.status=activity.status==='Done'?'Pending':'Done';activity.completedAt=activity.status==='Done'?now:null;stamp('CRM activity updated',activity,activity.status);return {state:s,id:activity.id};}
  const related=[...data.accounts,...data.leads,...data.enquiries].find(r=>r.id===p.recordId);
  if(!related||!str(p.title)||!CRM_ACTIVITY_TYPES.includes(p.type)||!date(p.due))return deny('Title, related customer record, activity type and valid date are required.');
  if(p.status!==undefined&&!['Pending','Done'].includes(p.status))return deny('Choose Pending or Done for this activity.');
  if(!activity){activity={id:crypto.randomUUID(),owner:related.crmOwner||related.owner||u.id,team:related.team,status:'Pending',createdAt:now,createdBy:u.id};crm.activities.unshift(activity);}
  Object.assign(activity,{title:str(p.title),recordId:related.id,customer:label(related).customer,type:p.type,due:p.due,notes:str(p.notes),status:p.status||activity.status});if(activity.status==='Done')activity.completedAt??=now;else activity.completedAt=null;stamp('CRM activity saved',activity,`${activity.type} / ${activity.due}`);return {state:s,id:activity.id};
 }
 if(action==='crmFeedbackSave'){
  let feedback=data.feedback.find(f=>f.id===p.id);if(p.id&&!feedback)return deny('Feedback is outside your assigned records.');
  const account=data.accounts.find(a=>a.id===p.accountId);if(!account||!str(p.title)||!str(p.notes)||!['Open','In progress','Resolved','Closed'].includes(p.status)||!['CRM','Sales','Operations','Dispatch','Accounts'].includes(p.department))return deny('Select an account, issue title, notes, responsible department and status.');
  if(!feedback){feedback={id:crypto.randomUUID(),owner:u.id,team:u.team,createdAt:now};crm.feedback.unshift(feedback);}
  Object.assign(feedback,{accountId:account.id,customer:account.name,title:str(p.title),notes:str(p.notes),status:p.status,department:p.department});stamp('Customer feedback updated',feedback,`${p.department} / ${p.status}`);return {state:s,id:feedback.id};
 }
 if(action==='crmSegment'){
  const account=data.accounts.find(a=>a.id===p.id);if(!account||!SEGMENTS.includes(p.segment))return deny('Select an account and a valid customer segment.');account.segment=p.segment;stamp('Customer segment updated',account,p.segment);return {state:s,id:account.id};
 }
 if(action==='crmImport'){
  if(!Array.isArray(p.rows)||!p.rows.length||p.rows.length>200)return deny('Import between 1 and 200 lead rows at a time.');
  for(const [index,row] of p.rows.entries())if(!str(row.customer)||!str(row.phone)||!str(row.address)||!str(row.source)||!['Individual','Company'].includes(row.onBehalf)||!validEmail(row.email)||row.followUp&&!date(row.followUp))return deny(`Row ${index+2}: customer, phone, address, source, Individual/Company and valid optional email/date are required.`);
  const key=r=>[str(r.customer).toLowerCase(),str(r.phone).replace(/\D/g,''),r.onBehalf].join('|'),known=new Set(data.leads.map(key));let imported=0,skipped=0;
  for(const row of p.rows){if(known.has(key(row))){skipped++;continue;}known.add(key(row));const lead={id:crypto.randomUUID(),owner:u.id,team:u.team,salesOwner:s.users.find(person=>person.active&&person.role==='Sales'&&person.team===u.team)?.id||'',stage:'New',deleted:false,quote:null,value:0,createdAt:now};for(const field of ['customer','onBehalf','contact','phone','email','address','source','service','serviceVariant','followUp','notes'])lead[field]=str(row[field]);lead.company=lead.onBehalf==='Company'?lead.customer:'';lead.leadType='OPPORTUNITY';s.leads.unshift(lead);imported++;}
  stamp('CRM leads imported',{name:'Lead import',team:u.team},`${imported} imported; ${skipped} exact duplicates skipped.`);return {state:s,imported,skipped};
 }
 return deny('Unknown CRM action.');
}

export const CSV_FIELDS=['customer','onBehalf','contact','phone','email','address','source','service','serviceVariant','followUp','notes'];
export function leadsCSV(leads){const escape=value=>'"'+String(value??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"';return [CSV_FIELDS.join(','),...leads.map(l=>CSV_FIELDS.map(key=>escape(l[key])).join(','))].join('\r\n');}
export function parseLeadCSV(input){
 const rows=[];let row=[],field='',quoted=false;const text=String(input).replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){field+='"';i++;}else quoted=!quoted;}else if(!quoted&&(c===','||c==='\n')){row.push(field);field='';if(c==='\n'){if(row.some(v=>v.trim()))rows.push(row);row=[];}}else if(c!=='\r'||quoted)field+=c;}
 if(quoted)return {error:'A quoted CSV value is not closed.'};row.push(field);if(row.some(v=>v.trim()))rows.push(row);
 const headers=rows.shift()?.map(str)||[];if(!['customer','onBehalf','phone','address','source'].every(key=>headers.includes(key)))return {error:'Use the template headers: customer, onBehalf, phone, address and source are required.'};
 if(new Set(headers).size!==headers.length||headers.some(key=>!CSV_FIELDS.includes(key)))return {error:'CSV contains duplicate or unsupported column headers.'};
 if(rows.length>200)return {error:'Import up to 200 rows at a time.'};if(rows.some(r=>r.length!==headers.length))return {error:'Each CSV row must have the same columns as its header.'};
 return {rows:rows.map(values=>Object.fromEntries(headers.map((key,index)=>[key,values[index].replace(/^'(?=\s*[=+@-])/,'')])))};
}
