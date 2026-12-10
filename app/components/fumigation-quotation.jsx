'use client';
import {useId} from 'react';
import {Plus,Trash2,FlaskConical,Package,FileText} from 'lucide-react';
import EditableLeadDropdown from './editable-lead-dropdown';
import WorkspaceSelect from './workspace-select';
import QuotationConditions from './quotation-conditions';
import {commercialTotals} from '../sales-pricing.mjs';
import {FUMIGATION_MASTER,PACKING_MASTER,newQuotationLine,quotationTotals,lineAmount,quotationMoney as money} from '../fumigation-quotation.mjs';

function Choice({label,options,value,onChange,required=false}) {
 return <EditableLeadDropdown label={label} options={options} value={value} onChange={onChange} required={required}/>;
}
function QuotationLine({line,index,packing,onChange,onRemove,canRemove,rates=[]}) {
 const id=useId(),master=packing?PACKING_MASTER:FUMIGATION_MASTER;
 const selected=rates.find(rate=>rate.id===line.rateId);
 const choice=(label,key,required=false)=><Choice label={label} options={master[key]||[]} value={line[key]} onChange={value=>onChange({...line,[key]:value})} required={required}/>;
 return <fieldset className="quotation-line"><legend>{packing?'Packing service':'Fumigation service'} {index+1}</legend>
  <div className="quotation-line-heading"><span>{line.particular||'Select a service particular'}</span><button type="button" className="quotation-icon-button" aria-label={`Remove ${packing?'packing':'fumigation'} line ${index+1}`} disabled={!canRemove} onClick={onRemove}><Trash2 size={17}/></button></div>
  <div className="quotation-line-fields">
   {!packing&&rates.length>0&&<label>Approved rate<WorkspaceSelect value={line.rateId||''} onChange={event=>{const rate=rates.find(item=>item.id===event.target.value);onChange({...line,rateId:rate?.id||'',...(rate?{rate:rate.rate,ratePer:rate.unit,quantity:Math.max(Number(line.quantity)||1,rate.minimum)}:{})});}}><option value="">Select rate / manual entry</option>{rates.map(rate=><option value={rate.id} key={rate.id}>{rate.code} · {money(rate.rate)} · {rate.unit}</option>)}</WorkspaceSelect></label>}
   {choice('Service particular','particular',true)}
   {packing?<>{choice('Service type','serviceType')}{choice('Material','material')}{choice('Size','size')}</>:<>{choice('Fumigant','fumigant')}{choice('Dose rate','dose')}{choice('Country','country')}</>}
   <label htmlFor={`${id}-rate`}>Rate (₹)<input id={`${id}-rate`} aria-label={`Rate for ${packing?'packing':'fumigation'} line ${index+1}`} type="number" min="0" step="0.01" required readOnly={!!selected} value={line.rate} onChange={event=>onChange({...line,rate:event.target.value})} placeholder="Enter rate"/></label>
   {selected?<label>Rate per<input readOnly value={selected.unit}/></label>:choice('Rate per','ratePer',true)}
   <label htmlFor={`${id}-quantity`}>Quantity<input id={`${id}-quantity`} type="number" min={selected?.minimum||'0.001'} step="0.001" required value={line.quantity} onChange={event=>onChange({...line,quantity:event.target.value})}/></label>
   {packing?<label htmlFor={`${id}-remarks`}>Remarks (optional)<input id={`${id}-remarks`} value={line.remarks} onChange={event=>onChange({...line,remarks:event.target.value})} placeholder="Add a remark"/></label>:choice('Remarks (optional)','remarks')}
  </div>
  <div className="quotation-line-total"><small>Quantity × rate per selected unit</small><strong>{line.rate===''?'Rate not entered':money(lineAmount(line)||0)}</strong></div>
 </fieldset>;
}

export function FumigationQuotationEditor({draft,onChange,discount,preview,rates=[],wizard=false,step}) {
 const totals=quotationTotals(draft,discount),terms=draft.terms;
 const change=(key,value)=>onChange({...draft,[key]:value});
 const updateLine=(key,index,line)=>change(key,draft[key].map((item,i)=>i===index?line:item));
 const section=(packing=false)=>{
  const key=packing?'packingLines':'lines',Icon=packing?Package:FlaskConical;
  return <section className="quotation-editor-section" data-quote-step={wizard?'services':undefined} hidden={wizard&&step!=='services'}><div className="quotation-section-heading"><div><Icon size={21}/><h3>{packing?'Packing & related services':'Fumigation services'}</h3></div><button type="button" onClick={()=>change(key,[...draft[key],newQuotationLine(packing)])}><Plus size={16}/>Add {packing?'packing':'service'} line</button></div>
   {!packing&&<p className="form-intro">Choose each field independently. Enter quantities in the selected rate unit; no fumigant or dose is chosen automatically.</p>}
   {draft[key].map((line,index)=><QuotationLine key={line.id} line={line} index={index} packing={packing} rates={packing?[]:rates} onChange={value=>updateLine(key,index,value)} canRemove={packing||draft[key].length>1} onRemove={()=>change(key,draft[key].filter((_,i)=>i!==index))}/>)}
   {packing&&!draft[key].length&&<p className="quotation-empty">Add palletization, lashing, choking or other related work only when required.</p>}
   {(!packing||draft[key].length>0)&&<label>{packing?'Packing note (optional)':'Fumigation note (optional)'}<textarea value={draft[packing?'packingNotes':'notes']} onChange={event=>change(packing?'packingNotes':'notes',event.target.value)} placeholder="Add a note for this section"/></label>}
  </section>;
 };
 return <div className="fumigation-quotation-editor">
  <input type="hidden" name="fumigationQuotation" value={JSON.stringify(draft)}/><input type="hidden" name="amount" value={totals.subtotal}/>
  {section()}{section(true)}
  <section data-quote-step={wizard?'terms':undefined} hidden={wizard&&step!=='terms'}><QuotationConditions terms={terms} onChange={value=>change('terms',value)} max={100}/></section>
  <details className="quotation-conditions" data-quote-step={wizard?'terms':undefined} hidden={wizard&&step!=='terms'} open={wizard||undefined}><summary>Letterhead & signatory</summary><div className="formgrid"><label>Company name<input required value={draft.companyName} onChange={event=>change('companyName',event.target.value)}/></label><label>Authorized signatory<input required value={draft.signatory} onChange={event=>change('signatory',event.target.value)}/></label></div><label>Company address<textarea value={draft.companyAddress} onChange={event=>change('companyAddress',event.target.value)}/></label></details>
  {!wizard&&<><div className="quotation-summary" aria-live="polite"><div><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div><div><span>Discount ({discount||0}%)</span><strong>− {money(totals.discount)}</strong></div><div className="quotation-net"><span>Total before applicable taxes</span><strong>{money(totals.total)}</strong></div></div>
  <details className="quotation-preview-toggle"><summary><FileText size={18}/>Preview quotation</summary>{preview}</details></>}
 </div>;
}

function QuoteTable({lines,packing=false}) {
 const headers=packing?['Service particular','Service type','Material','Size','Rate','Rate per','Quantity','Amount','Remarks']:['Service particular','Fumigant','Dose rate','Rate','Rate per','Quantity','Amount','Country','Remarks'];
 return <div className="quotation-table-scroll" tabIndex={0} role="region" aria-label={packing?'Packing quotation line items':'Fumigation quotation line items'}><table className="quotation-table"><thead><tr>{headers.map(label=><th scope="col" key={label}>{label}</th>)}</tr></thead><tbody>{lines.map(line=><tr key={line.id}>
  <th scope="row">{line.particular||'Not selected'}</th>{packing?<><td>{line.serviceType||'—'}</td><td>{line.material||'—'}</td><td>{line.size||'—'}</td></>:<><td>{line.fumigant||'—'}</td><td>{line.dose||'—'}</td></>}
  <td className="quotation-number">{line.rate===''?'Not entered':money(line.rate)}</td><td>{line.ratePer||'—'}</td><td className="quotation-number">{line.quantity}</td><td className="quotation-number">{line.rate===''?'—':money(lineAmount(line)||0)}</td>{!packing&&<td>{line.country||'—'}</td>}<td>{line.remarks||'—'}</td>
 </tr>)}</tbody></table></div>;
}
export function FumigationQuotationPreview({lead,quote,owner}) {
 const draft=quote.fumigation,recipient=quote.recipient||lead,totals=quotationTotals(draft,quote.discount),terms=draft.terms.filter(term=>term.selected);
 const commercial=commercialTotals(quote);
 return <article className="fumigation-quotation-document" aria-label="Fumigation quotation">
  <header className="quotation-letterhead"><div><strong>{draft.companyName}</strong><p>{draft.companyAddress}</p></div><span className={'badge '+String(quote.status||'Draft').toLowerCase().replaceAll(' ','-')}>{quote.status||'Draft'}</span></header>
  <div className="quotation-document-title"><h3>Fumigation quotation</h3><span>{quote.number||'Quotation preview'}</span></div>
  <div className="quotation-recipient"><div><span>To</span><strong>{recipient.customer}</strong>{recipient.contact&&recipient.contact!==recipient.customer&&<p>Attn: {recipient.contact}</p>}<p>{recipient.address||'Service address not entered'}</p><p>{[recipient.phone,recipient.email].filter(Boolean).join(' · ')}</p></div><dl><div><dt>Issued on</dt><dd>{quote.issuedOn||'On saving'}</dd></div><div><dt>Valid until</dt><dd>{quote.expiry}</dd></div><div><dt>Sales owner</dt><dd>{owner}</dd></div></dl></div>
  {quote.scope&&<div className="quotation-scope"><strong>Scope of work</strong><p>{quote.scope}</p></div>}
  <section><h4>Service type: Fumigation</h4><QuoteTable lines={draft.lines}/>{draft.notes&&<p className="quotation-note"><strong>Note:</strong> {draft.notes}</p>}</section>
  {draft.packingLines.length>0&&<section><h4>Packing & related services</h4><QuoteTable lines={draft.packingLines} packing/>{draft.packingNotes&&<p className="quotation-note"><strong>Note:</strong> {draft.packingNotes}</p>}</section>}
  <div className="quotation-summary"><div><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div><div><span>Discount ({quote.discount}%)</span><strong>− {money(totals.discount)}</strong></div>{quote.extraCharges>0&&<div><span>Additional charges</span><strong>{money(quote.extraCharges)}</strong></div>}<div><span>{quote.taxPercent===null||quote.taxPercent===undefined?'Tax not configured':`Tax (${quote.taxPercent}%)`}</span><strong>{commercial.tax===null?'At actual':money(commercial.tax)}</strong></div><div className="quotation-net"><span>{commercial.tax===null?'Total before applicable taxes':'Grand total'}</span><strong>{money(commercial.total)}</strong></div>{quote.paymentTerms&&<p>Payment: {quote.paymentTerms}{quote.advance>0?` · ${quote.advance}% advance`:''}</p>}</div>
  {terms.length>0&&<section className="quotation-printed-terms"><h4>Terms & conditions</h4><ol>{terms.map(term=><li key={term.id}>{term.text}</li>)}</ol></section>}
  <footer className="quotation-signoff"><p>Thanking you,</p><p>For, {draft.companyName}</p><strong>{draft.signatory}</strong><small>Authorized signatory</small></footer>
 </article>;
}
