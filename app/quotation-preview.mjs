import {pestSubtotal} from './pest-quotation.mjs';
import {quotationTotals} from './fumigation-quotation.mjs';

const number=value=>Number.isFinite(Number(value))&&Number(value)>=0?Number(value):0;
// Live previews may contain incomplete fields. They never become saved/exported
// proposals: the download and save paths still run the strict validators.
export function quotationPreviewDraft(input){
 const quote=structuredClone(input);
 quote.discount=Math.min(100,number(quote.discount));quote.extraCharges=number(quote.extraCharges);quote.advance=Math.min(100,number(quote.advance));quote.taxPercent=quote.taxPercent==null||quote.taxPercent===''?null:Math.min(100,number(quote.taxPercent));
 if(quote.pest){const draft=quote.pest;
  draft.customer=draft.customer||'Customer name';draft.officeAddress=draft.officeAddress||'Office / billing address';draft.serviceAddress=draft.serviceAddress||'Service location';draft.subject=draft.subject||'Pest control quotation';
  draft.treatments=draft.treatments.map(line=>({...line,service:line.service||'Service type',charge:number(line.charge),otherCharge:number(line.otherCharge),rate:line.rate===''?'':number(line.rate),quantity:number(line.quantity)}));
  draft.extras=draft.extras.map(line=>({...line,description:line.description||'Additional item',rate:number(line.rate),quantity:number(line.quantity)}));
  draft.includeSignature=!!draft.includeSignature&&draft.signatory?.trim().toLowerCase()==='dushyant tyagi';quote.amount=pestSubtotal(draft);
 }else if(quote.fumigation){for(const key of ['lines','packingLines'])quote.fumigation[key]=quote.fumigation[key].map(line=>({...line,rate:line.rate===''?'':number(line.rate),quantity:number(line.quantity)}));quote.amount=quotationTotals(quote.fumigation).subtotal;}
 return quote;
}

// Debounce at the caller and ignore stale worker results, even if an old PDF
// completes after the user has changed format or entered a newer value.
export function createQuotationPreviewClient({worker,onResult,onError,onPending=()=>{},delay=180,timers=globalThis}){
 let version=0,timer,disposed=false,previousFormat;const requests=new Map(),cache=new Map();
 const deliver=data=>{try{Promise.resolve(onResult(data)).catch(error=>{if(!disposed&&data.version===version)onError(error.message||'Unable to display the quotation.');});}catch(error){onError(error.message||'Unable to display the quotation.');}};
 worker.onmessage=event=>{const data=event.data;if(disposed||data.version!==version)return;if(data.error)onError(data.error);else{const key=requests.get(data.version);if(key){cache.set(key,{...data,bytes:data.bytes.slice()});if(cache.size>6)cache.delete(cache.keys().next().value);}requests.clear();deliver(data);}};
 worker.onerror=()=>{if(!disposed)onError('The PDF preview could not be prepared. Try again.');};
 return {
  isCurrent(current){return !disposed&&version===current;},
  update(quote){if(disposed)return;const current=++version,key=JSON.stringify(quote),format=quote.pest?.format||(quote.fumigation?'fumigation':'other'),immediate=previousFormat!==format;previousFormat=format;timers.clearTimeout(timer);onPending();
   if(cache.has(key)){deliver({...cache.get(key),bytes:cache.get(key).bytes.slice(),version:current});return;}
   requests.clear();requests.set(current,key);timer=timers.setTimeout(()=>{if(!disposed)worker.postMessage({version:current,quote});},immediate?0:delay);
  },
  dispose(){disposed=true;version++;timers.clearTimeout(timer);requests.clear();cache.clear();worker.terminate();}
 };
}
