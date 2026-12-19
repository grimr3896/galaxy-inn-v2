# GALAXY INN V2 — Supabase database

Project: `wjrrcvljhkciuzgmdxck` (EU West / Ireland).

The migration `20261218235939_galaxy_inn_v2_core_schema.sql` creates the PostgreSQL schema from the current POS data model in `server/db.ts`: roles, profiles, categories, products, pour variants, inventories, stock batches, bottles, stock movements, device authorisations, customers, sales, sale items, payments, expenses, cash-ups, suspended orders, audit logs, business settings, waiters, waiter issuances, collections, returns, and incidents.

The migration seeds only the three role definitions and the single business-settings row. It does not create passwords, users, product records, or sales data.

## Important: application connection status

The database schema has been created in Supabase, but the Express application is **not yet using PostgreSQL for its live POS queries**. The existing route modules depend on the synchronous `node:sqlite` API (`db.prepare().get/all/run`) and SQLite-specific transaction behavior. PostgreSQL drivers are asynchronous, so replacing the adapter requires a coordinated conversion of authentication, inventory, sales, finance, waiter, and device operations to asynchronous PostgreSQL queries and real SQL transactions. Simply adding a connection string or a health-check would not connect the actual POS data operations.

Until that conversion and tests are complete, the running application continues to use its existing SQLite database. Do not assume POS data has been moved to Supabase; no SQLite data was copied.

## Connection and secrets

When the Express migration is implemented, configure the hosted runtime with a private PostgreSQL connection string (`DATABASE_URL`) obtained from Supabase Dashboard → Project Settings → Database → Connection string. Use the Supavisor session pooler connection for long-lived Node server deployments where appropriate. Keep the password in the host's secret/environment settings only. Never commit it, put it in a `VITE_*` variable, or expose a service-role/secret key to the browser.

## Security

The migration revokes direct table and sequence privileges from the `anon` and `authenticated` API roles. The Supabase security advisor still reports RLS disabled on the 27 public tables. Before exposing any table through the Data API, enable RLS and add policies appropriate to the trusted Express authentication model. Do not add broad `USING (true)` policies. The current Express custom session tokens are not Supabase Auth JWTs, so the existing owner-scope policy migration from the earlier schema is not compatible and has been retired as a no-op.

## Migration workflow

Apply future DDL changes through versioned files in `supabase/migrations/` and verify them against the live project before deploying application changes.
