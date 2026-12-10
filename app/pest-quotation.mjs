import {serviceLabel} from './service-catalog.mjs';

export const PEST_FORMATS=[['exporter','Exporter / simple pest control'],['detailed','Detailed B2B treatment proposal']];
export const TREATMENT_FIELDS={
 detailed:[['service','Service type'],['area','Area to be treated'],['marking','Area marking'],['specification','Treatment specification'],['frequency','Treatment frequency'],['chemical','Chemical to be used'],['dose','Dose of chemical'],['warranty','Service warranty'],['totalArea','Total area']],
 exporter:[['service','Pest control service'],['pests','Pest / rodent to be controlled'],['frequency','Treatment frequency'],['specification','Treatment specification'],['chemical','Chemical to be used'],['dose','Dose of chemical'],['rodentBoxes','Rodent boxes to be treated']]
};
export const PEST_TERMS={
 "detailed": [
  "This quotation is valid for six months only and can be revised due to market condition.",
  "During the treatment, if electrician required to open the electric board, light, fan, panel, he will be arranged by the customer.",
  "Treatment warranty will be start from the date of work completion.",
  "Only repair work will be carried out under warranty period.",
  "If any extra service required by customer then additional charges will be applicable as per service.",
  "Any other pest control work needs to be carried out apart of proposal, will be done after taking separate approvals.",
  "If the wooden items treated under the treatment, only repair will be bear by company during warranty period.",
  "Company will not be financially liable for any damage done by termite like door, panels, interior, furniture and any other wooden works etc. under warranty period. Company will be liable for only Re-treatment of that area / part.",
  "All the chemical used in the treatment are plant safe, but if any plant harms during or after the treatment then the company will not be liable.",
  "Water supply required for treatment will be ensured by customer.",
  "Work shall be started within 07 Days of receipt of job confirmation.",
  "Proper access & gate pass facility to be provided for smooth operations of all the areas.",
  "Payment terms are 25% advance and remaining after completion of work.",
  "GST will be applicable at actual (18%) in case of GST billing."
 ],
 "exporter": [
  "This quotation is applicable for the service",
  "Termite not include in this quotation. Termite control charges will be additional if it is required.",
  "Above service will only for control the insect / pest. It does not guarantee 100% eradication of insect / pest.",
  "Required quantity of water will be provided by customer to prepare chemical solution.",
  "The treatment is not subject to any liability of financial loss caused by insect / pests / rodents.",
  "Any other pest control work needs to be carried out apart of proposal, will be done after taking separate approvals.",
  "All the chemical used in the treatment are plant safe, but if any plant harms during or after the treatment then the company will not be liable.",
  "Water supply required for treatment will be ensured by customer.",
  "Proper access & gate pass facility to be provided for smooth operations of all the areas.",
  "Pest control machines e.g. insect killer warranty will be applicable ex Ahmedabad. And transport charges will be applicable in case of repair under warranty period.",
  "Quotation is valid for six months and can be revised later on.",
  "Billing will be done on monthly basis.",
  "Payment terms 30 days.",
  "GST will be applicable as actual."
 ]
};
const text=value=>String(value??'').trim();
export function newPestTreatment(service=''){
 return {id:crypto.randomUUID(),service,area:'',marking:'',specification:'',frequency:'',chemical:'',dose:'',warranty:'',totalArea:'',pests:'',rodentBoxes:'',rate:'',quantity:1,unit:'',rateId:'',charge:'',otherCharge:0};
}
export function createPestDraft(lead,format='exporter'){
 if(lead.quote?.pest?.format===format)return structuredClone(lead.quote.pest);
 const recipient=lead.quote?.recipient||lead,line=newPestTreatment(serviceLabel(lead));
 Object.assign(line,{specification:lead.quote?.scope||lead.specialRequirements||lead.notes||'',frequency:lead.treatmentFrequency||'',charge:lead.quote?.amount??'',...(lead.quote?.approvedRate?{rateId:lead.quote.rateId,rate:lead.quote.approvedRate.rate,unit:lead.quote.approvedRate.unit,quantity:lead.quote.pricingQuantity||1}:{})});
 return {version:1,format,customer:recipient.customer||lead.customer||'',contact:recipient.contact||lead.contact||'',email:recipient.email||lead.email||'',phone:recipient.phone||lead.phone||'',officeAddress:lead.billingAddress||recipient.address||lead.address||'',serviceAddress:recipient.address||lead.address||'',subject:`Quotation for ${serviceLabel(lead)||'pest control services'}`,introduction:format==='exporter'?'Sir/Mam, Please find the pest control services charges as per below.':'We thank you for inviting us to quote for Pest Control services. As per discussion with you, we are pleased to submit our quotation for the same.',treatments:[line],extras:[],billingBasis:'',notes:'',terms:PEST_TERMS[format].map((content,index)=>({id:`${format}-${index}`,text:content,selected:true})),signatory:'Dushyant Tyagi',includeSignature:true};
}
// Keep separate drafts in the UI when switching format; both share these contact fields.
export const PEST_CONTACT_FIELDS=['customer','contact','email','phone','officeAddress','serviceAddress','subject','introduction','signatory'];
export function pestSubtotal(draft){
 const cents=value=>Math.round((Number(value)+Number.EPSILON)*100);
 return ((draft.treatments||[]).reduce((sum,line)=>sum+cents(line.charge)+cents(line.otherCharge||0),0)+(draft.extras||[]).filter(line=>line.included).reduce((sum,line)=>sum+Math.round(Number(line.quantity)*cents(line.rate)),0))/100;
}
export function pestDiscount(amount,mode,value){
 const input=Number(value);
 if(!['percentage','fixed'].includes(mode)||value===''||!Number.isFinite(input)||input<0||input>(mode==='fixed'?amount:100))return {error:mode==='fixed'?'Enter a discount amount from zero up to the service subtotal.':'Enter a discount percentage from zero to 100.'};
 return {percent:mode==='fixed'?(amount?input/amount*100:0):input,value:input,mode};
}
// Template conditions follow explicit commercial fields until Sales edits that
// condition's wording. A manually edited clause is always retained verbatim.
export function alignPestTerms(draft,quote){
 return {...draft,terms:draft.terms.map(term=>{
  const managed=term.managedBy??(term.text===PEST_TERMS[draft.format][12]?'payment':term.text===PEST_TERMS[draft.format][13]?'tax':'');
  if(!managed)return term;
  let wording=term.text;
  if(managed==='payment')wording=quote.paymentTerms||Number(quote.advance)>0?`Payment terms: ${Number(quote.advance)>0?`${quote.advance}% advance. `:''}${quote.paymentTerms||'Balance after completion of work.'}`:PEST_TERMS[draft.format][12];
  if(managed==='tax')wording=quote.taxPercent===null||quote.taxPercent===undefined||quote.taxPercent===''?'GST will be applicable at actual.':`GST will be applicable at ${quote.taxPercent}%.`;
  return {...term,text:wording,managedBy:managed};
 })};
}
export function parsePestQuotation(input){
 let draft;try{draft=typeof input==='string'?JSON.parse(input):structuredClone(input);}catch{return {error:'Reopen the quotation and try again; its template data could not be read.'};}
 if(!draft||!PEST_FORMATS.some(([id])=>id===draft.format))return {error:'Select the exporter or detailed quotation format.'};
 if(!Array.isArray(draft.treatments)||!draft.treatments.length||draft.treatments.length>30||!Array.isArray(draft.extras)||draft.extras.length>30)return {error:'Add between 1 and 30 treatments, with up to 30 additional items.'};
 if(!text(draft.customer)||!text(draft.serviceAddress)||!text(draft.officeAddress)||!text(draft.subject)||!text(draft.signatory))return {error:'Enter the customer, office address, service address, subject and signatory.'};
 if(text(draft.email)&&!/^\S+@\S+\.\S+$/.test(text(draft.email)))return {error:'Enter a valid quotation recipient email.'};
 const validMoney=value=>value!==''&&value!==null&&value!==undefined&&Number.isFinite(Number(value))&&Number(value)>=0;
 for(const [index,line]of draft.treatments.entries()){
  if(!line||!text(line.service)||!text(line.frequency)||!text(line.specification)||!validMoney(line.charge)||!validMoney(line.otherCharge??0)||!Number.isFinite(Number(line.quantity))||Number(line.quantity)<=0)return {error:`Treatment ${index+1}: enter the service, frequency, specification, charges and a quantity above zero.`};
  if(line.rate!==''&&line.rate!==undefined&&line.rate!==null&&!validMoney(line.rate))return {error:`Treatment ${index+1}: enter a non-negative rate or leave the optional rate blank.`};
  if(line.rateId&&(!validMoney(line.rate)||!text(line.unit)||Math.abs(Number(line.charge)-Number(line.rate)*Number(line.quantity))>.01))return {error:`Treatment ${index+1}: charges must match the approved rate multiplied by quantity.`};
 }
 for(const [index,line]of draft.extras.entries())if(!line||!text(line.description)||!text(line.unit)||!validMoney(line.rate)||!Number.isFinite(Number(line.quantity))||Number(line.quantity)<=0)return {error:`Additional item ${index+1}: enter a description, unit, rate and quantity above zero.`};
 if(!Array.isArray(draft.terms)||draft.terms.length>60||draft.terms.some(term=>!term||typeof term!=='object'||term.selected&&!text(term.text)))return {error:'Enter wording for selected conditions, or deselect them.'};
 if(draft.includeSignature&&text(draft.signatory).toLowerCase()!=='dushyant tyagi')return {error:'The company signature artwork belongs to Dushyant Tyagi. Turn off that signature when entering a different signatory.'};
 const strings=[...PEST_CONTACT_FIELDS,'billingBasis','notes'],lineFields=[...new Set(Object.values(TREATMENT_FIELDS).flat().map(([key])=>key)), 'unit','rateId'];
 if(strings.some(key=>text(draft[key]).length>4000)||draft.treatments.some(line=>lineFields.some(key=>text(line[key]).length>4000))||draft.terms.some(term=>text(term.text).length>4000)||draft.extras.some(line=>text(line.description).length>4000))return {error:'Keep each text field or condition within 4,000 characters.'};
 const normalized={version:1,format:draft.format,includeSignature:!!draft.includeSignature,...Object.fromEntries(strings.map(key=>[key,text(draft[key])])),treatments:draft.treatments.map(line=>({id:text(line.id)||crypto.randomUUID(),...Object.fromEntries(lineFields.map(key=>[key,text(line[key])])),rate:line.rate===''||line.rate===undefined||line.rate===null?'':Number(line.rate),quantity:Number(line.quantity),charge:Number(line.charge),otherCharge:Number(line.otherCharge||0)})),extras:draft.extras.map(line=>({id:text(line.id)||crypto.randomUUID(),description:text(line.description),unit:text(line.unit),quantity:Number(line.quantity),rate:Number(line.rate),included:!!line.included})),terms:draft.terms.map(term=>({id:text(term.id)||crypto.randomUUID(),text:text(term.text),selected:!!term.selected,...(['payment','tax',''].includes(term.managedBy)?{managedBy:term.managedBy}:{})}))};
 const amount=pestSubtotal(normalized);if(!Number.isFinite(amount)||amount<=0||amount>1e12)return {error:'Enter a quotation total above zero and below INR 1 trillion.'};
 return {draft:normalized,amount};
}
