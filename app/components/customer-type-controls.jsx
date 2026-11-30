'use client';

import {Building2,UserRound,HelpCircle} from 'lucide-react';
import {CUSTOMER_TYPES,UNRECORDED_TYPE,customerType,customerTypeCounts} from '../customer-type.mjs';

export function CustomerTypeBadge({record}) {
  const type = customerType(record), Icon = type === 'Company' ? Building2 : type === 'Individual' ? UserRound : HelpCircle;
  return <span className={`customer-type-badge ${type === 'Company'?'type-company':type === 'Individual'?'type-individual':'type-unrecorded'}`}><Icon size={15} aria-hidden="true"/>{type}</span>;
}

export function CustomerTypeFilter({records=[],value,onChange,label='Customer type',includeUnrecorded=false}) {
  const counts=customerTypeCounts(records,{includeArchived:true});
  const types=['All',...CUSTOMER_TYPES,...(includeUnrecorded||counts[UNRECORDED_TYPE]>0?[UNRECORDED_TYPE]:[])];
  return <div className="customer-type-filter" role="group" aria-label={label}>{types.map(type=><button key={type} type="button" aria-pressed={value===type} onClick={()=>onChange(type)}><span>{type==='All'?'Total':type}</span><strong>{type==='All'?counts.total:counts[type]}</strong></button>)}</div>;
}
