# GALAXY Supabase migration

The GALAXY Supabase project now contains the core POS schema (businesses, allowlisted profiles, application sessions, inventory, sales, finance, cash-ups, waiter accountability, device authorisations and audit logs).

## Initial administrator allowlist

- `tonylangat3896@gmail.com` — `ADMIN_1` / owner scope `ADMIN_1`
- `mosesmutai10@gmail.com` — `ADMIN_2` / owner scope `ADMIN_2`

The database trigger assigns the two allowlisted email addresses their corresponding administrator roles. Other authenticated sign-ups currently receive the CASHIER role; public sign-up must be disabled or restricted in Supabase Auth before production. No passwords are stored in SQL or source control. Create/invite each administrator through Supabase Auth and use Supabase's password reset/invitation flow.

## Session lifetime

`public.app_sessions` is intended for three-hour application sessions, but the current SQLite Express authentication implementation issues stateless signed sessions. The session TTL in `server/auth.ts` has been set to three hours and production now requires a stable `SESSION_SECRET` (at least 32 characters). Supabase-backed session creation, revocation, and per-request validation against `app_sessions` remain to be implemented. This is separate from Supabase Auth JWT expiry/refresh settings.

## Owner separation

Owner-managed stock and expense tables use `owner_code` and RLS. An administrator can manage only records for their own owner scope; shared expenses remain visible to both administrators. Sales headers and shared operational records remain business-wide so cashiers and both administrators can reconcile the same till.

## Application migration status

The existing Express routes still use the local SQLite adapter in `server/db.ts`. Do not deploy this app as Supabase-backed until the auth and all route modules have been migrated to Supabase/Postgres transactions and verified. In particular, sales, inventory movements, waiter issuances/collections/returns, and offline replay must be implemented as atomic/idempotent database operations. Do not dual-write SQLite and Postgres.

Required client configuration:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY` (or publishable key)

Required server-only configuration if a trusted backend needs elevated operations:
- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY` (never expose to Vite/browser variables)

Use the authenticated user's JWT for normal data operations so Postgres RLS is enforced. Never use the service role key for ordinary user CRUD.
