export const roles=['Admin','CRM Manager','CRM Executive','Sales Manager','Sales Executive','Viewer/Management'];
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const check=(ok,msg)=>{if(!ok)throw new Error(msg)};
export function visible(u,l){if(l.deleted)return u.role==='Admin';return ['Admin','CRM Manager','Viewer/Management'].includes(u.role)||(u.role==='CRM Executive'&&l.owner===u.id)||(l.stage==='Handed off'&&(u.role==='Sales Manager'||(u.role==='Sales Executive'&&l.salesOwner===u.id)))}
export function editable(u,l){return !l.deleted&&['New','Contacted'].includes(l.stage)&&(['Admin','CRM Manager'].includes(u.role)||(u.role==='CRM Executive'&&l.owner===u.id))}
export function transition(state,user,action,p){
 const s=structuredClone(state),now=new Date().toISOString(),is=(...r)=>r.includes(user.role);
 const reason=()=>check(typeof p.reason==='string'&&p.reason.trim().length>=5,'Enter a reason of at least 5 characters.');
 const validUser=(id,rs)=>s.users.some(u=>u.id===id&&u.active&&rs.includes(u.role));
 let l=s.leads.find(x=>x.id===p.id),target=p.id||'';
 if(action==='user'){
  check(is('Admin'),'Only Admin can manage users.');check(roles.includes(p.role)&&p.name?.trim(),'Name and role are required.');
  const loginId=String(p.staffId||'').trim().toLowerCase();
  check(/^[a-z0-9][a-z0-9._-]{2,39}$/.test(loginId),'Staff ID must be 3 to 40 letters, numbers, dots, underscores or hyphens.');
  let u=s.users.find(x=>x.id===p.id);check(!s.users.some(x=>x.staffId===loginId&&x.id!==p.id),'Staff ID already exists.');
  if(u?.role==='Admin'&&(p.role!=='Admin'||p.active===false))check(s.users.some(x=>x.id!==u.id&&x.role==='Admin'&&x.active),'Keep at least one active Admin.');
  if(!u){u={id:crypto.randomUUID()};s.users.push(u)}
  Object.assign(u,{name:p.name.trim(),email:String(p.email||'').trim().toLowerCase(),staffId:loginId,role:p.role,active:p.active!==false});target=u.id;
 }else if(action==='create'){
  check(is('Admin','CRM Manager','CRM Executive'),'Your role cannot create leads.');check(p.customer?.trim(),'Customer name is required.');
  l={id:crypto.randomUUID(),owner:user.id,salesOwner:'',stage:'New',createdAt:now,deleted:false,visit:'',visitNotes:'',quote:null};
  for(const k of ['customer','phone','service','address','notes','source','followUp'])l[k]=String(p[k]||'').trim();s.leads.push(l);target=l.id;
 }else{
  check(l&&visible(user,l),'Record is not available.');check(!l.deleted||action==='restore','This record is archived.');
  if(action==='edit'){
   check(editable(user,l),'This lead is locked or belongs to another executive.');check(p.customer?.trim(),'Customer name is required.');
   for(const k of ['customer','phone','service','address','notes','source','followUp'])l[k]=String(p[k]||'').trim();
   check(['New','Contacted'].includes(p.stage),'Use the validated handoff action.');l.stage=p.stage;
  }else if(action==='qualify'){
   check(editable(user,l),'Only the CRM owner or manager can qualify an open lead.');for(const k of ['customer','phone','service','address','notes'])check(l[k]?.trim(),`Required before qualification: ${k}.`);
   check(validUser(p.salesOwner,['Sales Executive','Sales Manager']),'Assign an active salesperson.');l.salesOwner=p.salesOwner;l.stage='Qualified';
  }else if(action==='handoff'){
   check(is('Admin','CRM Manager')||(is('CRM Executive')&&l.owner===user.id),'Cannot hand off this lead.');check(l.stage==='Qualified','Qualify the lead first.');check(validUser(l.salesOwner,['Sales Executive','Sales Manager']),'Assigned salesperson is no longer active.');l.stage='Handed off';l.handedOffAt=now;
  }else if(action==='reopen'){
   check(is('CRM Manager','Admin'),'A CRM Manager or Admin must reopen the lead.');reason();check(['Qualified','Handed off','Lost'].includes(l.stage),'Lead is already open.');check(l.quote?.status!=='Accepted','Reverse the approved quotation first.');l.stage='Contacted';l.quote=null;l.visit='';l.visitNotes='';l.salesOwner='';
  }else if(action==='lost'){
   check(editable(user,l),'Only an editable lead can be marked lost.');reason();l.stage='Lost';l.lostReason=p.reason;
  }else if(action==='assign'){
   const sales=p.kind==='sales';check(is('Admin')||(sales?is('Sales Manager'):is('CRM Manager')),'Reassignment is restricted to department managers.');reason();check(validUser(p.owner,sales?['Sales Executive','Sales Manager']:['CRM Executive','CRM Manager','Admin']),'Select an active department owner.');l[sales?'salesOwner':'owner']=p.owner;
  }else if(action==='archive'||action==='restore'){
   check(is('Admin'),'Only Admin can archive or restore.');reason();l.deleted=action==='archive';
  }else{
   check(is('Sales Executive','Sales Manager')&&l.stage==='Handed off','Only assigned Sales staff can manage quotations.');
   if(action==='visit'){l.visit=String(p.visit||'');l.visitNotes=String(p.visitNotes||'');}
   else if(action==='quote'){
    check(!l.quote||!['Accepted','Sent'].includes(l.quote.status),'Reopen the quote before editing.');const amount=Number(p.amount),discount=Number(p.discount);
    check(Number.isFinite(amount)&&amount>0&&Number.isFinite(discount)&&discount>=0&&discount<=100,'Enter a positive amount and discount from 0 to 100.');check(/^\d{4}-\d{2}-\d{2}$/.test(p.expiry||'')&&p.expiry>=today(),'Set an expiry date today or later.');check(p.scope?.trim(),'Quotation scope is required.');
    l.quote={amount,discount,expiry:p.expiry,scope:p.scope,status:discount>s.discountLimit?'Approval required':'Draft',createdAt:now};
   }else if(action==='discount'){check(is('Sales Manager')&&l.quote?.status==='Approval required','A Sales Manager must approve this discount.');l.quote.status='Draft';l.quote.approvedBy=user.id;}
   else if(action==='send'){check(l.quote?.status==='Draft','Save a quote and obtain discount approval first.');check(l.quote.expiry>=today(),'Quote has expired.');l.quote.status='Sent';}
   else if(action==='accept'){check(l.quote?.status==='Sent','Only a sent quotation can be approved.');check(l.quote.expiry>=today(),'Quote has expired.');reason();l.quote.status='Accepted';l.quote.acceptedAt=now;l.quote.evidence=p.reason;l.jobStatus='Awaiting operations';}
   else if(action==='quoteReopen'){check(is('Sales Manager'),'A Sales Manager must reverse a quote.');check(l.quote,'No quotation exists.');reason();l.quote.status=l.quote.discount>s.discountLimit?'Approval required':'Draft';l.jobStatus=null;}
   else throw new Error('Unknown action.');
  }
 }
 s.audit.unshift({id:crypto.randomUUID(),at:now,actor:user.name,actorId:user.id,action,target,reason:p.reason||'',before:state.leads.find(x=>x.id===target)||state.users.find(x=>x.id===target)||null,after:s.leads.find(x=>x.id===target)||s.users.find(x=>x.id===target)||null});return s;
}
