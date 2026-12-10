'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,ExternalLink,FileText,RefreshCw} from 'lucide-react';
import {createQuotationPreviewClient} from '../quotation-preview.mjs';
import {createPreviewTransport,renderPreview} from '../quotation-preview-transport.mjs';

export default function LiveQuotationPreview({quote,step}){
 const fingerprint=JSON.stringify(quote),snapshot=useMemo(()=>JSON.parse(fingerprint),[fingerprint]);
 const client=useRef(null),documentRef=useRef(null),sections=useRef({}),pageRef=useRef(0),sectionRef=useRef(step),display=useRef(null),renderTask=useRef(null),renderSerial=useRef(0),loadTask=useRef(null),blob=useRef(null),mounted=useRef(false);
 const [status,setStatus]=useState('preparing'),[error,setError]=useState(''),[page,setPage]=useState(0),[pages,setPages]=useState(0),[pdfURL,setPDFURL]=useState(''),[retry,setRetry]=useState(0);
 async function paint(doc,index,version){
  const serial=++renderSerial.current;renderTask.current?.cancel();
  try{const sheet=await doc.getPage(index+1),viewport=sheet.getViewport({scale:1.4}),canvas=document.createElement('canvas');canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);canvas.setAttribute('role','img');canvas.setAttribute('aria-label',`Quotation PDF, page ${index+1}`);
   if(!mounted.current||documentRef.current?.pdf!==doc||serial!==renderSerial.current||!client.current?.isCurrent(version))return;
   const task=sheet.render({canvas,viewport});renderTask.current=task;await task.promise;
   if(!mounted.current||documentRef.current?.pdf!==doc||serial!==renderSerial.current||!client.current?.isCurrent(version))return;
   display.current?.replaceChildren(canvas);pageRef.current=index;setPage(index);setPages(doc.numPages);setStatus('ready');
  }catch(reason){if(reason.name!=='RenderingCancelledException'&&mounted.current&&documentRef.current?.pdf===doc&&client.current?.isCurrent(version)&&serial===renderSerial.current){setError('This page could not be displayed. Try the preview again.');setStatus('error');}}
 }
 const paintRef=useRef(paint);useEffect(()=>{paintRef.current=paint;});
 useEffect(()=>{
  mounted.current=true;
  const worker=createPreviewTransport({loadWorker:async()=>{
   if(typeof window.Worker!=='function')throw new Error('Worker unavailable');
   const {createPreviewWorker}=await import('../quotation-preview-runtime.mjs');return createPreviewWorker();
  },render:renderPreview});
  const previewClient=createQuotationPreviewClient({worker,onPending:()=>{setStatus('updating');setError('');},onError:message=>{setError(message);setStatus('error');},onResult:async result=>{
   let next;
   try{
    const {loadQuotationPDF}=await import('../pdf-canvas.mjs');if(!previewClient.isCurrent(result.version))return;
    const bytes=result.bytes.slice(),task=loadQuotationPDF(result.bytes);loadTask.current=task;next=await task.promise;
    if(!previewClient.isCurrent(result.version)){await next.destroy();return;}
    renderTask.current?.cancel();const previous=documentRef.current;previous?.pdf.destroy();documentRef.current={pdf:next,version:result.version};sections.current=result.sections;
    const target=Math.min(result.sections[sectionRef.current]??pageRef.current,next.numPages-1);
    await paintRef.current(next,target,result.version);
    if(!previewClient.isCurrent(result.version))return;
    if(blob.current)URL.revokeObjectURL(blob.current);blob.current=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));setPDFURL(blob.current);
   }catch(reason){next?.destroy();if(previewClient.isCurrent(result.version)){setError(reason.message||'Unable to load PDF preview.');setStatus('error');}}
  }});
  client.current=previewClient;
  return()=>{mounted.current=false;previewClient.dispose();renderTask.current?.cancel();loadTask.current?.destroy();documentRef.current?.pdf.destroy();documentRef.current=null;if(blob.current)URL.revokeObjectURL(blob.current);blob.current=null;};
 },[retry]);
 useEffect(()=>{client.current?.update(snapshot);},[snapshot,retry]);
 useEffect(()=>{sectionRef.current=step;const current=documentRef.current;if(current&&client.current?.isCurrent(current.version)){const index=Math.min(sections.current[step]??0,current.pdf.numPages-1);paintRef.current(current.pdf,index,current.version);}},[step]);
 const turn=direction=>{const current=documentRef.current;if(!current||!client.current?.isCurrent(current.version))return;paintRef.current(current.pdf,Math.max(0,Math.min(current.pdf.numPages-1,pageRef.current+direction)),current.version);};
 return <aside className="quote-live-preview" aria-label="Live quotation PDF"><header><div><FileText size={18}/><strong>Live PDF preview</strong></div><span className={'quote-preview-status '+status} role="status">{status==='ready'?'Up to date':status==='error'?'Preview unavailable':'Updating...'}</span></header><div className="quote-preview-page-tools"><span>Draft preview</span><div><button type="button" aria-label="Previous PDF page" disabled={!pages||page===0||status!=='ready'} onClick={()=>turn(-1)}><ChevronLeft size={16}/></button><span>{pages?`${page+1} / ${pages}`:'—'}</span><button type="button" aria-label="Next PDF page" disabled={!pages||page===pages-1||status!=='ready'} onClick={()=>turn(1)}><ChevronRight size={16}/></button>{pdfURL&&<a href={pdfURL} target="_blank" rel="noopener noreferrer" aria-label="Open live PDF in a new tab"><ExternalLink size={15}/></a>}</div></div><div className="quote-preview-paper-scroll" aria-busy={status==='updating'||status==='preparing'}>{error&&<div className="quote-preview-error"><p>{error}</p>{typeof window!=='undefined'&&typeof window.Worker==='function'&&<button type="button" onClick={()=>setRetry(value=>value+1)}><RefreshCw size={16}/>Try again</button>}</div>}<div className="quote-pdf-canvas" ref={display}/>{!pages&&!error&&<div className="quote-preview-placeholder"><FileText size={34}/><p>Preparing your quotation...</p></div>}</div><p className="quote-preview-footnote">Changes appear automatically. Blank fields remain unfinished in this draft.</p></aside>;
}
