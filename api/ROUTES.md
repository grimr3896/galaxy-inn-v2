# Vercel API routes

This project stays within the Vercel Hobby serverless-function limit by grouping related API paths into shared handlers:

- `auth/[action].ts`: authentication, session refresh, logout, and bootstrap status.
- `admin/devices.ts` and `admin/devices/[...segments].ts`: terminal listing, registration, approval, and revocation.
- `finance/[...segments].ts`: dashboard and expense routes.
- `inventory/categories.ts`: category listing.
- `pos/catalog.ts`: POS catalog.
- `waiters.ts` and `waiters/[id].ts`: waiter listing, registration, and profile updates.

Implementation modules live under `server/handlers/` and use explicit `.ts` import extensions for the Node ESM runtime.
