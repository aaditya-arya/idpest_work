'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,ExternalLink,FileText,RefreshCw} from 'lucide-react';
import {createQuotationPreviewClient} from '../quotation-preview.mjs';
import {createPreviewTransport,renderPreview} from '../quotation-preview-transport.mjs';

export default function LiveQuotationPreview({quote,step}){
 const fingerprint=JSON.stringify(quote),snapshot=useMemo(()=>JSON.parse(fingerprint),[fingerprint]),client=useRef(null),urls=useRef(new Set());
 const [status,setStatus]=useState('preparing'),[error,setError]=useState(''),[paging,setPaging]=useState(null),[document,setDocument]=useState(null),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const worker=createPreviewTransport({loadWorker:async()=>{if(typeof window.Worker!=='function')throw Error('Worker unavailable');const {createPreviewWorker}=await import('../quotation-preview-runtime.mjs');return createPreviewWorker();},render:renderPreview});
  const previewClient=createQuotationPreviewClient({worker,onPending:()=>{setStatus('updating');setError('');},onError:message=>{setError(message);setStatus('error');},onResult:result=>{
   const url=URL.createObjectURL(new Blob([result.bytes],{type:'application/pdf'}));urls.current.add(url);
   const pages=result.pages||Math.max(1,...Object.values(result.sections||{}).map(index=>index+1));
   setDocument({url,pages,sections:result.sections||{}});setStatus('ready');setError('');
  }});client.current=previewClient;
  const allocated=urls.current;
  return()=>{previewClient.dispose();for(const url of allocated)URL.revokeObjectURL(url);allocated.clear();};
 },[retry]);
 useEffect(()=>{client.current?.update(snapshot);},[snapshot,retry]);
 useEffect(()=>{if(!document)return;for(const url of urls.current)if(url!==document.url){URL.revokeObjectURL(url);urls.current.delete(url);}},[document]);
 const pages=document?.pages||0,page=Math.min(Math.max(0,paging?.url===document?.url&&paging?.step===step?paging.page:document?.sections[step]??0),Math.max(0,pages-1));
 const turn=direction=>setPaging({url:document.url,step,page:page+direction});
 return <aside className="quote-live-preview" aria-label="Live quotation PDF"><header><div><FileText size={18}/><strong>Live PDF preview</strong></div><span className={'quote-preview-status '+status} role="status">{status==='ready'?'Up to date':status==='error'?'Preview unavailable':'Updating...'}</span></header><div className="quote-preview-page-tools"><span>Draft preview</span><div><button type="button" aria-label="Previous PDF page" disabled={!pages||page===0||status!=='ready'} onClick={()=>turn(-1)}><ChevronLeft size={16}/></button><span>{pages?`${page+1} / ${pages}`:'--'}</span><button type="button" aria-label="Next PDF page" disabled={!pages||page===pages-1||status!=='ready'} onClick={()=>turn(1)}><ChevronRight size={16}/></button>{document&&<a href={document.url} target="_blank" rel="noopener noreferrer" aria-label="Open live PDF in a new tab"><ExternalLink size={15}/></a>}</div></div><div className="quote-preview-paper-scroll" aria-busy={status==='updating'||status==='preparing'}>{error&&<div className="quote-preview-error"><p>{error}</p><button type="button" onClick={()=>setRetry(value=>value+1)}><RefreshCw size={16}/>Try again</button></div>}{document?<iframe className="quote-native-pdf" key={document.url+'-'+page} title="Quotation PDF preview" src={`${document.url}#page=${page+1}&toolbar=0&navpanes=0&zoom=page-width`}/>:!error&&<div className="quote-preview-placeholder"><FileText size={34}/><p>Preparing your quotation...</p></div>}</div><p className="quote-preview-footnote">The company PDF updates as you type.</p></aside>;
}
