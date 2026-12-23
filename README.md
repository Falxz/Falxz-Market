# N9VISORA POS — rebuild package

A dark, responsive retail point-of-sale frontend in HTML/CSS/JavaScript.

## What works in this package

- Dashboard totals, seven-day sales bars, recent transactions, and low-stock panel.
- Product CRUD (add/edit/delete), category, SKU/barcode text, sale price, cost, stock.
- Cashier product filtering, category filter, cart quantities, remove items, discount, cash tender/change.
- Manual QRIS image setup, displayed during checkout, with cashier confirmation checkbox.
- Completed sales saved to local browser storage; stock decremented and stock movement recorded.
- Receipt preview, print, WhatsApp text, native share (if browser supports it), TXT download.
- Inventory stock-in/out/adjust, low-stock and empty-stock filters, movement log.
- Transaction search/date/payment filters, transaction CSV export.
- Date-range reports, revenue/payment method breakdown, product ranking, CSV export.
- Store profile, low stock threshold, QR image, JSON backup and import.
- Responsive sidebar and layouts for mobile and desktop.

## Run locally / deploy to Vercel

This is a static site. Put the files in a GitHub repository and import it in Vercel. No build command is required; output directory is the project root. `vercel.json` is included.

## Important: storage and Supabase status

**The app in this ZIP is local-browser mode.** Data is saved in `localStorage` on the device/browser and is not synced across devices or users. QRIS is a manual image display and does not automatically verify a bank payment. A cashier must confirm that funds arrived before completing a QRIS sale.

The file `supabase-schema.sql` provides a starting database schema with owner-based RLS. It is not yet connected to this frontend: cloud sync needs Supabase project URL, anon key, authentication screens, and tested sync/transaction logic. Do not publish service-role keys in frontend code. Do not treat the app as multi-user cloud POS until that integration is implemented and verified.

## Test checklist

1. Add a product; edit it; check its data in the product table and cashier catalog.
2. Add products to cart; change quantities/remove; verify subtotal, discount and total.
3. Cash: test underpayment (must be rejected), then adequate tender (change calculated); finish sale and inspect receipt.
4. Verify stock decrements and movement log records sale.
5. QRIS: upload QR image in settings; choose QRIS; verify image is visible; unchecked confirmation must block checkout; checked confirmation completes sale.
6. Test receipt print, WhatsApp link, share (where supported), TXT download.
7. Test stock in/out/adjust and prevent stock-out beyond available amount.
8. Test transaction filtering and CSV; report date filtering and CSV.
9. Test JSON backup/import and mobile layout.

Local persistence can be cleared by browser storage cleanup; make backups regularly.
