# Galaxy Inn POS v2

Mobile-first cashier-led POS built with Next.js App Router, React, TypeScript and Supabase.

## Implemented workspace
- Supabase email/password sign-in
- Overview metrics and recent sales
- Cashier POS for bottle/unit and shot sales, discounts and atomic checkout
- Product catalogue and stock receiving
- Waiter tabs, cashier stock issuance and returns
- Staff directory and expense entry
- Sales summary reporting

## Business rules
- Every sale is processed by the cashier.
- Waiters are staff records, not system login accounts.
- No offline transaction synchronisation.
- Authorization uses trusted app_metadata.role, never user-editable user_metadata.
- Never expose the Supabase service-role key in browser code.

## Local setup
1. Copy .env.example to .env.local.
2. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.
3. Run npm install, then npm run dev.
4. Run npm run typecheck and npm run build before deployment.

## Deployment recovery
- Vercel project: galaxy-inn-v2, linked to grimr3896/galaxy-inn-v2 and the main production branch.
- Framework: Next.js; Node.js runtime: 22.x.
- Required public build/runtime variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Never configure or expose the Supabase service-role key in the browser.
- The first Vercel build used an older commit whose src/app/page.tsx contained malformed JSX. The corrected application page is committed on main after that failed deployment.
- A Git push to main is the normal deployment trigger. If Vercel's deployment API daily quota is exhausted, do not repeatedly call the deployment API; wait for the quota reset and inspect the Git integration deployment instead.
- A release is complete only after Vercel reports the production deployment READY and the deployed login page and authenticated workflows have been smoke-tested.

## Admin provisioning blocker
Both requested admin identities were checked in Supabase Auth and neither currently exists. The available connector does not expose an Auth Admin create/invite-user action. Create both accounts in Supabase Dashboard > Authentication > Users, then assign trusted app_metadata.role=admin. Do not insert directly into auth.users or commit passwords.

## Database migration source
Ten migrations are already recorded in the live Supabase project, but their original SQL bodies were not retained in Git. This repository does not invent SQL pretending to be those originals. A reviewed baseline including tables, constraints, indexes, RLS policies, grants, views and private/public RPC definitions must be generated and reconciled before a fresh-project bootstrap.

## Release status
The live backend and application foundation are in place, but this is not production-certified. Admin provisioning, authenticated end-to-end RLS tests and a clean migration replay remain release gates. CI typecheck and production build must pass, and Vercel must report the current main commit READY, before this release can be called deployed.
