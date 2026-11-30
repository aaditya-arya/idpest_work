export const CUSTOMER_TYPES = ['Individual','Company'];
export const UNRECORDED_TYPE = 'Not recorded';

export function customerType(record) {
  if (CUSTOMER_TYPES.includes(record?.onBehalf)) return record.onBehalf;
  if (String(record?.company || '').trim()) return 'Company';
  return UNRECORDED_TYPE;
}

export function customerTypeCounts(records = [], {includeArchived = false} = {}) {
  const active = records.filter(record => includeArchived || !record.deleted);
  return {total:active.length, ...Object.fromEntries([...CUSTOMER_TYPES,UNRECORDED_TYPE].map(type => [type,active.filter(record => customerType(record) === type).length]))};
}

export function filterCustomerType(records = [], type = 'All') {
  return records.filter(record => type === 'All' || customerType(record) === type);
}
