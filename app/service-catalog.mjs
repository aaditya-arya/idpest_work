export const SERVICE_OPTIONS = {
 'GPC (General Pest Control)': [],
 'Termite Control': [],
 'Cockroach Treatment': [],
 'Mosquito Treatment': [],
 'Fumigation': ['20 Feet', '40 Feet', 'Stack', 'Pallet Fum', 'Box Fum'],
 'Palletization': ['Pallet', 'Box'],
 'Lashing Choking': ['Lashing', 'Choking'],
};

// Keep older free-text services intact; new selections carry a separate subtype.
export function serviceValues(record = {}, input = {}) {
 const service = String(input.service ?? record.service ?? '').trim();
 const changed = service !== (record.service || '');
 const serviceVariant = !service || SERVICE_OPTIONS[service]?.length === 0 ? ''
  : String(input.serviceVariant ?? (changed ? '' : record.serviceVariant) ?? '').trim();
 return {service, serviceVariant};
}
export function serviceLabel(record = {}) {
 return [record.service, record.serviceVariant].filter(Boolean).join(' / ');
}
export function isContainerService(record = {}) {
 return /container/i.test(record.service || '') ||
  (record.service === 'Fumigation' && ['20 Feet', '40 Feet'].includes(record.serviceVariant));
}
