# N9VISORA POS — Rebuild v3 (Auth & security foundation)

> v4: shift kasir, batal transaksi, diskon produk, scan barcode, Mode Kasir (PIN), riwayat aktivitas, periode laporan, foto struk (features.js). Data masih tersimpan di browser.

Dark, responsive retail POS frontend built with HTML/CSS/JavaScript. This package evolves the supplied rebuild v2 and adds an optional Supabase Auth entry gate, per-account browser-local data namespace, and role-aware RLS hardening SQL.

## Included frontend functionality
- Dashboard sales summaries, chart, recent transactions, low-stock alerts.
- Product CRUD: add/edit/remove, SKU/barcode, category, price, cost, stock, duplicate SKU validation.
- Cashier: search/category, cart quantities, discount, cash/change validation, QRIS image + manual payment confirmation.
- Completed transactions, stock movements, receipts (print, WhatsApp, share, TXT), CSV reports/transactions.
- Store settings, QRIS setup, JSON backup/import.
- Responsive desktop/mobile layouts.

## Auth mode setup (optional; do not confuse with cloud POS sync)
1. Create a Supabase project.
2. Open `supabase-config.js` and fill `url` and the public `anonKey` (publishable key).
3. Do **not** place the Supabase `service_role` secret in any frontend file.
4. Deploy to Vercel.
5. On first visit, use **Buat akun Owner** to register. If email confirmation is enabled, confirm email then log in.
6. Use Reset password for password recovery.

When credentials are empty, the app runs LOCAL MODE and displays no login gate. In configured Auth mode, login gates app startup and browser-local POS data is namespaced by Auth user ID. That does NOT yet make product/transaction data cloud-synced, nor does it replace database authorization. Cloud data persistence is not implemented in this package.

## Supabase SQL
- Run `supabase-schema.sql` first (base tables and owner baseline).
- Then run `supabase-security-v3.sql` (staff membership roles and role-aware RLS).
- Role values in membership table: `admin`, `cashier`; store owner is implicit from `pos_stores.owner_id`.
- This SQL is a security foundation and must be reviewed/tested in your actual Supabase project before handling real business records. The frontend is still local-storage backed; the SQL policies take effect only for direct authenticated database requests.

## Vercel
Import repository with root as project root. No build step needed. `vercel.json` is included. Serve through HTTPS for auth redirects and browser APIs.

## Test checklist (manual smoke test required)
1. Local mode: blank credentials -> app loads, no sign-in overlay.
2. Configured auth: unauthenticated -> sign-in screen, app shell remains hidden.
3. Create account/sign in/reset password/sign out in a configured Supabase project.
4. Verify data namespaces differ for different Auth user IDs in same browser.
5. CRUD product; duplicate SKU should be rejected.
6. Cash checkout: underpayment rejected; adequate cash completes, receipt appears, stock falls.
7. QRIS checkout: missing QR or unchecked confirmation rejected; confirmed payment completes.
8. Stock out beyond available quantity rejected; stock logs update.
9. Receipt print/share/WhatsApp/TXT; CSV reports; backup/import.
10. Test role permissions directly in Supabase SQL editor/API as Owner/Admin/Cashier and verify RLS denies unauthorized writes.

## Known limitations
- Auth gate and password recovery are connected to Supabase Auth only when project URL and public anon key are configured.
- POS data remains in browser `localStorage`; no cloud synchronization, server-side checkout RPC, staff account invitation screen, or full role-based UI hiding yet.
- QRIS confirmation is manual, not bank/payment-gateway verification.
- Browser smoke test does not replace real project auth/RLS testing.

## Fix for login staying in LOCAL MODE (v3.1)
This build includes the public Supabase URL and publishable key supplied during setup in `supabase-config.js`. `auth-boot.js` now fails closed: if config is absent/invalid, it displays a configuration warning instead of silently opening LOCAL MODE. Ensure Vercel Root Directory points at the folder containing `index.html`, `supabase-config.js`, and `auth-boot.js`; after committing trigger a production redeploy and hard-refresh.
Important: POS data still uses browser-local storage after auth; cloud database sync and end-to-end role authorization are not implemented in this build. Do not treat it as production secure until database schema/RLS and data syncing are completed and tested.
