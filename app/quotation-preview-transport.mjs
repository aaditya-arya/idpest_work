// A worker keeps PDF generation off the typing path. Some embedded browsers
// disallow workers; retain the same latest-draft queue with an async fallback.
export function createPreviewTransport({loadWorker,render}) {
 let engine,initializing,pending,last,running=false,disposed=false,fallback=false;
 const transport={
  onmessage:null,onerror:null,
  postMessage(request){if(disposed)return;last=request;pending=request;void drain();},
  terminate(){disposed=true;pending=null;engine?.terminate();}
 };
 async function initialize(){
  try {
   engine=await loadWorker();
   if(disposed){engine.terminate();return;}
   engine.onmessage=event=>{if(!disposed)transport.onmessage?.(event);};
   engine.onerror=event=>{
    event?.preventDefault?.();engine?.terminate();engine=null;fallback=true;
    if(!disposed){pending=last;void drain();}
   };
  } catch {fallback=true;}
 }
 async function drain(){
  if(running||disposed)return;running=true;
  try {
   initializing??=initialize();await initializing;
   while(pending&&!disposed){
    const request=pending;pending=null;
    if(engine&&!fallback){
     try{engine.postMessage(request);continue;}
     catch{engine.terminate();engine=null;fallback=true;}
    }
    try {const result=await render(request.quote);if(!disposed&&!pending)transport.onmessage?.({data:{...result,version:request.version}});}
    catch(error){if(!disposed&&!pending)transport.onmessage?.({data:{version:request.version,error:error.message||'Unable to prepare the PDF preview.'}});}
   }
  } finally {running=false;}
 }
 return transport;
}

export async function renderPreview(quote){
 const {createPestQuotationPDF,createFumigationQuotationPDF}=await import('./pest-quotation-pdf.mjs');
 const sections={},render=quote.pest?createPestQuotationPDF:createFumigationQuotationPDF;
 const bytes=await render({quote,preview:true,onSection:(name,page)=>{sections[name]=page;}});
 return {bytes,sections};
}
