# ID Pest CRM

ID Pest is being shaped as an integrated business management platform. The current browser interface covers enquiry intake, CRM, Sales and the service-order handoff to Operations. It opens directly with the **Viewing as** role selector: Admin, CRM Manager, CRM Executive, Sales Manager and Sales Executive. No sign-in is needed.

## Run locally

```powershell
npm run dev
```

Open the **Local** URL printed in the terminal. Keep the terminal running; press Ctrl+C to stop. Vite selects another port if its default port is occupied.

## Use the workspace

- **Journey:** opens on one container-fumigation case at Morbi. Read upward from enquiry intake at the bottom, through CRM and Sales, to the Operations service order at the top. The active stage expands; completed and waiting stages stay compact.
- **Enquiries:** capture calls before deciding whether they are leads. The form asks for person name, phone, email, address, source, and Individual/Company with a company name when applicable. A short conversation note is optional.
- **Overview:** three role-specific metrics and focused panels for leads, follow-ups, visits, approvals or team access.
- **Viewing as:** switches role and record visibility immediately. Executives see their own records, managers their team, and Admin all teams.
- **Customer records:** primary actions stay visible. Expand **More actions** for qualification, reassignment, reopening, visits and archiving. Disabled actions explain their permission or stage restriction on hover or keyboard focus.
- **Team & access:** Admin can change the permission matrix and staff roles. Changes take effect immediately; ownership and handoff locks still apply.
- **Activity:** records changes, handoffs, approvals, denied validation and written reversal reasons.
- **Workspace options** (the top-right `…` menu): open **Workflow rules**, return to the upward **Workflow guide**, or **Reset workspace**.

The default view focuses on the Morbi case instead of a long list of unrelated records. **View all records** reveals the other retained leads and a prefilled enquiry representing a submission from the existing website. No website has been built, changed or connected. Phone enquiries are entered by CRM; the website entry illustrates contact details arriving already filled.

An enquiry can be **New**, **Follow-up**, **Converted** or **Closed**. CRM chooses **Create lead**, **Follow up**, **Not a lead**, or **Close enquiry**. Hot/Warm/Cold is an independent interest level: even a cold enquiry can become a genuine lead. Follow-up requires a date; closure requires a reason. Irrelevant calls remain in enquiry history and never inflate the lead or lost-lead counts. Conversion copies the person, company, contact details and source exactly once and keeps a permanent link to the enquiry.

Estimated lead values and quotation amounts feed their respective pipelines. Handoff validates customer, phone, site type, service and source. Container work also requires a positive container count and site address; it does not require floor area. Other site types require area. Handed-off CRM fields lock; CRM Manager or Admin must provide a reason to reopen. Discounts above 10% enter a Sales Manager approval queue.

Records and settings are saved only in this browser's localStorage. Reset restores the original records, permissions, users and workflow progress. Saved workspaces are upgraded to include enquiry intake without deleting previous records or permission choices. The main interface does not call the CRM API, connect to the existing website, or use the existing database. The role selector changes the active perspective; it does not authenticate a person. Marking a quotation sent updates its status and activity history; it does not email the customer.

## Pipeline

1. **Enquiry intake:** CRM records the conversation or reviews contact fields already supplied by the existing website. It may schedule further calls or close unrelated enquiries without creating a lead.
2. **New lead:** after confirming a genuine requirement, CRM converts the enquiry to a linked lead. Contact information is carried forward.
3. **Contacted:** the owner follows up and captures site requirements. For the Morbi case, select Container, enter 20 containers and Container fumigation, and confirm the Morbi site address.
4. **Qualified:** required information is complete and CRM editing locks.
5. **Handed off:** CRM assigns an active salesperson in the same team. The Sales owner sees the opportunity; CRM fields remain read-only. A complete New or Contacted lead can also be handed off directly because the handoff action runs the same validation.
6. **Quotation:** Sales records site visits and prepares amount, scope, discount and expiry. Discounts above 10% enter **Pending approval**. A Sales Manager approves before the quote can proceed.
7. **Awaiting customer:** Sales marks the approved draft sent. Quotation editing locks.
8. **Accepted / Operations:** recording customer approval creates a confirmed service order with the accepted scope, quantity, location, contact details and value. The order is shown as **Awaiting Operations** at the top of the Journey. Operations planning, technicians, execution, stock, invoicing and certificates are later modules.

An open CRM lead can be marked **Lost** with a reason. A handed-off lead can be reopened only by CRM Manager or Admin with a written reason; reopening clears the current quotation and visit, withdraws the linked service order and restores CRM editing. The order snapshot and activity history remain. Admin can archive and restore records; there is no permanent delete action.

## Managers and executives

| Role | Record scope | Main responsibility | Additional authority |
| --- | --- | --- | --- |
| CRM Executive | Own enquiries and leads | Capture calls, review enquiries, follow up, create leads, qualify and hand off | Cannot reassign or reopen handed-off leads |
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

The main interface lives in `app/components/workspace.jsx`, intake forms in `app/components/enquiries.jsx`, the upward case flow in `app/components/case-journey.jsx`, role dashboards in `app/components/dashboard.tsx`, browser state and workflow rules in `app/workspace-model.mjs`, and shared design in `app/globals.css`.

The workspace fills the browser without an outer frame. Customer names, values, dates and actions use larger text with stronger contrast. `app/components/fluid-motion.jsx` supplies the moving navigation indicator and brief water ripples for pointer and keyboard activation. Buttons act immediately; animation never delays a transition or form submission. Permission switches animate in place, and role/page changes ease into view. System **reduced motion** preferences disable these effects.

The earlier authenticated service and migrations remain available in `app/api/`, `app/auth.ts`, `app/domain.mjs`, `db/` and `drizzle/`. Their endpoints still require staff authentication and are independent of the current browser interface. Existing database records are not imported, reset or changed by the interface. Local credentials, environment files, generated output and runtime state remain ignored by Git.
