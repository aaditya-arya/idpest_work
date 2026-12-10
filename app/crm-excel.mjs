export const EXCEL_MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const LEAD_COLUMNS=[['customer','Customer'],['onBehalf','Individual / Company'],['contact','Contact person'],['phone','Phone'],['email','Email'],['address','Service address'],['source','Lead source'],['service','Service'],['serviceVariant','Service option'],['followUp','Next follow-up'],['notes','Requirements / notes']];
const book=async()=>{const excel=await import('exceljs');return new (excel.default||excel).Workbook();};
const isoDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
const safeDate=value=>isoDate(value)?new Date(value+'T00:00:00Z'):value;
function styleTable(sheet,headers,headerRow,lastRow){
 sheet.views=[{state:'frozen',ySplit:headerRow}];sheet.autoFilter={from:{row:headerRow,column:1},to:{row:Math.max(headerRow,lastRow),column:headers.length}};
 headers.forEach((heading,index)=>{sheet.getColumn(index+1).width=/notes|address|reason|requirement|customer|service/i.test(heading)?34:23;});
 const row=sheet.getRow(headerRow);row.height=27;row.eachCell(cell=>{cell.font={name:'Calibri',size:11,bold:true,color:{argb:'FFFFFFFF'}};cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FF244B3E'}};cell.alignment={vertical:'middle',wrapText:true};});
 for(let index=headerRow+1;index<=lastRow;index++){sheet.getRow(index).eachCell(cell=>{cell.font={name:'Calibri',size:11};cell.alignment={vertical:'top',wrapText:true};if(index%2===0)cell.fill={type:'pattern',pattern:'solid',fgColor:{argb:'FFF0F5F2'}};});sheet.getRow(index).height=36;}
 sheet.pageSetup={orientation:'landscape',fitToPage:true,fitToWidth:1,fitToHeight:0};
}
export async function leadWorkbook(rows=[]){
 const workbook=await book();workbook.creator='ID Pest CRM';const sheet=workbook.addWorksheet('Leads');sheet.addRow(LEAD_COLUMNS.map(([,title])=>title));
 for(const lead of rows)sheet.addRow(LEAD_COLUMNS.map(([key])=>key==='followUp'?safeDate(lead[key]||''):String(lead[key]??'')));
 for(let row=2;row<=rows.length+1;row++){sheet.getCell(row,4).numFmt='@';sheet.getCell(row,10).numFmt='dd mmm yyyy';}
 styleTable(sheet,LEAD_COLUMNS.map(([,title])=>title),1,rows.length+1);
 const instructions=workbook.addWorksheet('Instructions');for(const line of ['CRM lead import','Required: Customer, Individual / Company, Phone, Service address and Lead source.','Use Company or Individual in the customer type column.','Next follow-up accepts an Excel date or YYYY-MM-DD. Phone numbers remain text.','Up to 200 rows per import. Existing customer / phone / type duplicates are skipped.','Formulas are not accepted. Use plain values.'])instructions.addRow([line]);instructions.getColumn(1).width=105;
 return new Uint8Array(await workbook.xlsx.writeBuffer());
}
export async function parseLeadWorkbook(bytes){
 if(bytes.byteLength>2_000_000)return {error:'Choose an Excel workbook smaller than 2 MB.'};
 try{
  const workbook=await book();await workbook.xlsx.load(bytes);const sheet=workbook.getWorksheet('Leads')||workbook.worksheets[0];if(!sheet)return {error:'The workbook has no lead worksheet.'};if(sheet.rowCount>201||sheet.columnCount>30)return {error:'Import up to 200 lead rows using the template columns.'};
  const mapping=new Map(LEAD_COLUMNS.flatMap(([key,title])=>[[key.toLowerCase(),key],[title.toLowerCase(),key]])),headers=[];
  sheet.getRow(1).eachCell({includeEmpty:true},cell=>headers.push(mapping.get(String(cell.value||'').trim().toLowerCase())||''));
  if(headers.some(key=>!key)||new Set(headers).size!==headers.length||!['customer','onBehalf','phone','address','source'].every(key=>headers.includes(key)))return {error:'Use the lead template column headings. Customer, Individual / Company, Phone, Service address and Lead source are required.'};
  const rows=[];
  for(let index=2;index<=sheet.rowCount;index++){
   const row={};let populated=false;
   for(const [column,key]of headers.entries()){
    const cell=sheet.getCell(index,column+1),value=cell.value;
    if(value&&typeof value==='object'&&!(value instanceof Date))return {error:`Row ${index}: use plain values, not formulas, links or rich text.`};
    if(value!==null&&value!=='')populated=true;
    if(key==='followUp'&&value instanceof Date)row[key]=value.toISOString().slice(0,10);
    else if(key==='followUp'&&value&& !isoDate(String(value)))return {error:`Row ${index}: use an Excel date or YYYY-MM-DD for Next follow-up.`};
    else if(key==='phone'&&typeof value==='number')row[key]=String(value);
    else row[key]=String(value??'').trim();
   }
   if(populated)rows.push(row);
  }
  if(!rows.length)return {error:'Add at least one lead below the column headings.'};return {rows};
 }catch{return {error:'This Excel file could not be read. Use a valid .xlsx lead workbook.'};}
}
export async function reportWorkbook(report,filters={}){
 if(report.error)throw Error(report.error);const workbook=await book();workbook.creator='ID Pest CRM';const sheet=workbook.addWorksheet('Report');
 sheet.addRow([report.title]);sheet.getCell('A1').font={name:'Calibri',size:18,bold:true,color:{argb:'FF244B3E'}};sheet.addRow([report.description]);sheet.addRow(['Filters: '+Object.entries(filters).map(([key,value])=>`${key}: ${value||'All time'}`).join(' | ')]);sheet.addRow([]);sheet.addRow(report.headers);
 for(const record of report.rows){const values=record.exportValues||record.values;sheet.addRow(values.map((value,index)=>{
  const type=report.columnTypes?.[index];if(type==='date')return safeDate(value);if(type==='money'&&typeof value!=='number')return Number(String(value).replace(/[^\d.-]/g,''))||0;return typeof value==='number'?value:String(value??'');
 }));}
 styleTable(sheet,report.headers,5,report.rows.length+5);for(let row=6;row<=report.rows.length+5;row++)for(const [index,type]of (report.columnTypes||[]).entries()){if(type==='date')sheet.getCell(row,index+1).numFmt='dd mmm yyyy';if(type==='money')sheet.getCell(row,index+1).numFmt='"INR "#,##0.00';}
 const summary=workbook.addWorksheet('Applied filters');summary.addRow(['Filter','Selection']);for(const [key,value]of Object.entries(filters))summary.addRow([key,value||'All time']);summary.addRow(['Generated at',new Date()]);summary.getCell(summary.rowCount,2).numFmt='dd mmm yyyy hh:mm';styleTable(summary,['Filter','Selection'],1,summary.rowCount);summary.getColumn(2).width=55;
 return new Uint8Array(await workbook.xlsx.writeBuffer());
}
export function downloadExcel(bytes,name){const url=URL.createObjectURL(new Blob([bytes],{type:EXCEL_MIME})),link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}
