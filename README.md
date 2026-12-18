# Galaxy Inn POS v2

Backend foundation for Galaxy Inn's cashier-led hospitality POS.

## Live backend

- Supabase project: `galaxy` (EU West)
- Database: PostgreSQL 17
- Currency: KES
- Timezone: Africa/Nairobi
- Authentication: Supabase Auth
- Database security: Row Level Security enabled on every public table

## Implemented modules

- Staff profiles, roles and business settings
- Product catalogue, categories, suppliers and purchase records
- Inventory balances and immutable inventory movement ledger
- Bottle and measured-shot stock accounting (millilitres)
- Atomic checkout RPC with payment splitting, stock deduction and audit entry
- Cashier sessions and cash reconciliation
- Waiter tabs, issued items, returns/collections tracking
- Expenses and audit logs

## Operating rules

- All sales are processed by the cashier.
- Waiters do not log in to the POS. They are stored as staff records and linked to waiter tabs.
- The cashier records which waiter took which drinks/table, and records returns and money collected.
- No offline transaction synchronisation is included.
- Admin/owner permissions come from trusted Supabase `app_metadata.role`, never user-editable metadata.
- Never put a Supabase service-role key in browser code or a `NEXT_PUBLIC_*` variable.

## Environment

Copy `.env.example` to `.env.local` and fill in the Supabase project URL and publishable key from the Supabase dashboard.

## Core RPCs

- `checkout_sale(p_items, p_payments, p_discount, p_notes)`: atomic sale, payments, inventory deduction and audit record.
- `receive_purchase(p_purchase_id)`: receive a draft purchase and add stock. Admin/owner only.

Use the typed helper functions in `src/lib/pos.ts`.

## Admin account setup

Create the two requested Auth users through Supabase Auth Admin, then assign `app_metadata.role = "admin"` to each. Do not assign admin rights through `user_metadata`. Passwords should be entered through the Auth Admin flow and not committed to this repository. The connected Supabase tools in this session do not expose the Auth Admin create-user operation, so the two accounts are not yet provisioned.

## Current limitation

The repository was empty when inspected. This commit establishes the backend integration scaffold; it does not claim a complete user interface or end-to-end production POS. Database migrations were applied to the live Supabase project and should be checked into this repository as versioned SQL before a future redeployment workflow.
