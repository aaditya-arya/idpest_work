// Commercial choices supplied by ID Pest. These lists do not prescribe a
// fumigant/dose combination; Sales selects each field independently.
export const FUMIGATION_MASTER = {
 particular: ['20 Feet Container','40 Feet Container','Wooden Pallet','Wooden Box','Stack','Godown','Warehouse','ALP Pouch 10 Gram','ALP Pouch 204 Gram','Corrugated Box','Wooden Temple','MBR 1 Lbs','MBR 1.5 Lbs','Visit Charges'],
 fumigant: ['ALP','MBR'],
 dose: ['9 Gram/MT','12 Gram/MT','32 Gm./CBM','48 Gm./CBM','56 Gm./CBM','80 Gm./CBM','100 Gm./CBM','1 CAN MBR','2 CAN MBR','NA'],
 ratePer: ['Per Container','Per Can','Per 5MT','Minimum','Per MT.','Per CBM.','Per Pallet','Per Box','Per Invoice','Visit','Per Piece.'],
 country: ['Australia'],
 remarks: ['Visit charges extra'],
};
export const PACKING_MASTER = {
 particular: ['Pallet with Packing','Lashing','Choking','Shrink Wrapping','Cord Strapping','Visit Charges'],
 serviceType: ['Palletization','Lashing Choking','Silica Gel'],
 material: ['Jungle Wood','Cord Strap','Wooden Wedge','Plastic Pallet','Container Desiccant','Dry Bag','Ply 8mm','NA'],
 size: ['42 × 42 Inch','40 Feet','45 × 45 Inch','NA','-'],
 ratePer: ['Pallet','Box','Visit','Per Container','Per Piece.','Minimum'],
};
export const FUMIGATION_TERMS = [
 'This quotation is valid for six months only and may be revised as per market conditions.',
 'Fumigation will be done on prior notification.',
 'ISPM-15 marking is mandatory if any wood packing material is used in the consignment.',
 'A fumigation certificate will not be issued if the consignment sails without fumigation.',
 'Billing will be done on a job basis.',
 'The certificate will be provided after completion of the work. No advance certificate will be issued.',
 'Payment terms are 30 days.',
 'GST will be applicable at actual.',
];
export const quotationMoney = value => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(value);
export const isFumigation = record => /fumigation/i.test(record?.service || '');
export function sixMonthsFrom(iso) {
 const [year,month,date]=iso.split('-').map(Number),target=new Date(Date.UTC(year,month-1+6,1));
 target.setUTCDate(Math.min(date,new Date(Date.UTC(target.getUTCFullYear(),target.getUTCMonth()+1,0)).getUTCDate()));
 return target.toISOString().slice(0,10);
}
export function newQuotationLine(packing=false) {
 return {id:crypto.randomUUID(),particular:'',quantity:1,rate:'',ratePer:'',remarks:'',...(packing?{serviceType:'',material:'',size:''}:{fumigant:'',dose:'',country:''})};
}
export function createFumigationDraft(lead) {
 if(lead.quote?.fumigation)return structuredClone(lead.quote.fumigation);
 const line=newQuotationLine(),variant=lead.serviceVariant;
 line.particular=({'20 Feet':'20 Feet Container','40 Feet':'40 Feet Container',Stack:'Stack','Pallet Fum':'Wooden Pallet','Box Fum':'Wooden Box'})[variant]||'';
 if(['20 Feet','40 Feet'].includes(variant))line.quantity=Number(lead.quantity)>0?Number(lead.quantity):1;
 return {version:1,lines:[line],packingLines:[],notes:'',packingNotes:'',terms:FUMIGATION_TERMS.map((text,index)=>({id:`term-${index}`,text,selected:true})),signatory:'Dushyant Tyagi',companyName:'ID Pest Control Services',companyAddress:'405, Tryksha Desire, Ahmedabad'};
}
const cents = value => Math.round((Number(value)+Number.EPSILON)*100);
export const lineAmount = line => Math.round(Number(line.quantity)*cents(line.rate))/100;
export function quotationTotals(draft,discount=0) {
 const totalCents=[...(draft.lines||[]),...(draft.packingLines||[])].reduce((total,line)=>total+Math.round(Number(line.quantity)*cents(line.rate)),0);
 const discountCents=Math.round(totalCents*Number(discount)/100);
 return {subtotal:totalCents/100,discount:discountCents/100,total:(totalCents-discountCents)/100};
}
// Validate again when saving, including JSON submitted by the form. Never trust
// a hidden amount or infer a missing price from the lead's estimated value.
export function parseFumigationQuotation(input) {
 let draft;try{draft=typeof input==='string'?JSON.parse(input):structuredClone(input);}catch{return {error:'The quotation could not be read. Reopen it and try again.'};}
 if(!draft||!Array.isArray(draft.lines)||!draft.lines.length||!Array.isArray(draft.packingLines)||draft.lines.length+draft.packingLines.length>100)return {error:'Add at least one fumigation line (up to 100 quotation lines).'};
 const text=value=>String(value??'').trim();
 for(const [label,lines] of [['Fumigation',draft.lines],['Packing',draft.packingLines]])for(const [index,line] of lines.entries()){
  if(!line||typeof line!=='object'||!text(line.particular)||!text(line.ratePer))return {error:`${label} line ${index+1}: select a service particular and rate unit.`};
  if(line.rate===''||line.rate===null||line.rate===undefined||!Number.isFinite(Number(line.rate))||Number(line.rate)<0||!Number.isFinite(Number(line.quantity))||Number(line.quantity)<=0)return {error:`${label} line ${index+1}: enter a rate of zero or more and a quantity above zero.`};
 }
 if(!Array.isArray(draft.terms)||draft.terms.length>100||draft.terms.some(term=>!term||typeof term!=='object'||(term.selected&&!text(term.text))))return {error:'Enter text for each selected condition, or deselect it.'};
 const lines=(items,packing)=>items.map(line=>({id:text(line.id)||crypto.randomUUID(),particular:text(line.particular),quantity:Number(line.quantity),rate:Number(line.rate),ratePer:text(line.ratePer),remarks:text(line.remarks),...(line.rateId?{rateId:text(line.rateId)}:{}),...(packing?{serviceType:text(line.serviceType),material:text(line.material),size:text(line.size)}:{fumigant:text(line.fumigant),dose:text(line.dose),country:text(line.country)})}));
 const normalized={version:1,lines:lines(draft.lines,false),packingLines:lines(draft.packingLines,true),notes:text(draft.notes),packingNotes:text(draft.packingNotes),terms:draft.terms.map(term=>({id:text(term.id)||crypto.randomUUID(),text:text(term.text),selected:!!term.selected})),signatory:text(draft.signatory),companyName:text(draft.companyName),companyAddress:text(draft.companyAddress)};
 if(!normalized.signatory||!normalized.companyName)return {error:'Enter the company name and authorized signatory.'};
 const total=quotationTotals(normalized).subtotal;
 if(!Number.isFinite(total)||total<=0)return {error:'The quotation total must be greater than zero.'};
 return {draft:normalized,amount:total};
}
