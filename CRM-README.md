# ID Pest CRM

First CRM release: leads, follow-ups, qualification and sales handoff, visits, quotations, discount approvals, customer approval records, role dashboards, user administration, soft deletion and audit history.

## Start

Open the private deployed site and sign in with ChatGPT. The first signed-in owner initializes the workspace as Admin. Under Team & access, add members using their ChatGPT sign-in email and one of the six prescribed roles. Membership and Site audience are separate: the initial Site is owner-private. Team use requires explicitly sharing the Site through supported Sites access controls, after the owner has initialized it. Adding a member does not send email.

Create a lead, complete customer name, phone, service, site address and requirement notes, and assign an active salesperson during qualification. Qualification locks the lead. The separate Hand off to sales action makes the opportunity visible to its salesperson. Managers can reopen with a reason; the previous record remains in the audit snapshot. CRM reopen clears the current quotation and visit, and is blocked while a quotation is accepted.

Sales can schedule visits, record notes and prepare INR quotations. The initial discount limit is 10%; discounts above this require a Sales Manager. Mark quotation sent records delivery outside the app; no email is sent. Customer approval requires an evidence/reference note and locks the quotation. Printable quotations use the browser print dialog. Accepted quotations show Awaiting operations; operational planning, inventory, technicians, execution, invoicing and certificates are not implemented in this CRM phase.

## Access rules

CRM Executives see their own leads; Sales Executives see only their own handed-off opportunities. CRM Managers see all leads; Sales Managers see all handed-off opportunities. Management is read-only. Admin manages users and archives/restores records but cannot create quotations or approve discounts. Reassignment is limited to the appropriate department manager or Admin. Every mutation is authorized on the server; the browser cannot select a role. Reversals and archive/restore require a reason. There is no hard-delete API.

## Storage and concurrency

Cloudflare D1 stores the workspace in a versioned document. Updates compare the expected version and atomically persist records with audit snapshots. Concurrent edits produce a conflict and require refresh. This intentionally simple first-release model is suitable for a small team; a normalized schema and paginated reporting should precede large-scale rollout. There is no browser-local business-record storage. Auth identity is supplied by Sites; local mock sign-in exists only in the development integration.

## Assumptions

- Currency INR; business dates Asia/Kolkata.
- Required qualification fields and 10% discount threshold are initial defaults.
- Lead conversion = currently handed-off leads / non-archived leads. Quote win rate = accepted quotations / all current quotations. Pipeline excludes accepted quotes. Metrics are current-state summaries, not historical cohort analytics.
- No demo business data is seeded in production. Local test data lives only in local D1.

## Development and validation

`npm run dev` starts the local preview. Visit `/signin-with-chatgpt?return_to=/` for local mock authentication. `npx tsc --noEmit` checks types; `node --test app/domain.test.mjs` checks workflow and permission boundaries. `node scripts/smoke.mjs` performs local HTTP checks and creates a local test lead. `npm run build` builds the server and client.

Schema is in `db/schema.ts`; generated SQL is in `drizzle/`. Apply pending local migrations with the starter README instructions. Sites applies hosted migrations on publication. Never replay applied migrations or commit credentials/runtime data.

Browser visual QA could not be performed during initial delivery because the browser automation host was unavailable. Build, type, domain and HTTP checks were used instead.
