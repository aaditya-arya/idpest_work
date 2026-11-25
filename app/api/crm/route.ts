import {context,assertOrigin,json,credentialChange} from '../../auth';
import {transition,visible} from '../../domain.mjs';
export const dynamic='force-dynamic';
function result(state:any,user:any,version:number,id:string){
 const {authId,...safeUser}=user;
 const leads=state.leads.filter((l:any)=>visible(user,l)),ids=new Set(leads.map((l:any)=>l.id));
 return {user:{...safeUser,staffId:id},leads,version,discountLimit:state.discountLimit,users:state.users.map((u:any)=>({id:u.id,name:u.name,role:u.role,active:u.active,...(user.role==='Admin'?{email:u.email,staffId:u.staffId||''}:{})})),audit:state.audit.filter((a:any)=>user.role==='Admin'||ids.has(a.target)).map(({before,after,...a}:any)=>a)};
}
export async function GET(request:Request){try{const c=await context(request);if(c.mustChange)return json({mustChange:true,error:'Change your temporary password to continue.'},403);return json(result(c.state,c.user,c.version,c.staffId));}catch{return json({error:'Sign in required.'},401);}}
export async function POST(request:Request){try{
 assertOrigin(request);const {action,payload,version}=await request.json() as any,c=await context(request);
 if(c.mustChange)return json({mustChange:true,error:'Change your temporary password to continue.'},403);
 if(version!==c.version)return json({error:'Records changed. Refresh and try again.'},409);
 let change:any=null,p={...payload};
 if(action==='user'){
  if(c.user.role!=='Admin')return json({error:'Only Admin can manage users.'},403);
  const existing=c.state.users.find((u:any)=>u.id===p.id);
  if(!existing&&!p.password)return json({error:'Set a temporary password for the new member.'},400);
  if(existing&&!existing.staffId&&!p.password)return json({error:'Set a temporary password to activate staff login.'},400);
  if(p.password)change=await credentialChange(existing?.id||'',p.staffId,p.password);
  else if(p.staffId!==existing.staffId)return json({error:'Set a new temporary password when changing staff ID.'},400);
 }
 delete p.password;
 const next=transition(c.state,c.user,action,p),event=next.audit[0],statements=[c.db.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(next),'main',c.version)];
 if(change){
  const uid=event.target;
  statements.push(c.db.prepare("INSERT INTO credentials (user_id,staff_id,password_hash,must_change) SELECT ?,?,?,1 WHERE EXISTS(SELECT 1 FROM workspace WHERE id='main' AND json_extract(data,'$.audit[0].id')=?) ON CONFLICT(user_id) DO UPDATE SET staff_id=excluded.staff_id,password_hash=excluded.password_hash,must_change=1").bind(uid,change.id,change.hash,event.id));
 }
 if(action==='user')statements.push(c.db.prepare("DELETE FROM sessions WHERE user_id=? AND EXISTS(SELECT 1 FROM workspace WHERE id='main' AND json_extract(data,'$.audit[0].id')=?)").bind(event.target,event.id));
 const saved=await c.db.batch(statements);if(!saved[0].meta.changes)return json({error:'Records changed. Refresh and try again.'},409);
 const updated=next.users.find((u:any)=>u.id===c.user.id);return json(result(next,updated,c.version+1,updated.staffId||c.staffId));
 }catch(e:any){return json({error:e.message?.includes('UNIQUE')?'Staff ID already exists.':e.message},400);}}
