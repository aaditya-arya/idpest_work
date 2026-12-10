export const LEGACY_SALES_ROLES=['Sales Executive','Sales Manager'];
// Merge the roles without deleting employees, ownership IDs or saved work.
// Once unified permissions exist, explicit choices always win on later loads.
export function migrateSalesRole(state){
 if(!state.permissions.Sales){
  const keys=new Set(LEGACY_SALES_ROLES.flatMap(role=>Object.keys(state.permissions[role]||{})));
  state.permissions.Sales=Object.fromEntries([...keys].map(cap=>[cap,LEGACY_SALES_ROLES.some(role=>!!state.permissions[role]?.[cap])]));
 }
 for(const person of state.users)if(LEGACY_SALES_ROLES.includes(person.role))person.role='Sales';
 for(const role of LEGACY_SALES_ROLES)delete state.permissions[role];
 return state;
}
