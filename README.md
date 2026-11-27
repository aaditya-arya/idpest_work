# ID Pest CRM

The main application is a browser-based fumigation CRM prototype. It opens directly with the **Viewing as** role selector: Admin, CRM Manager, CRM Executive, Sales Manager and Sales Executive. No sign-in is needed.

## Run locally

```powershell
npm run dev
```

Open the **Local** URL printed in the terminal. Keep the terminal running; press Ctrl+C to stop. Vite selects another port if its default port is occupied. There is one app and one development command; the separate `demo/` app and `npm run demo` command have been removed.

## Use the workspace

- **Overview:** three role-specific metrics and focused panels for leads, follow-ups, visits, approvals or team access.
- **Viewing as:** switches role and record visibility immediately. Executives see their own records, managers their team, and Admin all teams.
- **Customer records:** primary actions stay visible. Expand **More actions** for qualification, reassignment, reopening, visits and archiving. Disabled actions explain their permission or stage restriction on hover or keyboard focus.
- **Team & access:** Admin can change the simulated permission matrix and staff roles. Changes take effect immediately; ownership and handoff locks still apply.
- **Activity:** records changes, handoffs, approvals, denied validation and written reversal reasons.
- **Workspace options** (the top-right `…` menu): open assumptions, the five-step demo script or **Reset demo**.

Fifteen realistic leads span all five stages. Estimated lead values and quotation amounts feed their respective pipelines. Handoff validates customer, phone, site type, area, service and source. Handed-off CRM fields lock; CRM Manager or Admin must provide a reason to reopen. Discounts above 10% enter a Sales Manager approval queue. Unconfirmed rules carry yellow assumption tags.

State is simulated and saved only in this browser's localStorage. Reset restores the original records, permissions, users and walkthrough progress. The main interface does not call the CRM API or use the existing database. A role switch demonstrates access rules; it does not authenticate a person.

## Checks

```powershell
npm test
npx tsc --noEmit
npm run build
```

The current interface lives in `app/components/workspace.jsx`, the role dashboards in `app/components/dashboard.tsx`, the browser state and workflow rules in `app/workspace-model.mjs`, and the shared design in `app/globals.css`.

The workspace fills the browser without an outer frame. Customer names, values, dates and actions use larger text with stronger contrast. `app/components/fluid-motion.jsx` supplies the moving navigation indicator and brief water ripples for pointer and keyboard activation. Buttons act immediately; animation never delays a transition or form submission. Permission switches animate in place, and role/page changes ease into view. System **reduced motion** preferences disable these effects.

The earlier authenticated service and migrations remain available in `app/api/`, `app/auth.ts`, `app/domain.mjs`, `db/` and `drizzle/`. Their endpoints still require staff authentication and are independent of the browser prototype. Existing database records are not imported, reset or changed by the prototype. Local credentials, environment files, generated output and runtime state remain ignored by Git.
