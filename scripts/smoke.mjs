const base='http://127.0.0.1:5188';
const sign=await fetch(base+'/signin-with-chatgpt?return_to=/',{redirect:'manual'});
const cookie=sign.headers.getSetCookie().map(x=>x.split(';')[0]).join('; ');
const headers={cookie,origin:base,'Content-Type':'application/json'};
const get=await fetch(base+'/api/crm',{headers});let state=await get.json();
if(!get.ok)throw Error(JSON.stringify(state));
const response=await fetch(base+'/api/crm',{method:'POST',headers,body:JSON.stringify({action:'create',payload:{customer:'Local QA record'},version:state.version})});
const created=await response.json();if(!response.ok)throw Error(JSON.stringify(created));
const conflict=await fetch(base+'/api/crm',{method:'POST',headers,body:JSON.stringify({action:'create',payload:{customer:'Should fail'},version:state.version})});
if(conflict.status!==409)throw Error('Stale update was not rejected');
const noauth=await fetch(base+'/api/crm');if(noauth.status!==403)throw Error('Anonymous request was not rejected');
const wrongOrigin=await fetch(base+'/api/crm',{method:'POST',headers:{...headers,origin:'https://untrusted.example'},body:'{}'});if(wrongOrigin.status!==403)throw Error('Origin check failed');
const id=created.leads.at(-1).id;
const invalid=await fetch(base+'/api/crm',{method:'POST',headers,body:JSON.stringify({action:'qualify',payload:{id},version:created.version})});if(invalid.status!==400)throw Error('Incomplete lead qualified');
console.log('HTTP checks passed: signed-in access, persisted create, conflict protection, anonymous denial, origin denial, mandatory fields. Local QA records are not deployed.');

