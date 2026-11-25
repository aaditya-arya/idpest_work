import { env } from 'cloudflare:workers';
import { getChatGPTUser } from '../../chatgpt-auth';
import { transition,visible } from '../../domain.mjs';
export const dynamic='force-dynamic';
async function context(){
 const identity=await getChatGPTUser();if(!identity)throw new Error('Sign in required.');const db=env.DB!;
 const initial={users:[{id:crypto.randomUUID(),authId:identity.userId,email:identity.email.toLowerCase(),name:identity.displayName,role:'Admin',active:true}],leads:[],audit:[],discountLimit:10};
 await db.prepare('INSERT OR IGNORE INTO workspace (id,data,version) VALUES (?,?,0)').bind('main',JSON.stringify(initial)).run();
 const row=await db.prepare('SELECT data,version FROM workspace WHERE id=?').bind('main').first<{data:string,version:number}>();const state=JSON.parse(row!.data);
 const user=state.users.find((u:any)=>u.active&&(u.authId===identity.userId||(!u.authId&&u.email===identity.email.toLowerCase())));
 if(!user)throw new Error('Your account has not been granted workspace access. Contact your Admin.');if(!user.authId)user.authId=identity.userId;
 return {db,state,user,version:row!.version};
}
function result(state:any,user:any,version:number){const leads=state.leads.filter((l:any)=>visible(user,l)),ids=new Set(leads.map((l:any)=>l.id));return {user,leads,version,discountLimit:state.discountLimit,users:state.users.map((u:any)=>({id:u.id,name:u.name,role:u.role,active:u.active,...(user.role==='Admin'?{email:u.email}:{})})),audit:state.audit.filter((a:any)=>user.role==='Admin'||ids.has(a.target)).map(({before,after,...a}:any)=>a)}}
export async function GET(){try{const c=await context();return Response.json(result(c.state,c.user,c.version));}catch(e:any){return Response.json({error:e.message},{status:403});}}
export async function POST(request:Request){try{
 if(request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'Invalid origin.'},{status:403});
 const {action,payload,version}=await request.json() as any,c=await context();if(version!==c.version)return Response.json({error:'Records changed. Refresh and try again.'},{status:409});
 const next=transition(c.state,c.user,action,payload||{});const saved=await c.db.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(next),'main',c.version).run();
 if(!saved.meta.changes)return Response.json({error:'Records changed. Refresh and try again.'},{status:409});return Response.json(result(next,next.users.find((u:any)=>u.id===c.user.id),c.version+1));
 }catch(e:any){return Response.json({error:e.message},{status:400});}}

