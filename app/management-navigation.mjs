// Inspecting a preview is independent of navigating to a full collection.
export const initialManagementView={selection:null,inspection:null};
export function managementViewReducer(view,event){
 if(event.type==='close-record')return {...view,inspection:null};
 if(event.type!=='select')return view;
 if(event.target?.recordId)return {...view,inspection:event.target};
 return {selection:event.target||null,inspection:null};
}
