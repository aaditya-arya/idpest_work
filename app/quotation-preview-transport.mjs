// A worker keeps PDF generation off the typing path. Some embedded browsers
// disallow workers; retain the same latest-draft queue with an async fallback.
export function createPreviewTransport({loadWorker,render,timers=globalThis,timeout=8000}) {
 let engine,initializing,pending,last,running=false,disposed=false,fallback=false,watchdog;
 const deadlines=new Set();
 const deadline=(promise,ms)=>{let timer;const limit=new Promise((_,reject)=>{timer=timers.setTimeout(()=>reject(Error('The PDF preview took too long. Please try again.')),ms);timer?.unref?.();deadlines.add(timer);});return Promise.race([promise,limit]).finally(()=>{timers.clearTimeout(timer);deadlines.delete(timer);});};
 const transport={
  onmessage:null,onerror:null,
  postMessage(request){if(disposed)return;last=request;pending=request;void drain();},
  terminate(){disposed=true;pending=null;timers.clearTimeout(watchdog);for(const timer of deadlines)timers.clearTimeout(timer);deadlines.clear();engine?.terminate();}
 };
 async function initialize(){
  try {
   const candidate=Promise.resolve().then(loadWorker);candidate.then(worker=>{if(disposed||fallback)worker.terminate();},()=>{});engine=await deadline(candidate,timeout);
   if(disposed){engine.terminate();return;}
   engine.onmessage=event=>{if(event.data.version===last?.version)timers.clearTimeout(watchdog);if(!disposed&&!fallback)transport.onmessage?.(event);};
   engine.onerror=event=>{
    event?.preventDefault?.();timers.clearTimeout(watchdog);engine?.terminate();engine=null;fallback=true;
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
     try{engine.postMessage(request);timers.clearTimeout(watchdog);watchdog=timers.setTimeout(()=>{if(!disposed&&engine){engine.onerror?.({preventDefault(){}});}},timeout);watchdog?.unref?.();continue;}
     catch{engine.terminate();engine=null;fallback=true;}
    }
    try {const result=await deadline(render(request.quote),12000);if(!disposed&&!pending)transport.onmessage?.({data:{...result,version:request.version}});}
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
 const {PDFDocument}=await import('pdf-lib');const pdf=await PDFDocument.load(bytes,{updateMetadata:false});
 return {bytes,sections,pages:pdf.getPageCount()};
}
