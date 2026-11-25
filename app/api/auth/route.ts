import {env} from 'cloudflare:workers';
import {assertOrigin,context,cookieToken,initialize,json,newSession,readWorkspace,sessionCookie} from '../../auth';
import {digest,hashPassword,staffId,verifyPassword} from '../../password.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){try{
 assertOrigin(request);const p:any=await request.json(),db=env.DB!;
 if(p.action==='logout'){await db.prepare('DELETE FROM sessions WHERE token_hash=?').bind(digest(cookieToken(request))).run();return json({ok:true},200,sessionCookie(request,'',0));}
 if(p.action==='password'){
  const c=await context(request),cred=await db.prepare('SELECT password_hash FROM credentials WHERE user_id=?').bind(c.user.id).first<{password_hash:string}>();
  if(!verifyPassword(p.currentPassword,cred?.password_hash))return json({error:'Current password is incorrect.'},400);
  const hash=hashPassword(p.password,c.staffId==='admin'&&c.user.role==='Admin');if(verifyPassword(p.password,cred?.password_hash))return json({error:'Choose a different password.'},400);
  await db.batch([db.prepare('UPDATE credentials SET password_hash=?,must_change=0 WHERE user_id=?').bind(hash,c.user.id),db.prepare('DELETE FROM sessions WHERE user_id=?').bind(c.user.id)]);
  const raw=await newSession(c.user.id);return json({ok:true},200,sessionCookie(request,raw));
 }
 if(p.action!=='login')return json({error:'Unknown action.'},400);
 const id=staffId(p.staffId);if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(id)||typeof p.password!=='string'||p.password.length>128)return json({error:'Staff ID or password is incorrect.'},401);
 const key=digest(`${request.headers.get('cf-connecting-ip')||'local'}:${id}`),now=Date.now();
 await db.prepare('INSERT INTO login_attempts (key,attempts,reset_at) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET attempts=CASE WHEN reset_at<=? THEN 1 ELSE attempts+1 END, reset_at=CASE WHEN reset_at<=? THEN excluded.reset_at ELSE reset_at END').bind(key,now+900000,now,now).run();
 const attempts=await db.prepare('SELECT attempts FROM login_attempts WHERE key=?').bind(key).first<{attempts:number}>();if(attempts!.attempts>10)return json({error:'Too many attempts. Try again in 15 minutes.'},429);
 const count=await db.prepare('SELECT COUNT(*) AS count FROM credentials').first<{count:number}>();if(!count?.count)await initialize();
 const cred=await db.prepare('SELECT user_id,password_hash FROM credentials WHERE staff_id=?').bind(id).first<{user_id:string,password_hash:string}>();
 const valid=verifyPassword(p.password,cred?.password_hash||env.INITIAL_ADMIN_PASSWORD_HASH),c=await readWorkspace();
 if(!valid||!cred||!c.state.users.some((u:any)=>u.id===cred.user_id&&u.active))return json({error:'Staff ID or password is incorrect.'},401);
 await db.prepare('DELETE FROM login_attempts WHERE key=?').bind(key).run();const raw=await newSession(cred.user_id);return json({ok:true},200,sessionCookie(request,raw));
 }catch(e:any){return json({error:e.message},400);}}
