import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
export function hashPassword(password,allowAdminPassword=false){
 if(typeof password!=='string'||(!(allowAdminPassword&&password==='admin')&&password.length<12)||password.length>128)throw new Error('Use a password of 12 to 128 characters.');
 const salt=randomBytes(16).toString('hex');
 return `scrypt:${salt}:${scryptSync(password,salt,64,{N:16384,r:8,p:1}).toString('hex')}`;
}
export function verifyPassword(password,stored){
 if(typeof password!=='string'||password.length>128)return false;
 const [algorithm,salt,hash]=String(stored).split(':');if(algorithm!=='scrypt'||!salt||!hash)return false;
 const expected=Buffer.from(hash,'hex'),actual=scryptSync(password,salt,64,{N:16384,r:8,p:1});
 return expected.length===actual.length&&timingSafeEqual(expected,actual);
}
export const token=()=>randomBytes(32).toString('hex');
export const digest=value=>createHash('sha256').update(value).digest('hex');
export const staffId=value=>String(value||'').trim().toLowerCase();
