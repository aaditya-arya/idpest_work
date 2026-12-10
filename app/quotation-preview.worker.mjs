import {renderPreview} from './quotation-preview-transport.mjs';

// One generation at a time. While it runs, retain only the newest pending draft.
let pending,running=false;
self.onmessage=event=>{pending=event.data;if(!running)drain();};
async function drain(){
 running=true;
 while(pending){const request=pending;pending=null;
  try{const result=await renderPreview(request.quote);if(!pending)self.postMessage({...result,version:request.version},[result.bytes.buffer]);}
  catch(error){if(!pending)self.postMessage({version:request.version,error:error.message||'Unable to prepare PDF preview.'});}
 }
 running=false;
}
