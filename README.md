# ID Pest CRM

ID Pest is being shaped as an integrated business management platform. The current browser interface covers enquiry intake, CRM, Sales and the service-order handoff to Operations. Each role opens on its main task; dashboards put their metrics and work cards first. It opens directly with the **Viewing as** role selector: Admin, CRM Manager, CRM Executive, Sales Manager and Sales Executive. No sign-in is needed.

## Run locally

```powershell
npm run dev
```

Open the **Local** URL printed in the terminal. Keep the terminal running; press Ctrl+C to stop. Vite selects another port if its default port is occupied.

## Use the workspace

- **Enquiries:** capture calls before deciding whether they are leads. The form asks for person name, phone, email, address, source, and Individual/Company with a company name when applicable. A short conversation note is optional.
- **Customer type:** open the existing **Enquiries**, **Leads / Opportunities** or **Quotations** screen. Its list toolbar shows **Total**, **Individual** and **Company** counts. Clicking one filters that same list, alongside the current search and stage filters. Leads also show a customer-type column and detail badge. There is no separate customer-type page, dashboard panel or secondary record list. Counts follow ownership/team access; Sales does not gain access to the CRM enquiry inbox. Archived leads appear in the counts only when the existing Archived filter is selected.
- **Role navigation:** borderless buttons across the top show every available destination, wrapping when needed without scrolling arrows. The slim left rail provides the same destinations as icon-only shortcuts. Hovering or focusing an icon immediately shows its name beside a pointer aimed at that button. A soft glowing selection follows the current page and the rail smoothly resizes when the role changes. CRM Executive opens on **Enquiries**, followed by **Leads** and **Follow-ups**. Sales Executive opens on **Opportunities**, with **Quotations** and **Work overview** alongside. Managers open on **CRM performance** or **Sales performance**; Admin opens on **Master**, with a separate **CRM** destination. **Find a customer** in the rail opens and focuses record search.
- **Work at a glance:** CRM and Sales roles have four clickable summary cards on their landing screens, enquiry inboxes and lead/quotation lists. CRM Executive sees overdue follow-ups, open enquiries, today's follow-ups and open leads. CRM Manager sees team follow-ups, enquiries, open leads and handoffs. Sales Executive sees unquoted opportunities, upcoming visits, customer decisions and expiring quotes. Sales Manager sees approvals, quoted pipeline, unquoted handoffs and expiring quotes. Clicking a card shows its matching records; clicking a record opens the relevant enquiry or lead. Follow-up counts include enquiry calls and qualified CRM leads, while excluding closed, converted, archived and handed-off work. The follow-up dashboard lists both enquiry and lead conversations.
- **Master (Admin only):** the main Admin screen shows the four business figures and all seven departments. Metric and department buttons open their records; a compact sticky **Back to overview** bar stays visible while scrolling. Its departments are CRM, Sales, Purchase, Store, Operations, HR and Technician. CRM opens the current CRM overview; the other departments show their business snapshots. HR opens staff availability and attendance; it does not add a new viewing role. The calendar on the right supports previous/next month, Today, date selection and keyboard arrows. Select a date to see completed jobs, invoices created and low-stock alerts raised that day. Click a daily count to filter its event list; expand an event for details.
- **CRM (Admin only):** an overview calculated from the current browser records, separate from the illustrative Master figures. Four clickable cards show open enquiries, overdue follow-ups, handed-off leads and active pipeline value. Each opens the matching queue; records open directly for review. The team selector updates every section. Lead stages filter the queue, staff rows open that person's work, and source performance, lost reasons and recent CRM activity remain visible below. Pipeline uses the current quote after discount when present, otherwise the lead estimate; lost, archived and accepted work is excluded. Closed/converted enquiries and handed-off/lost leads do not inflate follow-up counts.
- **Viewing as:** switches role and record visibility immediately. Read the selector upward from CRM Executive and CRM Manager at the bottom, to Sales Executive, Sales Manager and Admin at the top. This ordering is a presentation of roles, not an approval chain. Executives see their own records, managers their team, and Admin all teams.
- **Customer records:** the next relevant action is shown directly. **Other options** contains only actions appropriate to the role and record, each with a short explanation: schedule a site visit, change owner, reopen for CRM, close as lost, or archive/restore. Quotation actions appear once, beside the current quotation status.
- **Team & access:** available in the top navigation and as a matching left-rail icon for permitted roles. Admin can change the permission matrix and staff roles. Changes take effect immediately; ownership and handoff locks still apply.
- **Activity:** records customer changes, handoffs, quotation decisions, permission changes and written reversal reasons. Switching the Viewing as selector does not create an activity entry; earlier role-switch entries remain stored but are hidden from business activity.
- **Workspace options** (the top-right menu): open **Workflow rules** or **Reset workspace**.

All role screens use their full permitted record scope. There is no Journey screen or focused-case filter. The Morbi container enquiry remains in the CRM Executive inbox as an example to follow through Sales. A second enquiry represents contact details received from the existing website; no website has been built, changed or connected.

An enquiry can be **New**, **Follow-up**, **Converted** or **Closed**. CRM chooses **Confirm & send to Sales**, **Follow up**, **Not a lead**, or **Close enquiry**. Confirmation creates a linked lead and transfers it directly to an active Sales Executive in the same team, in one action. It does not wait for CRM Manager approval. The original enquiry and audit history remain linked; the confirmed lead becomes read-only for CRM. An enquiry can be followed up regardless of Hot/Warm/Cold interest, and closure requires a reason.

CRM forms ask for basic contact information: name, phone, optional email and address, source, and a company when applicable. Contact name, phone and source are needed before handoff; site measurements and service requirements are collected by Sales. Optional contact details are kept behind an expander on the lead form. Sales can add service, address and container count when preparing the quotation. Discounts above 10% enter the Sales Manager approval queue. CRM Manager or Admin can reopen a handed-off lead only with a written reason.

The Individual/Company choice is carried from the enquiry to its lead and accepted service order. CRM can correct the type while an open lead is editable, with the change in the activity log; existing stage locks still apply. Saved workspaces recover the type from their linked enquiry or a known original seeded company record. Custom older records with no confirmed type show **Not recorded**, keeping totals accurate without guessing from customer names. No browser records are discarded by this upgrade.

All workspace forms use larger labels and controls. Clicking the backdrop, Close, Cancel or Escape closes untouched forms immediately. If current form values differ from their opening values, **Keep editing** and **Discard changes** protect unsaved work. Restoring the original values removes the warning. Saving successfully closes the edit view without a discard prompt.

Records and settings are saved only in this browser's localStorage. Reset restores the original records, permissions, users and workflow progress. Saved workspaces are upgraded to include enquiry intake without deleting previous records or permission choices. The main interface does not call the CRM API, connect to the existing website, or use the existing database. The role selector changes the active perspective; it does not authenticate a person. Marking a quotation sent updates its status and activity history; it does not email the customer.

The Admin Master screen uses an independent illustrative business snapshot in `app/master-data.mjs`: 24 jobs, 18 pending enquiries, ₹4.8L receivables and five stock alerts. Its department views and expandable records are frontend-only; those totals do not recalculate from edits to the CRM records. No stock, payment, purchasing or operational backend is connected. The calendar uses a frontend-only history covering today and the preceding 30 days in `app/management-calendar.mjs`; other dates correctly show no recorded activity. Current business totals remain separate from the selected date?s historical event counts. Admin visibility is tied to the Admin role, even if another role receives permission to manage users.

## Pipeline

1. **Enquiry intake:** CRM captures a conversation or reviews the basic contact fields supplied by the existing website. Irrelevant calls are closed without creating a lead.
2. **Follow up or confirm:** schedule another conversation if needed. Once a genuine requirement is confirmed, choose a Sales Executive and **Confirm & send to Sales**. A linked, handed-off lead is created immediately; there is no required manager review.
3. **Sales opportunity:** switch to Sales Executive and open **Opportunities**. The selected salesperson sees the new record and can prepare its quotation, visit or service details. CRM fields stay locked.
4. **Quotation:** enter price, scope, discount and expiry. Site and container details are collected here. Discounts above 10% need Sales Manager approval before the draft can be sent.
5. **Awaiting customer:** mark the approved draft sent. Quotation editing locks.
6. **Accepted / Operations:** Sales clicks **Customer accepted quote** after the customer agrees. This creates a service order with the accepted scope, quantity, site, contact details and value. The linked order is shown on the lead as **Awaiting Operations**. Detailed operations planning, stock and purchasing remain future modules; their Master views are illustrative.

An open CRM lead can be marked **Lost** with a reason. A handed-off lead can be reopened only by CRM Manager or Admin with a written reason; reopening clears the current quotation and visit, withdraws the linked service order and restores CRM editing. The order snapshot and activity history remain. Admin can archive and restore records; there is no permanent delete action.

## Managers and executives

| Role | Record scope | Main responsibility | Additional authority |
| --- | --- | --- | --- |
| CRM Executive | Own enquiries and leads | Capture calls, review enquiries, follow up, confirm and send directly to Sales | Cannot reassign or reopen handed-off leads |
| CRM Manager | Team enquiries and leads | Monitor intake, funnel, sources and workload; handle CRM work across the team | Reassign owners; reopen handoffs with a reason |
| Sales Executive | Own handed-off opportunities | Schedule visits, prepare quotations, record sending and customer approval | Cannot approve discounts above 10% |
| Sales Manager | Team handed-off opportunities | Oversee sales pipeline and handle team quotations | Reassign owners; approve discounts above 10% |
| Admin | All teams | Manage people, roles, permissions and record retention | Archive/restore; reopen handoffs; no quotation or discount approval by default |

These are the default permissions. Admin can adjust capability switches in Team & access. Record scope and stage locks continue to apply.

## Checks

```powershell
npm test
npx tsc --noEmit
npm run build
```

The main interface lives in `app/components/workspace.jsx`, intake forms in `app/components/enquiries.jsx`, role dashboards in `app/components/dashboard.tsx`, the Admin overview in `app/components/master-panel.jsx`, the Admin CRM view and calculations in `app/components/admin-crm.jsx` and `app/crm-overview.mjs`, role summaries in `app/components/role-summary.jsx` and `app/role-work.mjs`, calendar in `app/components/business-calendar.jsx`, contextual actions in `app/record-actions.mjs`, form close protection in `app/components/workspace-dialog.jsx`, role navigation in `app/workspace-navigation.mjs` and `app/components/workspace-sidebar.jsx`, browser state and workflow rules in `app/workspace-model.mjs`, and shared design in `app/globals.css`.

The workspace fills the browser without an outer frame. The header wordmark is replaced by a larger, faint leaf image in the top-left background corner. Borderless top buttons retain their full labels and wrap without arrows; the matching left shortcuts stay in a slim floating rail clear of the content. Their labels appear immediately on hover or keyboard focus. A glowing rail selection and softly deforming top icons follow navigation changes. Desktop and tablet layouts adapt the cards, calendar, tables and dialogs to the available width. Phone widths below 768px, and short phone landscape touch viewports, show **Use in Desktop or Tablet Devices** and **NOT Made for Phone** instead of the workspace. Shared contact and form labels use appropriate phone, email, address, company and date icons from `app/components/field-label.jsx`. Card titles, descriptions, values and record details use larger text as well as the form controls. Customer names, values, dates and actions use larger text with stronger contrast. `app/components/fluid-motion.jsx` supplies the moving navigation indicator and brief water ripples for pointer and keyboard activation. Buttons act immediately; animation never delays a transition or form submission. Permission switches animate in place, and role/page changes ease into view. Department views slide gently, calendar selections fade in, and supported browsers animate native detail expanders. All controls share consistent hover, press and focus feedback. Water ripples clear on scrolling to avoid floating over moved controls. System **reduced motion** preferences disable these effects.

The earlier authenticated service and migrations remain available in `app/api/`, `app/auth.ts`, `app/domain.mjs`, `db/` and `drizzle/`. Their endpoints still require staff authentication and are independent of the current browser interface. Existing database records are not imported, reset or changed by the interface. Local credentials, environment files, generated output and runtime state remain ignored by Git.
