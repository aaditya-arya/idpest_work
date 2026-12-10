import test from 'node:test';
import assert from 'node:assert/strict';
import {createQuotationPreviewClient,quotationPreviewDraft} from './quotation-preview.mjs';
import {createPreviewTransport} from './quotation-preview-transport.mjs';
import {createPestDraft,parsePestQuotation} from './pest-quotation.mjs';
import {createFumigationDraft,parseFumigationQuotation} from './fumigation-quotation.mjs';
import {readFileSync} from 'node:fs';
import {PDFDocument} from 'pdf-lib';
import {createPestQuotationPDF,createFumigationQuotationPDF,QUOTATION_ASSETS} from './pest-quotation-pdf.mjs';

test('a silent PDF worker falls back instead of leaving the latest format updating forever',async()=>{
 let watchdog,terminated=false;const replies=[],timers={setTimeout(fn){watchdog=fn;return 1;},clearTimeout(){}},worker={postMessage(){},terminate(){terminated=true;}};
 const transport=createPreviewTransport({loadWorker:async()=>worker,render:async quote=>({bytes:new Uint8Array([quote.format]),pages:5,sections:{customer:0}}),timers});
 transport.onmessage=event=>replies.push(event.data);transport.postMessage({version:1,quote:{format:3}});await new Promise(resolve=>setImmediate(resolve));transport.postMessage({version:2,quote:{format:5}});await new Promise(resolve=>setImmediate(resolve));watchdog();await new Promise(resolve=>setImmediate(resolve));
 assert.equal(terminated,true);assert.equal(replies.length,1);assert.equal(replies[0].version,2);assert.equal(replies[0].bytes[0],5);transport.terminate();
});

test('format switches bypass typing debounce and revisiting a completed draft uses cached PDF bytes',()=>{
 const jobs=new Map(),sent=[],results=[];let serial=0;const timers={setTimeout(fn,delay){jobs.set(++serial,{fn,delay});return serial;},clearTimeout(id){jobs.delete(id);}},worker={postMessage:r=>sent.push(r),terminate(){}};
 const client=createQuotationPreviewClient({worker,timers,onResult:r=>results.push(r),onError:assert.fail});
 const exporter={pest:{format:'exporter'},customer:'ABC'},detailed={pest:{format:'detailed'},customer:'ABC'};
 client.update(exporter);assert.equal([...jobs.values()][0].delay,0);[...jobs.values()][0].fn();jobs.clear();worker.onmessage({data:{version:1,bytes:new Uint8Array([3]),pages:3,sections:{customer:0}}});
 client.update(detailed);assert.equal([...jobs.values()][0].delay,0);[...jobs.values()][0].fn();jobs.clear();worker.onmessage({data:{version:2,bytes:new Uint8Array([5]),pages:5,sections:{customer:0}}});
 client.update(exporter);assert.equal(jobs.size,0);assert.equal(sent.length,2);assert.equal(results.at(-1).version,3);assert.equal(results.at(-1).pages,3);assert.equal(results.at(-1).bytes[0],3);client.dispose();
});

test('a blocked worker falls back to a latest-only PDF queue and disposal suppresses results',async()=>{
 let finish,started=0;const results=[];
 const transport=createPreviewTransport({loadWorker:async()=>{throw new Error('SecurityError');},render:async quote=>{started++;if(quote.name==='first')await new Promise(resolve=>{finish=resolve;});return {bytes:new Uint8Array([quote.value]),sections:{customer:0}};}});
 transport.onmessage=event=>results.push(event.data);
 transport.postMessage({version:1,quote:{name:'first',value:1}});
 while(!finish)await new Promise(resolve=>setImmediate(resolve));
 transport.postMessage({version:2,quote:{name:'second',value:2}});transport.postMessage({version:3,quote:{name:'last',value:3}});finish();
 await new Promise(resolve=>setImmediate(resolve));
 assert.equal(started,2);assert.deepEqual(results.map(r=>r.version),[3]);assert.equal(results[0].bytes[0],3);
 transport.terminate();transport.postMessage({version:4,quote:{value:4}});await new Promise(resolve=>setImmediate(resolve));assert.equal(started,2);
});

test('worker runtime errors recover the current draft without reporting a broken preview',async()=>{
 let sent,terminated=false;const engine={postMessage:request=>{sent=request;},terminate:()=>{terminated=true;}},results=[];
 const transport=createPreviewTransport({loadWorker:async()=>engine,render:async quote=>({bytes:new Uint8Array([quote.value]),sections:{pricing:1}})});
 transport.onmessage=event=>results.push(event.data);transport.postMessage({version:5,quote:{value:42}});
 await new Promise(resolve=>setImmediate(resolve));assert.equal(sent.version,5);
 let prevented=false;engine.onerror({preventDefault(){prevented=true;}});await new Promise(resolve=>setImmediate(resolve));
 assert.ok(terminated&&prevented);assert.equal(results[0].bytes[0],42);assert.equal(results[0].version,5);transport.terminate();
});

test('live preview permits unfinished drafts without weakening the save/export validators or changing source data',()=>{
 const quote={pest:createPestDraft({}),amount:0,discount:0,taxPercent:null},before=structuredClone(quote),preview=quotationPreviewDraft(quote);
 assert.equal(preview.pest.customer,'Customer name');assert.equal(preview.amount,0);assert.equal(preview.pest.treatments[0].charge,0);assert.deepEqual(quote,before);assert.ok(parsePestQuotation(quote.pest).error);
 const fumigation={fumigation:createFumigationDraft({}),discount:0,amount:0};assert.equal(quotationPreviewDraft(fumigation).amount,0);assert.ok(parseFumigationQuotation(fumigation.fumigation).error);
});
test('rapid typing sends only the latest pending draft and stale results never replace a newer quotation',()=>{
 const jobs=new Map(),messages=[],results=[],errors=[];let key=0,terminated=false;
 const timers={setTimeout(callback){const id=++key;jobs.set(id,callback);return id;},clearTimeout(id){jobs.delete(id);}},worker={postMessage:message=>messages.push(message),terminate(){terminated=true;}};
 const client=createQuotationPreviewClient({worker,timers,onResult:value=>results.push(value),onError:message=>errors.push(message)});
 client.update({customer:'A'});client.update({customer:'AB'});client.update({customer:'ABC'});assert.equal(jobs.size,1);[...jobs.values()][0]();jobs.clear();assert.equal(messages.length,1);assert.equal(messages[0].quote.customer,'ABC');
 worker.onmessage({data:{version:1,bytes:new Uint8Array([1])}});assert.equal(results.length,0);worker.onmessage({data:{version:3,bytes:new Uint8Array([3])}});assert.equal(results.length,1);assert.ok(client.isCurrent(3));
 client.update({customer:'New format'});assert.equal(client.isCurrent(3),false);worker.onmessage({data:{version:3,error:'Old error'}});assert.equal(errors.length,0);client.dispose();assert.ok(terminated);assert.equal(jobs.size,0);worker.onmessage({data:{version:4,bytes:new Uint8Array([4])}});assert.equal(results.length,1);
});

test('both company formats and the fumigation schedule render unfinished live PDFs with valid step-to-page mappings',async()=>{
 const assets=Object.fromEntries(QUOTATION_ASSETS.map(name=>[name,readFileSync(new URL('../public/quotation-assets/'+name,import.meta.url))]));
 for(const format of ['exporter','detailed','fumigation']){
  const quote={...(format==='fumigation'?{fumigation:createFumigationDraft({})}:{pest:createPestDraft({},format)}),amount:0,discount:0,taxPercent:null,issuedOn:'2026-12-09',expiry:'2027-06-09',recipient:{}},before=structuredClone(quote),sections={},render=format==='fumigation'?createFumigationQuotationPDF:createPestQuotationPDF;
  const pdf=await PDFDocument.load(await render({quote,assets,preview:true,onSection:(step,page)=>{sections[step]=page;}}));
  for(const step of ['customer','services','pricing','terms'])assert.ok(Number.isInteger(sections[step])&&sections[step]>=0&&sections[step]<pdf.getPageCount(),`${format}: ${step} points to a real page`);
  assert.deepEqual(quote,before);await assert.rejects(render({quote,assets}));
 }
});

test('fumigation PDF pagination preserves long table rows and rejects inconsistent download totals',async()=>{
 const assets=Object.fromEntries(QUOTATION_ASSETS.map(name=>[name,readFileSync(new URL('../public/quotation-assets/'+name,import.meta.url))])),draft=createFumigationDraft({service:'Fumigation',serviceVariant:'20 Feet'});
 Object.assign(draft.lines[0],{rate:750,ratePer:'Per Container',remarks:'Confirm consignment details. '.repeat(150)});
 const quote={fumigation:draft,amount:750,discount:5,taxPercent:18,recipient:{customer:'Harbour Agro Exports',address:'Mundra'},issuedOn:'2026-12-09',expiry:'2027-06-09'};
 const pdf=await PDFDocument.load(await createFumigationQuotationPDF({quote,assets}));assert.ok(pdf.getPageCount()>=3);await assert.rejects(createFumigationQuotationPDF({quote:{...quote,amount:1},assets}),/total no longer matches/);
});
