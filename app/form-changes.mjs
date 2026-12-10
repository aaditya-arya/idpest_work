const formsIn=root=>root.matches?.('form')?[root]:[...root.querySelectorAll('form')];
const valueOf=value=>typeof value==='string'?value:value.name?[value.name,value.size,value.type,value.lastModified]:'';
export function formSnapshot(root){
 return JSON.stringify(formsIn(root).map(form=>{const draft=form.querySelector('[data-dirty-snapshot]');return draft?draft.value:[...new FormData(form)].map(([key,value])=>[key,valueOf(value)]).sort(([a],[b])=>a.localeCompare(b));}));
}

// A new tab or asynchronously initialized default is not a user edit. Each
// mounted form gets its own baseline; only interacted forms are compared.
export function createFormTracker(root){
 const forms=new Map();
 const scan=()=>{
  const current=formsIn(root);
  for(const form of forms.keys())if(!current.includes(form))forms.delete(form);
  for(const form of current)if(!forms.has(form))forms.set(form,{baseline:formSnapshot(form),edited:false});
 };
 const targetForm=target=>target?.closest?.('form');
 const prepare=target=>{scan();const form=targetForm(target),record=forms.get(form);if(record&&!record.edited)record.baseline=formSnapshot(form);};
 const edit=target=>{scan();const record=forms.get(targetForm(target));if(record)record.edited=true;};
 scan();
 return {scan,prepare,edit,
  refreshDefaults(){scan();for(const [form,record]of forms)if(!record.edited)record.baseline=formSnapshot(form);},
  hasChanges(){scan();return [...forms].some(([form,record])=>record.edited&&formSnapshot(form)!==record.baseline);}
 };
}
