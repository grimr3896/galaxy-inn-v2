# Galaxy Inn POS v2

Cashier-led hospitality POS backend for Galaxy Inn.

## Live backend
- Supabase project: galaxy (EU West), PostgreSQL 17
- Currency: KES; timezone: Africa/Nairobi
- Supabase Auth with Row Level Security on all public tables

## Modules
- Profiles, roles, business settings
- Product catalogue, categories, suppliers and purchase records
- Inventory balance and movement ledger
- Bottle and measured-shot stock accounting in millilitres
- Atomic checkout with split payments, stock deduction and audit trail
- Cashier sessions and reconciliation
- Waiter tabs, stock issues, returns and collections
- Expenses and audit logs

## Operating rules
- All sales go through the cashier.
- Waiters do not log in. They are staff records linked to waiter tabs.
- No offline transaction synchronisation.
- Admin authorization uses trusted app_metadata.role, never user-editable user_metadata.
- Never expose the service-role key to the browser.

## Environment
Copy .env.example to .env.local and set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.

## Core RPCs
- checkout_sale: atomically completes a sale, payments, inventory deduction and audit record.
- receive_purchase: receives a draft purchase and adds stock (admin/owner only).
- issue_waiter_item / return_waiter_item: tracks stock issued to waiters and returned stock.

## Admin setup status
The two requested admin accounts are not yet provisioned. They must be created through Supabase Auth Admin and assigned app_metadata.role=admin. The connected Supabase tools available in this session do not expose Auth Admin create-user, so I could not safely create or set their passwords.

## Scope limitation
The repository was empty at inspection. The live database has been provisioned, but the full UI, end-to-end tests, and checked-in versioned SQL migrations are not complete. This is a backend foundation, not a production-ready complete POS.
