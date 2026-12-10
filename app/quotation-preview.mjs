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
export function createQuotationPreviewClient({worker,onResult,onError,onPending=()=>{},delay=550,timers=globalThis}){
 let version=0,timer,disposed=false,first=true;
 worker.onmessage=event=>{if(disposed||event.data.version!==version)return;if(event.data.error)onError(event.data.error);else onResult(event.data);};
 worker.onerror=()=>{if(!disposed)onError('The PDF preview could not be prepared. Try again.');};
 return {
  isCurrent(current){return !disposed&&version===current;},
  update(quote){if(disposed)return;const current=++version;timers.clearTimeout(timer);onPending();timer=timers.setTimeout(()=>{if(!disposed)worker.postMessage({version:current,quote});},first?0:delay);first=false;},
  dispose(){disposed=true;version++;timers.clearTimeout(timer);worker.terminate();}
 };
}
