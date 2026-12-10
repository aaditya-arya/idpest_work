'use client';
import {useState} from 'react';
import {transitionWorkspace} from '../workspace-motion.mjs';
import CRMWorkspace from './crm-workspace';
import SalesWorkspace from './sales-workspace';
import {CRM_NAV} from '../crm-domain.mjs';
import {SALES_NAV} from '../sales-domain.mjs';
export default function AdminWorkspaceBrowser({department,state,user,onRun,onOpen,initialPage='Overview',initialQueue='All'}){
 const [page,setPage]=useState(initialPage),[queue,setQueue]=useState(initialQueue),sales=department==='Sales',navigation=sales?SALES_NAV:CRM_NAV;
 const navigate=(target,status='All')=>transitionWorkspace(()=>{setQueue(status);setPage(target);},{kind:'module'});
 const moduleLinks=<nav className={sales?'admin-sales-tabs':'crm-module-tabs'} aria-label={department+' modules'}>{navigation.map(([id,label])=><button type="button" key={id} aria-current={page===id?'page':undefined} onClick={()=>navigate(id)}>{['Sales Dashboard','CRM Dashboard'].includes(label)?'Dashboard':label}</button>)}</nav>;
 const headerNavigation=sales?<div className="sales-admin-navigation">{moduleLinks}{user.role==='Admin'&&<button type="button" className="sales-pricing-settings" aria-current={page==='Sales Rates'?'page':undefined} onClick={()=>navigate('Sales Rates')}>Pricing settings</button>}</div>:moduleLinks;
 return sales?<div className="admin-workspace-browser admin-sales-workspace"><div className="admin-sales-body"><SalesWorkspace key={page+queue} page={page} initialQueue={queue} state={state} user={user} onRun={onRun} onOpenLead={onOpen} onNavigate={navigate} headerNavigation={headerNavigation}/></div></div>:<CRMWorkspace key={page+queue} page={page} initialQueue={queue} state={state} user={user} onRun={onRun} onOpenLead={onOpen} onNavigate={navigate} headerNavigation={headerNavigation}/>;
}
