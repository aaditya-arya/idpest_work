'use client';
import {useMemo} from 'react';
import {Users,PhoneCall,Clock3,Layers,Send,TrendingDown,GitBranch,FileText,PackageCheck,CalendarDays,ArrowUpRight} from 'lucide-react';
import {REPORT_TYPES,workspaceReport} from '../workspace-reports.mjs';

export const REPORT_PRESENTATION={
 employees:{Icon:Users,description:'Lead generation, calls and Sales handovers by employee.',unit:'employees'},
 calling:{Icon:PhoneCall,description:'Completed customer calls and their recorded outcomes.',unit:'calls today'},
 pending:{Icon:Clock3,description:'Customers awaiting a call, meeting or field visit.',unit:'follow-ups'},
 services:{Icon:Layers,description:'Compare demand for fumigation and pest control.',unit:'services'},
 handover:{Icon:Send,description:'Qualified requirements transferred to Sales.',unit:'handovers'},
 lost:{Icon:TrendingDown,description:'Lost opportunities and the reasons recorded.',unit:'leads'},
 pipeline:{Icon:GitBranch,description:'Open opportunities, stages and potential business.',unit:'leads'},
 quotations:{Icon:FileText,description:'Proposal values, approvals and customer decisions.',unit:'quotations'},
 orders:{Icon:PackageCheck,description:'Confirmed business and agreed order values.',unit:'orders'},
 owners:{Icon:Users,description:'Pipeline, proposals and wins by salesperson.',unit:'salespeople'},
 activities:{Icon:CalendarDays,description:'Calls, meetings, reminders and due work.',unit:'activities'},
};

export default function ReportLibrary({state,user,department,onSelect,compact=false}){
 const reports=useMemo(()=>REPORT_TYPES[department].map(([id,title])=>({id,title,...REPORT_PRESENTATION[id],count:workspaceReport(state,user,department,{type:id}).rows.length})),[state,user,department]);
 return <div className={'report-library'+(compact?' is-compact':'')} aria-label={department+' report library'}>{reports.map(({id,title,Icon,description,count,unit})=><button type="button" key={id} className="report-library-card" aria-label={`Open ${title}`} onClick={()=>onSelect(id)}><span className="report-library-icon"><Icon size={compact?20:24} strokeWidth={1.7}/></span><span className="report-library-copy"><strong>{title}</strong>{!compact&&<span>{description}</span>}<small>{count} {unit}</small></span><ArrowUpRight size={17} className="report-library-arrow" aria-hidden="true"/></button>)}</div>;
}
