import {PDFDocument,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {commercialTotals} from './sales-pricing.mjs';
import {parsePestQuotation,alignPestTerms,TREATMENT_FIELDS,pestSubtotal} from './pest-quotation.mjs';
import {parseFumigationQuotation,quotationTotals,lineAmount} from './fumigation-quotation.mjs';
import {quotationPreviewDraft} from './quotation-preview.mjs';

export const QUOTATION_ASSETS=['Carlito-Regular.ttf','Carlito-Bold.ttf','detailed-cover.png','detailed-footer.png','company-profile.png','detailed-header.png','exporter-header.png','exporter-rail.png','detailed-signature.png','exporter-signature.png'];
const assetCache=new Map();
export async function loadQuotationAssets(names=QUOTATION_ASSETS){
 return Object.fromEntries(await Promise.all(names.map(async name=>{
  if(!assetCache.has(name))assetCache.set(name,fetch(`/quotation-assets/${name}`,{signal:AbortSignal.timeout(10000)}).then(response=>{if(!response.ok)throw Error('The company quotation artwork could not be loaded. Please try again.');return response.arrayBuffer();}).catch(error=>{assetCache.delete(name);throw error;}));
  return [name,await assetCache.get(name)];
 })));
}
const money=value=>new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value)||0);
const dated=value=>/^\d{4}-\d{2}-\d{2}$/.test(value||'')?value.split('-').reverse().join('.'):(value||'');

// Shared by browser downloads and PDF layout tests. All business text is drawn
// as embedded-font text; the original company artwork is kept at its source scale.
export async function createPestQuotationPDF({quote,assets,preview=false,onSection=()=>{}}){
 if(preview)quote=quotationPreviewDraft(quote);
 const parsed=preview?{draft:quote.pest,amount:quote.amount}:parsePestQuotation(quote.pest);if(parsed.error)throw Error(parsed.error);
 const draft=alignPestTerms(parsed.draft,quote);
 if(!Number.isFinite(Number(quote.amount))||Math.abs(Number(quote.amount)-parsed.amount)>.01)throw Error('The quotation total no longer matches its treatment charges. Save the quotation again.');
 if(!Number.isFinite(Number(quote.discount))||Number(quote.discount)<0||Number(quote.discount)>100||!Number.isFinite(Number(quote.extraCharges||0))||Number(quote.extraCharges||0)<0||quote.taxPercent!==null&&quote.taxPercent!==undefined&&(!Number.isFinite(Number(quote.taxPercent))||Number(quote.taxPercent)<0||Number(quote.taxPercent)>100))throw Error('Check the discount, tax and additional charges before downloading.');
 const imageNames=draft.format==='detailed'?['detailed-cover.png','detailed-footer.png','company-profile.png','detailed-header.png','detailed-signature.png']:['exporter-header.png','exporter-rail.png','exporter-signature.png'];
 assets??=await loadQuotationAssets(['Carlito-Regular.ttf','Carlito-Bold.ttf',...imageNames]);
 const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
 // Keep complete font glyph tables: Carlito subsetting can produce missing
 // painted glyphs even when extracted PDF text is correct.
 const fontOptions={subset:false,features:{liga:false,clig:false,rlig:false,calt:false}},regular=await pdf.embedFont(assets['Carlito-Regular.ttf'],fontOptions),bold=await pdf.embedFont(assets['Carlito-Bold.ttf'],fontOptions);
 const images=Object.fromEntries(await Promise.all(imageNames.map(async name=>[name,await pdf.embedPng(assets[name])])));
 const detailed=draft.format==='detailed',W=detailed?595.32:595.44,H=detailed?841.92:841.68,left=detailed?43.7:45,right=548,bottom=780,base=detailed?12:10,spacing=detailed?14.65:12.2;
 const allowed=new Set(regular.getCharacterSet()),clean=value=>String(value??'').replace(/\r\n?/g,'\n').replace(/\t/g,'  ');
 function check(text){for(const char of text)if(char!=='\n'&&!allowed.has(char.codePointAt(0)))throw Error(`The PDF font cannot render “${char}”. Update that character before downloading.`);return text;}
 function lines(value,width,size=base,font=regular){
  const result=[];for(const paragraph of check(clean(value)).split('\n')){
   let current='';for(const word of paragraph.split(/\s+/).filter(Boolean)){
    if(font.widthOfTextAtSize((current?current+' ':'')+word,size)<=width){current+=(current?' ':'')+word;continue;}
    if(current)result.push(current);current='';
    for(const char of word){if(current&&font.widthOfTextAtSize(current+char,size)>width){result.push(current);current='';}current+=char;}
   }result.push(current);
  }return result;
 }
 let page,y;
 const draw=(value,x,top,{size=base,font=regular,width,lineHeight=spacing}={})=>{
  const wrapped=width?lines(value,width,size,font):[check(clean(value))];
  for(const [index,text]of wrapped.entries())if(text)page.drawText(text,{x,y:H-top-size-index*lineHeight,size,font,color:rgb(0,0,0)});
  return top+wrapped.length*lineHeight;
 };
 const image=(name,x,top,width,height)=>page.drawImage(images[name],{x,y:H-top-height,width,height});
 const rule=(top,dashed=false)=>page.drawLine({start:{x:left,y:H-top},end:{x:right,y:H-top},thickness:.55,color:rgb(.25,.25,.25),...(dashed?{dashArray:[2,1]}:{})});
 function nextPage(){page=pdf.addPage([W,H]);if(detailed)image('detailed-header.png',0,0,595.32,81);else{image('exporter-header.png',35,10,440,84);image('exporter-rail.png',0,0,22,H);}y=detailed?89:104;return page;}
 function continuation(){draw('Contd...',left,bottom+23,{size:9});nextPage();}
 function ensure(height){if(y+height>bottom)continuation();}
 function paragraph(value,{size=base,font=regular,indent=left,width=right-indent,gap=5}={}){
  for(const text of lines(value,width,size,font)){ensure(spacing);draw(text,indent,y,{size,font});y+=spacing;}y+=gap;
 }
 function heading(value){ensure(30);paragraph(value,{font:bold,gap:10});}
 function pair(label,value,{emphasis=false}={}){
  if(value===undefined||value===null||value==='')return;
  const labelWidth=134,valueX=180,valueLines=lines(': '+clean(value),right-valueX),labelLines=lines(label,labelWidth),count=Math.max(valueLines.length,labelLines.length);
  for(let i=0;i<count;i++){ensure(spacing);if(i<labelLines.length)draw(labelLines[i],left,y,{font:detailed&&!emphasis?regular:bold});if(i<valueLines.length)draw(valueLines[i],valueX,y,{font:emphasis?bold:regular});y+=spacing;}
 }
 const basis=draft.billingBasis?' '+draft.billingBasis:'';
 const charges=value=>'INR '+money(value);
 if(detailed){
  page=pdf.addPage([W,H]);image('detailed-cover.png',96,188,384,97);image('detailed-footer.png',36,750,522,65);
  onSection('customer',0);
  draw('DATE : '+dated(quote.issuedOn),385,90,{size:18,font:bold});
  if(quote.number)draw(quote.number,385,114,{size:11});
  const title='PEST CONTROL TREATMENT PROPOSAL',titleSize=16;
  draw(title,(W-bold.widthOfTextAtSize(title,titleSize))/2,324,{size:titleSize,font:bold});
  page.drawLine({start:{x:167,y:H-341},end:{x:432,y:H-341},thickness:.7});
  // Fit the two address blocks to the reference cover without truncating names.
  let size=16,office,site;
  do{office=lines(draft.customer+'\n'+draft.officeAddress,455,size,bold);site=lines(draft.customer+'\n'+draft.serviceAddress,455,size,bold);if((office.length+site.length+4)*size*1.22<=345)break;size-=.5;}while(size>9);
  const cover=page;let top=383;
  for(const [label,content]of [['Office Address :',office],['Service Location :',site]]){
   if(label.startsWith('Service')&&page===cover)top=Math.max(502,top);
   for(const text of [label,...content]){if(top+size*1.22>730){nextPage();top=100;}draw(text,72,top,{size,font:bold});top+=size*1.22;}top+=25;
  }
  page=pdf.addPage([W,H]);image('company-profile.png',0,0,W,H);
  nextPage();onSection('services',pdf.getPageCount()-1);heading('SUB: '+draft.subject);paragraph(draft.introduction);y+=10;draw('TREATMENT DETAIL',205,y,{size:14,font:bold});y+=31;
 }else{
  onSection('customer',0);onSection('services',0);
  nextPage();const title='PEST CONTROL QUOTATION';draw(title,(W-bold.widthOfTextAtSize(title,12))/2,102,{size:12,font:bold});
  y=141;draw('Dated : '+dated(quote.issuedOn),440,y,{size:10});if(quote.number)draw(quote.number,440,y+13,{size:10});draw('To',left,y);y+=12.2;
  paragraph(draft.customer,{font:bold,width:375,gap:0});paragraph(draft.officeAddress,{width:375,gap:0});
  if(draft.contact)paragraph('Kind Attn. : '+draft.contact,{gap:0});if(draft.email)paragraph('Email : '+draft.email,{gap:0});if(draft.phone)paragraph('Phone : '+draft.phone,{gap:0});
  paragraph(draft.introduction||'Sir/Mam, please find the pest control service charges below.',{gap:18});
 }
 for(const [index,treatment]of draft.treatments.entries()){
  const entries=TREATMENT_FIELDS[draft.format].filter(([key])=>key!=='rodentBoxes'||treatment[key]);
  // Keep short service blocks together; long blocks flow onto branded continuation pages.
  const height=entries.reduce((sum,[key,label])=>sum+Math.max(lines(label,134).length,lines(': '+(treatment[key]||'-'),368).length)*spacing,0)+spacing*4;
  if(height<300)ensure(height);
  for(const [key,label]of entries)pair(key==='service'&&!detailed?`${index+1}. Pest Control Service`:label,treatment[key]||'-',{emphasis:key==='service'});
  if(detailed)pair('Rate',treatment.rate===''?'-':charges(treatment.rate)+(treatment.unit?' / '+treatment.unit:''));
  pair('Service Charges',charges(treatment.charge)+basis,{emphasis:!detailed});
  if(detailed||Number(treatment.otherCharge)>0)pair('Other Charges',charges(treatment.otherCharge||0));
  y+=8;ensure(12);rule(y,!detailed);y+=16;
 }
 if(detailed){nextPage();onSection('pricing',pdf.getPageCount()-1);heading('**Note');if(draft.notes)paragraph(draft.notes);y+=6;heading('TOTAL SERVICE CHARGES');}
 else{pair('Area to be treated',draft.serviceAddress);y+=7;ensure(10);rule(y,true);y+=12;}
 ensure((8+(quote.paymentTerms?1:0)+(Number(quote.advance)>0?1:0))*spacing+20);
 if(!detailed)onSection('pricing',pdf.getPageCount()-1);
 const subtotal=pestSubtotal(draft),totals=commercialTotals(quote);
 pair(detailed?'Total service charges':'Total Treatment Charges',charges(subtotal)+basis,{emphasis:true});
 if(Number(quote.discount)>0)pair(detailed?'Discount':'Service Combination Disc.',charges(subtotal*Number(quote.discount)/100),{emphasis:true});
 pair(detailed?'Net service charges':'Net Treatment Charges',charges(subtotal*(1-Number(quote.discount||0)/100))+basis,{emphasis:true});
 if(Number(quote.extraCharges)>0)pair('Additional charges',charges(quote.extraCharges));
 pair(quote.taxPercent===null||quote.taxPercent===undefined?'GST':'GST ('+quote.taxPercent+'%)',totals.tax===null?'Applicable at actual':charges(totals.tax));
 pair(totals.tax===null?'Total before GST':'Grand total',charges(totals.total),{emphasis:true});
 if(quote.paymentTerms)pair('Payment terms',quote.paymentTerms);if(Number(quote.advance)>0)pair('Advance',quote.advance+'%');pair('Valid until',dated(quote.expiry));
 if(draft.extras.length){y+=10;heading('Other One Time Charges');for(const item of draft.extras)pair(item.description,charges(item.rate)+' / '+item.unit+' x '+item.quantity+' = '+charges(Number(item.rate)*Number(item.quantity))+(item.included?' (included in total)':' (optional, excluded from total)'));}
 if(!detailed&&draft.notes){y+=8;heading('Note');paragraph(draft.notes);}
 nextPage();onSection('terms',pdf.getPageCount()-1);heading('TERMS & CONDITIONS');
 for(const [index,term]of draft.terms.filter(term=>term.selected).entries()){
  const wrapped=lines(term.text,right-(detailed?79.7:63));ensure(Math.min(wrapped.length*spacing,90));draw((index+1)+'.',detailed?61.7:left,y);for(const text of wrapped){ensure(spacing);draw(text,detailed?79.7:63,y);y+=spacing;}y+=3;
 }
 ensure(145);const signX=detailed?72:45;y+=23;paragraph(detailed?'Thanks & Regards':'Yours Truly',{indent:signX});y+=8;paragraph('For, ID PEST CONTROL SERVICES.',{indent:signX,font:bold});
 if(draft.includeSignature){image(detailed?'detailed-signature.png':'exporter-signature.png',detailed?72:52.4,y,detailed?80.53:51.6,detailed?55.25:35.4);y+=detailed?58:39;}else y+=34;
 paragraph(draft.signatory,{indent:signX});
 if(!detailed){rule(806,true);draw('Office Address : 405, Tryksha Desire, Opp. Shivshakti Nagar BRTS, Chandkheda, Ahmedabad-382424',left,812,{size:9});page=pdf.addPage([W,H]);draw('Branches : Mundra, Morbi, Unjha,',left,87,{size:11,font:bold});}
 pdf.setTitle(`${quote.number||'Quotation'} - ${draft.customer}`);pdf.setAuthor('ID Pest Control Services');pdf.setSubject(draft.subject);pdf.setCreator('ID Pest Sales workspace');
 if(preview)for(const sheet of pdf.getPages())sheet.drawText('DRAFT - LIVE PREVIEW',{x:245,y:10,size:8,font:regular,color:rgb(.5,.5,.5)});
 return pdf.save();
}

export async function createFumigationQuotationPDF({quote,assets,preview=false,onSection=()=>{}}){
 if(preview)quote=quotationPreviewDraft(quote);
 const parsed=preview?{draft:quote.fumigation}:parseFumigationQuotation(quote.fumigation);if(parsed.error)throw Error(parsed.error);
 if(!Number.isFinite(Number(quote.amount))||Math.abs(Number(quote.amount)-quotationTotals(parsed.draft).subtotal)>.01)throw Error('The quotation total no longer matches its service charges. Save the quotation again.');
 if(!Number.isFinite(Number(quote.discount))||Number(quote.discount)<0||Number(quote.discount)>100||!Number.isFinite(Number(quote.extraCharges||0))||Number(quote.extraCharges||0)<0||quote.taxPercent!==null&&quote.taxPercent!==undefined&&(!Number.isFinite(Number(quote.taxPercent))||Number(quote.taxPercent)<0||Number(quote.taxPercent)>100))throw Error('Check the discount, tax and additional charges before downloading.');
 const draft=parsed.draft,recipient=quote.recipient||{},pdf=await PDFDocument.create();assets??=await loadQuotationAssets();pdf.registerFontkit(fontkit);
 const fontOptions={subset:false,features:{liga:false,clig:false,rlig:false,calt:false}},font=await pdf.embedFont(assets['Carlito-Regular.ttf'],fontOptions),bold=await pdf.embedFont(assets['Carlito-Bold.ttf'],fontOptions),logo=await pdf.embedPng(assets['exporter-header.png']);
 const W=842,H=595,left=32,right=810,bottom=548;let page,y;
 const wrap=(value,width,size=10)=>{const result=[];for(const paragraph of String(value??'').split('\n')){let line='';for(const word of paragraph.split(/\s+/)){if(font.widthOfTextAtSize(line+(line?' ':'')+word,size)>width&&line){result.push(line);line='';}for(const character of word){if(font.widthOfTextAtSize(line+character,size)>width&&line){result.push(line);line='';}line+=character;}line+=' ';}result.push(line.trim());}return result;};
 const text=(value,x,top,size=10,strong=false)=>page.drawText(String(value??''),{x,y:H-top-size,size,font:strong?bold:font});
 const next=()=>{page=pdf.addPage([W,H]);page.drawImage(logo,{x:32,y:H-86,width:440,height:84});text('FUMIGATION QUOTATION',555,30,16,true);text(quote.number||'Draft',555,54,11);text('Issued: '+dated(quote.issuedOn)+'   Valid: '+dated(quote.expiry),555,71,10);y=104;};
 const ensure=height=>{if(y+height>bottom)next();};
 const paragraph=(value,strong=false)=>{for(const line of wrap(value,right-left,11)){ensure(14);text(line,left,y,11,strong);y+=14;}y+=7;};
 next();onSection('customer',0);paragraph([recipient.customer,recipient.contact,recipient.address,[recipient.phone,recipient.email].filter(Boolean).join(' | ')].filter(Boolean).join('\n'));if(quote.scope)paragraph(quote.scope);
 function table(lines,packing){
  const headers=packing?['Particular','Service type','Material','Size','Rate','Rate per','Qty','Amount','Remarks']:['Particular','Fumigant','Dose rate','Rate','Rate per','Qty','Amount','Country','Remarks'];
  const widths=[120,65,80,64,75,40,76,68,190];widths[8]=right-left-widths.slice(0,8).reduce((sum,n)=>sum+n,0);
  const header=()=>{let x=left;for(let i=0;i<headers.length;i++){page.drawRectangle({x,y:H-y-29,width:widths[i],height:29,color:rgb(.93,.96,.94),borderColor:rgb(.7,.76,.72),borderWidth:.4});text(headers[i],x+5,y+7,9,true);x+=widths[i];}y+=29;};
  ensure(75);paragraph(packing?'PACKING & RELATED SERVICES':'SERVICE TYPE: FUMIGATION',true);header();if(!packing)onSection('services',pdf.getPageCount()-1);
  for(const line of lines){const values=packing?[line.particular,line.serviceType,line.material,line.size,line.rate===''?'-':money(line.rate),line.ratePer,line.quantity,money(lineAmount(line)||0),line.remarks]:[line.particular,line.fumigant,line.dose,line.rate===''?'-':money(line.rate),line.ratePer,line.quantity,money(lineAmount(line)||0),line.country,line.remarks];const cells=values.map((value,index)=>wrap(value||'-',widths[index]-10,9)),rows=Math.max(...cells.map(lines=>lines.length));let offset=0;
   if(y+Math.min(rows*12+12,bottom-133)>bottom){next();header();}
   while(offset<rows){let available=Math.floor((bottom-y-12)/12);if(available<1){next();header();available=Math.floor((bottom-y-12)/12);}const count=Math.min(rows-offset,available),height=count*12+12;let x=left;
    for(let col=0;col<cells.length;col++){page.drawRectangle({x,y:H-y-height,width:widths[col],height,borderColor:rgb(.75,.79,.76),borderWidth:.4});cells[col].slice(offset,offset+count).forEach((line,row)=>text(line,x+5,y+6+row*12,9));x+=widths[col];}y+=height;offset+=count;
    if(offset<rows){next();header();}
   }
  }y+=14;
 }
 onSection('services',pdf.getPageCount()-1);table(draft.lines,false);if(draft.notes)paragraph('Note: '+draft.notes);if(draft.packingLines.length)table(draft.packingLines,true);if(draft.packingNotes)paragraph('Packing note: '+draft.packingNotes);
 ensure(110);onSection('pricing',pdf.getPageCount()-1);const totals=commercialTotals(quote),subtotal=quotationTotals(draft).subtotal;
 paragraph('Subtotal: INR '+money(subtotal)+'     Discount: '+quote.discount+'%     Additional charges: INR '+money(quote.extraCharges||0),true);paragraph('GST: '+(totals.tax===null?'At actual':money(totals.tax))+'     '+(totals.tax===null?'Total before GST':'Grand total')+': INR '+money(totals.total),true);if(quote.paymentTerms)paragraph('Payment: '+quote.paymentTerms);
 ensure(90);onSection('terms',pdf.getPageCount()-1);paragraph('TERMS & CONDITIONS',true);for(const [index,term]of draft.terms.filter(term=>term.selected).entries())paragraph(`${index+1}. ${term.text}`);
 ensure(85);paragraph('Thanking you,');paragraph('For, '+draft.companyName,true);paragraph(draft.signatory);paragraph(draft.companyAddress);
 if(preview)for(const sheet of pdf.getPages())sheet.drawText('DRAFT - LIVE PREVIEW',{x:345,y:12,size:8,font,color:rgb(.5,.5,.5)});
 pdf.setTitle((quote.number||'Quotation')+' - '+(recipient.customer||'Fumigation'));pdf.setAuthor(draft.companyName);return pdf.save();
}
