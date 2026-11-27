# ID Pest CRM

The main application is a browser-based fumigation CRM. It opens directly with the **Viewing as** role selector: Admin, CRM Manager, CRM Executive, Sales Manager and Sales Executive. No sign-in is needed.

## Run locally

```powershell
npm run dev
```

Open the **Local** URL printed in the terminal. Keep the terminal running; press Ctrl+C to stop. Vite selects another port if its default port is occupied.

## Use the workspace

- **Overview:** three role-specific metrics and focused panels for leads, follow-ups, visits, approvals or team access.
- **Viewing as:** switches role and record visibility immediately. Executives see their own records, managers their team, and Admin all teams.
- **Customer records:** primary actions stay visible. Expand **More actions** for qualification, reassignment, reopening, visits and archiving. Disabled actions explain their permission or stage restriction on hover or keyboard focus.
- **Team & access:** Admin can change the permission matrix and staff roles. Changes take effect immediately; ownership and handoff locks still apply.
- **Activity:** records changes, handoffs, approvals, denied validation and written reversal reasons.
- **Workspace options** (the top-right `…` menu): open **Workflow rules**, the five-step **Workflow guide** or **Reset workspace**.

Fifteen initial leads span all five stages. Estimated lead values and quotation amounts feed their respective pipelines. Handoff validates customer, phone, site type, area, service and source. Handed-off CRM fields lock; CRM Manager or Admin must provide a reason to reopen. Discounts above 10% enter a Sales Manager approval queue.

Records and settings are saved only in this browser's localStorage. Reset restores the original records, permissions, users and workflow progress. The main interface does not call the CRM API or use the existing database. The role selector changes the active perspective; it does not authenticate a person. Marking a quotation sent updates its status and activity history; it does not email the customer.

## Pipeline

1. **New:** CRM records an enquiry, customer details, source and estimated value.
2. **Contacted:** the owner follows up and captures site requirements.
3. **Qualified:** required information is complete and CRM editing locks. Qualification checks customer, phone, site type, area, service and source.
4. **Handed off:** CRM assigns an active salesperson in the same team. The Sales owner sees the opportunity; CRM fields remain read-only. A complete New or Contacted lead can also be handed off directly because the handoff action runs the same validation.
5. **Quotation:** Sales records site visits and prepares amount, scope, discount and expiry. Discounts above 10% enter **Pending approval**. A Sales Manager approves before the quote can proceed.
6. **Awaiting customer:** Sales marks the approved draft sent. Quotation editing locks.
7. **Accepted:** Sales records customer approval. The current application stops here; operations planning, technicians, execution, stock, invoicing and certificates are not yet implemented.

An open CRM lead can be marked **Lost** with a reason. A handed-off lead can be reopened only by CRM Manager or Admin with a written reason; reopening clears the current quotation and visit and restores CRM editing. Activity history remains. Admin can archive and restore records; there is no permanent delete action.

## Managers and executives

| Role | Record scope | Main responsibility | Additional authority |
| --- | --- | --- | --- |
| CRM Executive | Own leads | Create enquiries, follow up, capture requirements, qualify and hand off | Cannot reassign or reopen handed-off leads |
| CRM Manager | Team leads | Monitor funnel, sources and workload; handle CRM work across the team | Reassign owners; reopen handoffs with a reason |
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

The current interface lives in `app/components/workspace.jsx`, the role dashboards in `app/components/dashboard.tsx`, the browser state and workflow rules in `app/workspace-model.mjs`, and the shared design in `app/globals.css`.

The workspace fills the browser without an outer frame. Customer names, values, dates and actions use larger text with stronger contrast. `app/components/fluid-motion.jsx` supplies the moving navigation indicator and brief water ripples for pointer and keyboard activation. Buttons act immediately; animation never delays a transition or form submission. Permission switches animate in place, and role/page changes ease into view. System **reduced motion** preferences disable these effects.

The earlier authenticated service and migrations remain available in `app/api/`, `app/auth.ts`, `app/domain.mjs`, `db/` and `drizzle/`. Their endpoints still require staff authentication and are independent of the current browser interface. Existing database records are not imported, reset or changed by the interface. Local credentials, environment files, generated output and runtime state remain ignored by Git.
