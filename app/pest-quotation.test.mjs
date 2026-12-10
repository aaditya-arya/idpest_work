import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PDFDocument} from 'pdf-lib';
import {createPestDraft,parsePestQuotation,pestSubtotal,PEST_TERMS,newPestTreatment,alignPestTerms} from './pest-quotation.mjs';
import {createPestQuotationPDF,QUOTATION_ASSETS} from './pest-quotation-pdf.mjs';
import {seed,apply,day,net,migrateWorkspace} from './workspace-model.mjs';

export function preparedPest(lead,format='exporter'){
 const draft=createPestDraft({...lead,quote:null},format);
 Object.assign(draft.treatments[0],{service:'General Pest Control',pests:'Stored and crawling insects',frequency:'Monthly / four visits',specification:'Inspect the agreed factory areas and record the service visit.',area:'Factory premises',marking:'Production and common areas',totalArea:'2,000 sq. ft.',charge:7500});
 const second=newPestTreatment('Rodent Control');Object.assign(second,{frequency:'Weekly',specification:'Monitor agreed rodent-control points and record observations.',pests:'Rodents',rodentBoxes:'43 nos.',area:'Boundary and storage areas',charge:8500});draft.treatments.push(second);
 draft.billingBasis='per month (four visits)';draft.extras=[{id:'extra',description:'Metal rodent box installation',unit:'box',quantity:40,rate:350,included:false}];draft.notes='Please confirm access with the site coordinator.';return draft;
}
const lead=()=>{const state=seed();state.active='se';const lead=state.leads.find(l=>l.id==='L1006');Object.assign(lead,{service:'General Pest Control',serviceVariant:'',quote:null,address:'Factory Road, Mundra',email:'contact@example.com',billingAddress:'Office 1, Ahmedabad'});return {state,lead};};
const payload=(lead,draft)=>({id:lead.id,pestQuotation:JSON.stringify(draft),amount:1,scope:draft.subject,discount:5,expiry:day(30),extraCharges:100,taxPercent:18});

test('company formats prefill known contact and requirement data without importing reference sample prices or chemicals',()=>{
 const {lead:record}=lead(),draft=createPestDraft(record,'detailed');assert.equal(draft.format,'detailed');assert.equal(draft.customer,record.customer);assert.equal(draft.officeAddress,record.billingAddress);assert.equal(draft.serviceAddress,record.address);assert.equal(draft.email,record.email);
 for(const key of ['chemical','dose','warranty','rate','charge'])assert.equal(draft.treatments[0][key],'');assert.equal(draft.terms.length,14);assert.deepEqual(draft.terms.map(term=>term.text),PEST_TERMS.detailed);
});
test('template parsing computes charges, includes only selected additional items and rejects invalid or malformed documents',()=>{
 const {lead:record}=lead(),draft=preparedPest(record);assert.equal(pestSubtotal(draft),16000);draft.extras[0].included=true;assert.equal(parsePestQuotation(draft).amount,30000);
 for(const changes of [{format:'unknown'},{customer:''},{officeAddress:''},{serviceAddress:''},{subject:''},{email:'bad'},{treatments:[]},{terms:[{selected:true,text:''}]}])assert.ok(parsePestQuotation({...draft,...changes}).error);
 for(const charge of ['',-1,'Infinity','abc',null]){const bad=structuredClone(draft);bad.treatments[0].charge=charge;assert.ok(parsePestQuotation(bad).error);}
 assert.ok(parsePestQuotation('{').error);const otherSignatory={...draft,signatory:'Other salesperson'};assert.match(parsePestQuotation(otherSignatory).error,/signature artwork/);assert.equal(parsePestQuotation({...otherSignatory,includeSignature:false}).error,undefined);draft.terms[0].selected=false;assert.equal(parsePestQuotation(draft).error,undefined);
});
test('Sales saves a normalized template and recipient snapshot, while permissions, revisions and accepted order locks remain enforced',()=>{
 let {state,lead:record}=lead();const original=structuredClone(record),draft=preparedPest(record,'detailed');draft.customer='Quotation recipient';draft.serviceAddress='Agreed treatment site';draft.terms[0].selected=false;draft.terms.push({id:'custom',text:'Contact security before arrival.',selected:true});
 state.active='ce';assert.match(apply(state,'quote',payload(record,draft)).error,/Only Sales/);state.active='se';let result=apply(state,'quote',payload(record,draft));assert.equal(result.error,undefined);state=result.state;
 const saved=state.leads.find(l=>l.id===record.id);assert.equal(saved.quote.amount,16000);assert.equal(saved.quote.pest.format,'detailed');assert.equal(saved.quote.recipient.customer,draft.customer);assert.equal(saved.customer,original.customer);assert.equal(saved.address,original.address);assert.equal(net(saved),18054);assert.deepEqual(migrateWorkspace(state).leads.find(l=>l.id===record.id).quote,saved.quote);
 state=apply(state,'send',{id:record.id}).state;assert.match(apply(state,'quote',payload(record,draft)).error,/locked/);state=apply(state,'accept',{id:record.id}).state;assert.equal(state.orders.at(-1).quotation.pest.customer,draft.customer);
 const order=structuredClone(state.orders.at(-1));state.leads.find(l=>l.id===record.id).quote.pest.notes='Changed in memory';assert.notEqual(order.quotation.pest.notes,'Changed in memory');
});
test('approved customer pricing cannot be bypassed by template line charges',()=>{
 const {state,lead:record}=lead();record.customerId='c1';state.sales.rates.push({id:'r1',code:'AGREED',customerId:'c1',service:record.service,serviceVariant:'',team:record.team,rate:500,unit:'visit',minimum:1,active:true,tax:18});const draft=preparedPest(record);draft.treatments=draft.treatments.slice(0,1);assert.match(apply(state,'quote',payload(record,draft)).error,/customer-specific rate/);
 Object.assign(draft.treatments[0],{rateId:'r1',rate:500,unit:'visit',quantity:4,charge:2000});assert.equal(apply(state,'quote',payload(record,draft)).error,undefined);draft.treatments[0].charge=1;assert.match(apply(state,'quote',payload(record,draft)).error,/approved rate/);
});
test('the exporter combination discount accepts a fixed amount and retains effective approval thresholds',()=>{
 const {state,lead:record}=lead(),draft=preparedPest(record),input={...payload(record,draft),discountMode:'fixed',discountValue:2000,discount:0};
 const result=apply(state,'quote',input);assert.equal(result.error,undefined);const quote=result.state.leads.find(lead=>lead.id===record.id).quote;assert.equal(quote.discount,12.5);assert.equal(quote.discountValue,2000);assert.equal(quote.discountMode,'fixed');assert.equal(quote.status,'Pending approval');assert.equal(net({quote}),16638);
 assert.match(apply(state,'quote',{...input,discountValue:16001}).error,/discount amount/);assert.match(apply(state,'quote',{...input,discountMode:'unknown'}).error,/percentage/);
 const revised=apply(result.state,'salesRevise',{id:record.id,reason:'Customer requested an updated proposal'});assert.equal(revised.error,undefined);assert.equal(revised.state.leads.find(lead=>lead.id===record.id).quote.status,'Pending approval');assert.match(apply(revised.state,'send',{id:record.id}).error,/approvals/);
});
test('default payment and GST conditions follow entered commercial terms while manual clauses remain untouched',()=>{
 const {lead:record}=lead(),draft=preparedPest(record,'detailed');const adjusted=alignPestTerms(draft,{paymentTerms:'30 days after invoice',advance:0,taxPercent:5});assert.match(adjusted.terms[12].text,/30 days/);assert.match(adjusted.terms[13].text,/5%/);assert.equal(draft.terms[12].text,PEST_TERMS.detailed[12]);
 adjusted.terms[12]={...adjusted.terms[12],text:'Custom customer payment agreement.',managedBy:''};const changed=alignPestTerms(adjusted,{paymentTerms:'45 days',taxPercent:null});assert.equal(changed.terms[12].text,'Custom customer payment agreement.');assert.equal(changed.terms[13].text,'GST will be applicable at actual.');
});
test('PDF generation embeds fonts and company artwork, retains reference page structure and supports long multi-page proposals',async()=>{
 const assets=Object.fromEntries(QUOTATION_ASSETS.map(name=>[name,readFileSync(new URL('../public/quotation-assets/'+name,import.meta.url))])),{lead:record}=lead();
 for(const [format,count]of [['exporter',3],['detailed',5]]){
  const draft=preparedPest(record,format),quote={pest:draft,amount:pestSubtotal(draft),discount:5,extraCharges:100,taxPercent:18,issuedOn:day(),expiry:day(30),number:'QT-TEST'};
  const bytes=await createPestQuotationPDF({lead:record,quote,assets}),pdf=await PDFDocument.load(bytes);assert.equal(pdf.getPageCount(),count);assert.match(pdf.getTitle(),/QT-TEST/);assert.ok(bytes.length>100000);
  const long=structuredClone(quote);long.pest.treatments[0].specification='A long site requirement with verified details. '.repeat(75);long.pest.terms.push({id:'long',selected:true,text:'An additional customer condition that must remain readable. '.repeat(60)});const extended=await PDFDocument.load(await createPestQuotationPDF({lead:record,quote:long,assets}));assert.ok(extended.getPageCount()>count);
  await assert.rejects(createPestQuotationPDF({lead:record,quote:{...quote,amount:1},assets}),/total no longer matches/);
 }
});
