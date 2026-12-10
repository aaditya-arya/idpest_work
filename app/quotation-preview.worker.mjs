import {createPestQuotationPDF,createFumigationQuotationPDF} from './pest-quotation-pdf.mjs';

// One generation at a time. While it runs, retain only the newest pending draft.
let pending,running=false;
self.onmessage=event=>{pending=event.data;if(!running)drain();};
async function drain(){
 running=true;
 while(pending){const request=pending;pending=null;const sections={};
  try{const render=request.quote.pest?createPestQuotationPDF:createFumigationQuotationPDF,bytes=await render({quote:request.quote,preview:true,onSection:(name,page)=>{sections[name]=page;}});if(!pending)self.postMessage({version:request.version,bytes,sections},[bytes.buffer]);}
  catch(error){if(!pending)self.postMessage({version:request.version,error:error.message||'Unable to prepare PDF preview.'});}
 }
 running=false;
}
