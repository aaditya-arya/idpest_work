import test from 'node:test';
import assert from 'node:assert/strict';
import {createFumigationDraft,parseFumigationQuotation,quotationTotals,isFumigation,sixMonthsFrom,FUMIGATION_MASTER,FUMIGATION_TERMS} from './fumigation-quotation.mjs';
import {seed,apply,day,net,migrateWorkspace} from './workspace-model.mjs';

const prepared=()=>{
 const draft=createFumigationDraft({service:'Fumigation',serviceVariant:'20 Feet',quantity:20});
 Object.assign(draft.lines[0],{fumigant:'ALP',dose:'9 Gram/MT',rate:750,ratePer:'Per Container',country:'Australia',remarks:'Visit charges extra'});
 draft.notes='Confirm the consignment schedule.';
 return draft;
};
const workspace=()=>{const state=seed();state.active='se';const lead=state.leads.find(item=>item.id==='L1006');Object.assign(lead,{service:'Fumigation',serviceVariant:'20 Feet',quantity:20,quote:null});return {state,lead};};
const payload=(lead,draft=prepared())=>({id:lead.id,service:'Fumigation',serviceVariant:'20 Feet',fumigationQuotation:JSON.stringify(draft),amount:'1',discount:'5',expiry:day(30),scope:'20 container fumigation services',address:'Export packing yard, Morbi'});

test('fumigation format seeds only the explicit service particular, not rates or chemical/dose choices',()=>{
 const draft=createFumigationDraft({service:'Fumigation',serviceVariant:'40 Feet',quantity:12});
 assert.equal(draft.lines[0].particular,'40 Feet Container');assert.equal(draft.lines[0].quantity,12);
 for(const field of ['fumigant','dose','rate','ratePer','country'])assert.equal(draft.lines[0][field],'');
 assert.deepEqual(draft.terms.map(term=>term.text),FUMIGATION_TERMS);assert.ok(draft.terms.every(term=>term.selected));
 assert.ok(isFumigation({service:'Container fumigation'}));assert.ok(isFumigation({service:'Fumigation'}));assert.ok(!isFumigation({service:'Palletization'}));
 assert.ok(FUMIGATION_MASTER.particular.includes('Visit Charges'));
});
test('six-month validity respects year boundaries and month lengths',()=>{
 assert.equal(sixMonthsFrom('2026-12-06'),'2027-06-06');assert.equal(sixMonthsFrom('2026-08-31'),'2027-02-28');assert.equal(sixMonthsFrom('2023-08-31'),'2024-02-29');
});
test('quote totals include packing and round line amounts and discounts to paise',()=>{
 const draft=prepared();draft.packingLines.push({id:'packing-1',serviceType:'Palletization',particular:'Pallet with Packing',material:'Jungle Wood',size:'42 × 42 Inch',rate:750,ratePer:'Pallet',quantity:2,remarks:''});
 assert.deepEqual(quotationTotals(draft,5),{subtotal:16500,discount:825,total:15675});
 draft.lines=[{quantity:3,rate:.1}];draft.packingLines=[];assert.deepEqual(quotationTotals(draft,5),{subtotal:.3,discount:.02,total:.28});
});
test('blank prices, invalid quantities, invalid conditions and zero totals cannot be saved',()=>{
 assert.match(parseFumigationQuotation('{').error,/could not be read/);
 for(const rate of ['',null,undefined,-1,'Infinity','abc']){const draft=prepared();draft.lines[0].rate=rate;assert.ok(parseFumigationQuotation(draft).error);}
 for(const quantity of [0,-1,'abc','Infinity']){const draft=prepared();draft.lines[0].quantity=quantity;assert.ok(parseFumigationQuotation(draft).error);}
 const draft=prepared();draft.lines[0].rate=0;assert.match(parseFumigationQuotation(draft).error,/total/);
 draft.lines[0].rate=100;draft.terms[0].text='  ';assert.match(parseFumigationQuotation(draft).error,/condition/);
 draft.terms[0].selected=false;assert.equal(parseFumigationQuotation(draft).error,undefined);
 draft.lines=[];assert.match(parseFumigationQuotation(draft).error,/at least one/);
});
test('custom choices, selected conditions, manual notes and signatory survive saving and migration',()=>{
 const {state,lead}=workspace(),draft=prepared();draft.lines[0].country='New destination';draft.lines[0].dose='Custom dose';draft.terms[0].selected=false;draft.terms.push({id:'custom',selected:true,text:'Call the site coordinator before arrival.'});
 const result=apply(state,'quote',payload(lead,draft));assert.equal(result.error,undefined);
 const quote=result.state.leads.find(item=>item.id===lead.id).quote;
 assert.equal(quote.amount,15000);assert.equal(quote.status,'Draft');assert.equal(net({quote}),14250);assert.equal(quote.fumigation.lines[0].country,'New destination');assert.equal(quote.fumigation.lines[0].dose,'Custom dose');assert.equal(quote.fumigation.terms[0].selected,false);assert.equal(quote.fumigation.notes,draft.notes);assert.equal(quote.fumigation.signatory,'Dushyant Tyagi');
 assert.deepEqual(migrateWorkspace(result.state).leads.find(item=>item.id===lead.id).quote,quote);
 const copied=createFumigationDraft({quote});copied.lines[0].rate=42;assert.equal(quote.fumigation.lines[0].rate,750);
});
test('Sales permissions, service format and address are enforced before changing a quotation',()=>{
 const {state,lead}=workspace();state.active='ce';assert.match(apply(state,'quote',payload(lead)).error,/Only Sales/);state.active='se';
 assert.match(apply(state,'quote',{...payload(lead),service:'Termite Control'}).error,/only available/);
 assert.match(apply(state,'quote',{...payload(lead),address:' '}).error,/address/);
 for(const expiry of ['2027-02-31','not a date',day(-1)])assert.match(apply(state,'quote',{...payload(lead),expiry}).error,/expiry/);
 assert.equal(state.leads.find(item=>item.id===lead.id).quote,null);
});
test('quotation recipient is a saved snapshot while Sales can still correct the current lead',()=>{
 const {state,lead}=workspace();let result=apply(state,'quote',payload(lead));assert.equal(result.error,undefined);
 const document=result.state.leads.find(item=>item.id===lead.id).quote;
 result=apply(result.state,'salesEdit',{id:lead.id,customer:'Updated company',phone:lead.phone,address:'New site address'});assert.equal(result.error,undefined);
 const changed=result.state.leads.find(item=>item.id===lead.id);assert.equal(changed.address,'New site address');assert.equal(changed.quote.recipient.address,'Export packing yard, Morbi');assert.equal(changed.quote.recipient.customer,lead.customer);
 assert.deepEqual(changed.quote,document);
});
test('manager approval, editing and accepted Operations snapshot retain the whole document',()=>{
 let {state,lead}=workspace();let result=apply(state,'quote',{...payload(lead),discount:15});assert.equal(result.error,undefined);state=result.state;
 let quote=state.leads.find(item=>item.id===lead.id).quote;assert.equal(quote.status,'Pending approval');assert.match(apply(state,'send',{id:lead.id}).error,/approvals/);
 state.active='sm';state=apply(state,'approve',{id:lead.id}).state;state.active='se';
 const changed=structuredClone(quote.fumigation);changed.notes='Edited manually';state=apply(state,'quote',{...payload(lead,changed),discount:15}).state;
 quote=state.leads.find(item=>item.id===lead.id).quote;assert.equal(quote.status,'Pending approval');assert.equal(quote.approvedBy,undefined);
 state.active='sm';state=apply(state,'approve',{id:lead.id}).state;state.active='se';state=apply(state,'send',{id:lead.id}).state;
 assert.match(apply(state,'quote',payload(lead)).error,/locked/);state=apply(state,'accept',{id:lead.id}).state;
 const order=state.orders.at(-1),accepted=state.leads.find(item=>item.id===lead.id).quote;
 assert.deepEqual(order.quotation,accepted);assert.equal(order.value,12750);assert.equal(order.address,'Export packing yard, Morbi');assert.equal(order.quotation.fumigation.notes,'Edited manually');
 accepted.fumigation.notes='Changed after copying';assert.equal(order.quotation.fumigation.notes,'Edited manually');
});
test('other service and legacy amount-based quotations remain supported',()=>{
 const {state,lead}=workspace();const before=structuredClone(state.leads.find(item=>item.id==='L1005').quote);const result=apply(state,'quote',{id:lead.id,service:'Termite Control',amount:24000,discount:5,expiry:day(7),scope:'Termite inspection and treatment'});
 assert.equal(result.error,undefined);const quote=result.state.leads.find(item=>item.id===lead.id).quote;assert.equal(quote.amount,24000);assert.equal(quote.fumigation,undefined);assert.deepEqual(result.state.leads.find(item=>item.id==='L1005').quote,before);
});
