'use client';
import {useState} from 'react';
import EditableLeadDropdown from './editable-lead-dropdown';
import {SERVICE_OPTIONS} from '../service-catalog.mjs';

export default function ServiceFields({record = {}, onChange}) {
 const [service,setService] = useState(record?.service || '');
 const [variant,setVariant] = useState(record?.serviceVariant || '');
 const options = SERVICE_OPTIONS[service];
 const hasVariant = service && (options?.length > 0 || (!options && variant));
 return <div className="formgrid">
  <EditableLeadDropdown label="Service required" name="service" options={Object.keys(SERVICE_OPTIONS)} value={record?.service || ''} onChange={value=>{setService(value);setVariant('');onChange?.({service:value,serviceVariant:''});}}/>
  {hasVariant ? <EditableLeadDropdown key={service} label="Service option" name="serviceVariant" options={options || []} value={variant} onChange={value=>{setVariant(value);onChange?.({service,serviceVariant:value});}}/> : <input type="hidden" name="serviceVariant" value=""/>}
 </div>;
}
