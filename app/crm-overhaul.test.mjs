import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import {createWorkspace,restoreWorkspace,WORKSPACE_DATA_VERSION} from './initial-workspace.mjs';
import {seed,apply,current,day} from './workspace-model.mjs';
import {crmData,crmProfileData,crmPending,CRM_NAV} from './crm-domain.mjs';
import {navigationFor} from './workspace-navigation.mjs';
import {workspaceReport,REPORT_TYPES} from './workspace-reports.mjs';
import {leadWorkbook,parseLeadWorkbook,reportWorkbook} from './crm-excel.mjs';

const run=(s,action,values)=>{const result=apply(s,action,values);assert.equal(result.error,undefined,result.error);return result;};
test('the retired temporary dataset is replaced once and all new-version records survive reloads',()=>{
 const old=seed(),state=restoreWorkspace(old);assert.equal(state.dataVersion,WORKSPACE_DATA_VERSION);assert.equal(state.leads.filter(l=>l.originDepartment!=='Sales').length,9);assert.ok(state.sales.customers.length>=9);assert.equal(state.enquiries.length,0);assert.equal(state.crm.feedback.length,0);assert.ok(state.leads.every(l=>!l.example&&state.sales.customers.some(c=>c.id===l.customerId)));assert.ok(!state.leads.some(l=>old.leads.some(previous=>previous.customer===l.customer)));
 const result=run(state,'create',{customer:'Customer added after reset',phone:'9876543299',onBehalf:'Company',address:'Ahmedabad',source:'Referral',leadType:'OPPORTUNITY'}),reloaded=restoreWorkspace(result.state);assert.deepEqual(reloaded,result.state);assert.ok(reloaded.leads.some(l=>l.id===result.id));
});
test('both CRM roles have exactly the five task-oriented destinations',()=>{
 const s=createWorkspace();assert.equal(CRM_NAV.length,5);assert.deepEqual(CRM_NAV.map(([,label])=>label),['CRM Dashboard','Leads','Customers','Follow-ups & Activities','CRM Reports']);
 for(const role of ['ce','cm'])assert.deepEqual(navigationFor(s,s.users.find(u=>u.id===role)),CRM_NAV);
});
test('customer requirements reuse the shared account and contact edits are immediately available to Sales',()=>{
 let s=createWorkspace(),customer=s.sales.customers[0],result=run(s,'create',{customerId:customer.id,customer:customer.name,phone:customer.phone,onBehalf:'Company',address:customer.address,source:'Existing customer'});s=result.state;const lead=s.leads.find(l=>l.id===result.id);assert.equal(lead.customerId,customer.id);assert.equal(s.sales.customers.length,createWorkspace().sales.customers.length);
 result=run(s,'crmContactSave',{accountId:customer.id,name:'Priya Shah',role:'Accounts',phone:'9876543288',email:'priya@example.com'});s=result.state;const profile=crmProfileData(s,current(s),lead);assert.ok(profile.contacts.some(c=>c.id===result.id));assert.ok(s.sales.customers.find(c=>c.id===customer.id).contacts.some(c=>c.id===result.id));assert.equal(crmProfileData(s,current(s),customer,'customer').leads.length,2);
 s.active='ce3';assert.match(apply(s,'create',{customerId:customer.id,customer:'Blocked customer'}).error,/assigned/);assert.match(apply(s,'crmContactSave',{accountId:customer.id,name:'Blocked'}).error,/assigned/);
});
test('requirements and status updates stay scoped, retain history and cannot unlock a Sales handover',()=>{
 let s=createWorkspace(),lead=s.leads[0];s=run(s,'crmNeedsSave',{id:lead.id,service:'GPC (General Pest Control)',notes:'Monthly treatment for storage areas',potentialVolume:'4 visits / month',value:18000}).state;
 assert.equal(s.leads[0].serviceVariant,'');assert.equal(s.leads[0].value,18000);s=run(s,'crmLeadStatus',{id:lead.id,crmStatus:'Call back later',followUp:day(3)}).state;assert.equal(s.leads[0].followUp,day(3));assert.ok(s.audit.some(e=>e.recordId===lead.id&&e.action==='Lead requirements updated'));
 const handed=s.leads.find(l=>l.stage==='Handed off');assert.ok(apply(s,'crmNeedsSave',{id:handed.id,notes:'Blocked edit'}).error);assert.ok(apply(s,'crmLeadStatus',{id:handed.id,crmStatus:'New'}).error);
 s.active='ce2';assert.ok(apply(s,'crmNeedsSave',{id:lead.id,notes:'Blocked edit'}).error);
});
test('completed follow-ups do not reappear as reminders and Admin activities retain the related CRM owner',()=>{
 let s=createWorkspace(),lead=s.leads[0],data=crmData(s,current(s)),next=data.activities.find(a=>a.recordId===lead.id&&a.status==='Pending');assert.equal(crmPending(data,day()).filter(a=>a.recordId===lead.id&&a.due===next.due).length,1);
 s=run(s,'crmActivityDone',{id:next.id}).state;assert.equal(crmPending(crmData(s,current(s)),day()).filter(a=>a.recordId===lead.id&&a.due===next.due).length,0);
 s.active='admin';const result=run(s,'crmActivitySave',{recordId:lead.id,title:'Meet the purchase manager',type:'Meeting',due:day(2)}),activity=result.state.crm.activities.find(a=>a.id===result.id);assert.equal(activity.owner,lead.owner);assert.equal(activity.createdBy,'admin');assert.equal(activity.team,lead.team);
 const bad=apply(result.state,'crmActivitySave',{recordId:lead.id,title:'Bad activity',type:'Meeting',due:day(),status:'Invalid'});assert.deepEqual(bad.state,result.state);
 const badTags=apply(result.state,'crmAccountSave',{name:'Invalid tags',onBehalf:'Company',tags:['x'.repeat(41)]});assert.deepEqual(badTags.state,result.state);
});
test('the six CRM reports reconcile to scoped records and use the business event date',()=>{
 let state=createWorkspace();const admin=state.users.find(u=>u.id==='admin'),crm=current(state),today=day();assert.deepEqual(REPORT_TYPES.CRM.map(([key])=>key),['employees','calling','pending','services','handover','lost']);
 for(const [type]of REPORT_TYPES.CRM){const report=workspaceReport(state,admin,'CRM',{type,today});assert.ok(report.rows.length,type);for(const row of report.rows)assert.equal(row.values.length,report.headers.length);assert.equal(workspaceReport(state,crm,'CRM',{type,owner:'ce3',today}).rows.length,0);}
 const report=workspaceReport(state,admin,'CRM',{type:'services',today}),count=report.rows.reduce((sum,row)=>sum+row.values[1],0);assert.equal(count,crmData(state,admin).leads.length);
 const lead=state.leads.find(l=>l.stage==='Handed off');lead.createdAt='2026-01-01T10:00:00Z';lead.handedAt=today+'T11:00:00+05:30';assert.ok(workspaceReport(state,admin,'CRM',{type:'handover',from:today,to:today,today}).rows.some(row=>row.recordId===lead.id));
 const lost=workspaceReport(state,crm,'CRM',{type:'lost',today});assert.ok(lost.rows.every(row=>row.values[5]));assert.ok(workspaceReport(state,crm,'CRM',{type:'pending',today}).rows.every(row=>row.values[5]!=='Done'));
 state.crm.activities[0].status='Done';state.crm.activities[0].completedAt=today+'T12:00:00+05:30';state.crm.activities[0].due='2026-01-01';assert.ok(workspaceReport(state,crm,'CRM',{type:'calling',from:today,to:today,today}).rows.some(row=>row.id===state.crm.activities[0].id));
});
test('actual Excel lead files round-trip dates, phone text and multiline notes; formulas and bad headers are rejected',async()=>{
 const input={customer:'=Not a formula',onBehalf:'Company',contact:'Ravi',phone:'0987654321',email:'ravi@example.com',address:'Plot 9, Ahmedabad',source:'Referral',service:'Fumigation',serviceVariant:'20 Feet',followUp:day(2),notes:'One call\nThen a site visit'},bytes=await leadWorkbook([input]);assert.equal(new TextDecoder().decode(bytes.slice(0,2)),'PK');
 const workbook=new ExcelJS.Workbook();await workbook.xlsx.load(bytes);const sheet=workbook.getWorksheet('Leads');assert.equal(sheet.getCell('A2').value,input.customer);assert.equal(sheet.getCell('A2').formula,undefined);assert.equal(sheet.getCell('D2').value,input.phone);assert.ok(sheet.getCell('J2').value instanceof Date);assert.ok(sheet.autoFilter);assert.equal((await parseLeadWorkbook(bytes)).rows[0].notes,input.notes);assert.equal((await parseLeadWorkbook(bytes)).rows[0].followUp,input.followUp);
 sheet.getCell('A2').value={formula:'1+1',result:2};assert.match((await parseLeadWorkbook(await workbook.xlsx.writeBuffer())).error,/formulas/);sheet.getCell('A2').value='Customer';sheet.getCell('A1').value='Bad heading';assert.match((await parseLeadWorkbook(await workbook.xlsx.writeBuffer())).error,/headings/);assert.ok((await parseLeadWorkbook(new Uint8Array(2_000_001))).error);
});
test('Excel reports retain filtered rows, numeric money, native dates, headings and an applied-filter sheet',async()=>{
 const s=createWorkspace(),admin=s.users.find(u=>u.id==='admin'),report=workspaceReport(s,admin,'CRM',{type:'handover',team:'West',service:'Fumigation',today:day()}),bytes=await reportWorkbook(report,{Team:'West',Service:'Fumigation',From:'',To:''}),workbook=new ExcelJS.Workbook();await workbook.xlsx.load(bytes);const sheet=workbook.getWorksheet('Report');assert.equal(sheet.getRow(5).getCell(1).value,'Customer');assert.equal(sheet.rowCount,5+report.rows.length);assert.ok(sheet.getCell('E6').value instanceof Date);assert.equal(typeof sheet.getCell('F6').value,'number');assert.match(sheet.getCell('F6').numFmt,/INR/);assert.equal(workbook.getWorksheet('Applied filters').getCell('B2').value,'West');assert.equal(sheet.views[0].ySplit,5);
});
