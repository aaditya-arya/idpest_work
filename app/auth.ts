import { env } from 'cloudflare:workers';
import { digest,hashPassword,staffId,token } from './password.mjs';
export const COOKIE='idpest_session';
export function assertOrigin(request:Request){if(request.headers.get('origin')!==new URL(request.url).origin)throw new Error('Invalid origin.');}
export function cookieToken(request:Request){return request.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(COOKIE+'='))?.slice(COOKIE.length+1)||'';}
export function sessionCookie(request:Request,value:string,maxAge=28800){return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${new URL(request.url).protocol==='https:'?'; Secure':''}`;}
export function json(data:any,status=200,cookie?:string){return Response.json(data,{status,headers:{'Cache-Control':'no-store',...(cookie?{'Set-Cookie':cookie}:{})}});}
export async function readWorkspace(){const db=env.DB!;const row=await db.prepare('SELECT data,version FROM workspace WHERE id=?').bind('main').first<{data:string,version:number}>();return {db,state:row?JSON.parse(row.data):null,version:row?.version||0};}
export async function initialize(){
 const db=env.DB!,bootstrap=env.INITIAL_ADMIN_PASSWORD_HASH;if(!bootstrap)throw new Error('Administrator setup is not configured.');
 const initial={users:[{id:crypto.randomUUID(),name:'Administrator',email:'',staffId:'admin',role:'Admin',active:true}],leads:[],audit:[],discountLimit:10};
 await db.prepare('INSERT OR IGNORE INTO workspace (id,data,version) VALUES (?,?,0)').bind('main',JSON.stringify(initial)).run();
 const c=await readWorkspace(),admin=c.state.users.find((u:any)=>u.active&&u.role==='Admin');if(!admin)throw new Error('No active administrator.');
 admin.staffId='admin';
 await db.batch([db.prepare('INSERT OR IGNORE INTO credentials (user_id,staff_id,password_hash,must_change) VALUES (?,?,?,1)').bind(admin.id,'admin',bootstrap),db.prepare('UPDATE workspace SET data=?,version=version+1 WHERE id=? AND version=?').bind(JSON.stringify(c.state),'main',c.version)]);
}
export async function context(request:Request){
 const raw=cookieToken(request);if(!/^[a-f0-9]{64}$/.test(raw))throw new Error('Sign in required.');
 const c=await readWorkspace();
 const session=await c.db.prepare('SELECT s.user_id,c.must_change,c.staff_id FROM sessions s JOIN credentials c ON c.user_id=s.user_id WHERE s.token_hash=? AND s.expires>?').bind(digest(raw),Date.now()).first<{user_id:string,must_change:number,staff_id:string}>();
 const user=c.state?.users.find((u:any)=>u.id===session?.user_id&&u.active);if(!session||!user)throw new Error('Sign in required.');
 return {...c,user,mustChange:!!session.must_change,staffId:session.staff_id};
}
export async function newSession(userId:string){const raw=token(),db=env.DB!;await db.batch([db.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()),db.prepare('INSERT INTO sessions (token_hash,user_id,expires) VALUES (?,?,?)').bind(digest(raw),userId,Date.now()+28800000)]);return raw;}
export async function credentialChange(userId:string,id:string,password:string){
 const db=env.DB!,normalized=staffId(id);if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(normalized))throw new Error('Staff ID must be 3 to 40 letters, numbers, dots, underscores or hyphens.');
 const existing=await db.prepare('SELECT user_id FROM credentials WHERE staff_id=?').bind(normalized).first<{user_id:string}>();if(existing&&existing.user_id!==userId)throw new Error('Staff ID already exists.');
 const hash=hashPassword(password);return {id:normalized,hash};
}
