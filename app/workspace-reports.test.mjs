import test from 'node:test';
import assert from 'node:assert/strict';
import {seed} from './workspace-model.mjs';
import {workspaceReport,REPORT_TYPES,reportCSV} from './workspace-reports.mjs';
import {withModuleExamples} from './workspace-examples.mjs';
import {crmOverview} from './crm-overview.mjs';
import {createWorkspace} from './initial-workspace.mjs';

const today='2026-12-09';
test('every Sales and CRM report produces a labelled register without changing saved data',()=>{
 const stored=createWorkspace(),state=structuredClone(stored),before=structuredClone(state),admin=state.users.find(user=>user.role==='Admin');
 for(const department of ['Sales','CRM'])for(const [type]of REPORT_TYPES[department]){
  const report=workspaceReport(state,admin,department,{type,today});assert.equal(report.error,'');assert.ok(report.headers.length>=4);assert.ok(report.rows.length>0,department+' '+type);
  for(const row of report.rows)assert.equal(row.values.length,report.headers.length);
 }
 assert.deepEqual(state,before);assert.equal(state.sales.customers.length,stored.sales.customers.length);
});
test('reports retain role, team and owner boundaries and reject invalid periods',()=>{
 const state=seed(),sales=state.users.find(user=>user.id==='se'),crm=state.users.find(user=>user.id==='ce');
 for(const [user,department]of [[sales,'Sales'],[crm,'CRM']]){
  const wrongTeam=workspaceReport(state,user,department,{type:department==='Sales'?'quotations':'leads',team:'South',today});assert.equal(wrongTeam.rows.length,0);
  const invalid=workspaceReport(state,user,department,{from:'2026-12-31',to:'2026-12-01',today});assert.match(invalid.error,/valid date range/);assert.equal(invalid.rows.length,0);
  assert.ok(workspaceReport(state,user,department,{from:'2026-02-30',today}).error);
 }
 assert.equal(workspaceReport(state,crm,'CRM',{type:'leads',owner:'ce2',today}).rows.length,0);
});
test('activity reports filter follow-ups by due date even when the lead was created earlier',()=>{
 const state=seed(),crm=state.users.find(user=>user.id==='ce');
 state.leads.push({id:'prior-month',team:crm.team,owner:crm.id,customer:'November lead',stage:'New',createdAt:'2026-11-01T10:00:00Z',followUp:'2026-12-09'});
 const leads=workspaceReport(state,crm,'CRM',{type:'leads',from:'2026-12-01',to:'2026-12-31',today});assert.ok(!leads.rows.some(row=>row.id==='prior-month'));
 const activities=workspaceReport(state,crm,'CRM',{type:'activities',from:'2026-12-01',to:'2026-12-31',today});assert.ok(activities.rows.some(row=>row.recordId==='prior-month'&&row.kind==='detail'));
});
test('Admin CRM overview and reports exclude direct Sales intake from CRM department totals',()=>{
 const state=seed(),admin=state.users.find(user=>user.role==='Admin'),before=crmOverview(state,{today});
 state.leads.push({id:'sales-only',originDepartment:'Sales',team:'West',stage:'Handed off',salesOwner:'se',customer:'Direct Sales'});
 state.enquiries.push({id:'sales-intake',department:'Sales',team:'West',status:'New'});
 const after=crmOverview(state,{today});assert.equal(after.leads.length,before.leads.length);assert.equal(after.enquiries.length,before.enquiries.length);
 assert.ok(!workspaceReport(state,admin,'CRM',{type:'leads',today}).rows.some(row=>row.id==='sales-only'));
 assert.ok(workspaceReport(state,admin,'Sales',{type:'pipeline',today}).rows.length>0);
});
test('saved-record downloads omit display examples before aggregation and escape spreadsheet formulas',()=>{
 const state=withModuleExamples(seed(),today),admin=state.users.find(user=>user.role==='Admin');
 const visible=workspaceReport(state,admin,'Sales',{type:'orders',today}),saved=workspaceReport(state,admin,'Sales',{type:'orders',includeExamples:false,today});
 assert.equal(visible.rows.length-saved.rows.length,3);assert.ok(saved.rows.every(row=>!row.example));
 const csv=reportCSV({headers:['Customer','Note'],rows:[{values:['=1+1','A "quoted", note']}]});assert.ok(csv.includes("'=1+1"));assert.ok(csv.includes('A ""quoted"", note'));
});
