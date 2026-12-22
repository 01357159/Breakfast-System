# Breakfast System • Integration test report

The deployed menu, pickup schedule and queue matched the sampled browser responses. Five order cases passed against isolated PostgreSQL. The local checkout showed the offline warning and restored the confirmation button after reconnecting. Live order changes and live recovery remain unverified.

## Results by environment

| Case | Where tested | Expected behavior | Observed result |
| --- | --- | --- | --- |
| TC-API-01 | Vercel / Edge | Menu matches get_menu | PASS. HTTP 200, 107 entries. Item 9001 元氣蛋餅套餐 matched NT$40 original and NT$35 selling price. |
| TC-API-02 | Local integration | Guest submits a pending order | PASS. submit_guest_order returned a new ID, pending status and NT$50 for two NT$25 items. The frontend saved the matching receipt ID. |
| TC-API-03 | Local integration | Guest reads the same order | PASS. guest_orders returned one matching ID, pending status, two items by quantity and the original note. |
| TC-API-04 | Local integration | Owner receives that order once | PASS. owner_orders returned the matching ID once with pending status and NT$50 total. |
| TC-API-05 | Local integration | Owner accepts and guest sees the update | PASS. After set_order_status, both services returned accepted for order A. |
| TC-API-06 | Local integration | Guest cancels a separate pending order | PASS. After cancel_guest_order, both services returned cancelled for B and accepted for A. |
| TC-API-07 | Vercel / Edge | Checkout matches pickup_schedule | PASS for sampled slots. Estimated 02:35, six displayed slots from 02:40 through 03:30 at ten-minute intervals, selected 02:40. |
| TC-API-08 | Vercel / Edge | Cart matches queue_ahead | PASS. Two orders ahead and 27 minutes agreed with pickup_schedule. Both responses showed two takeaway and zero dine-in orders. |
| TC-API-09 | Local UI / Edge | Offline checkout warns and disables submission | PASS for local UI after fix. The original deployed cart had no visible offline warning. Local retest showed a warning and disabled checkout with one NT$60 item. |
| TC-API-10 | Local UI / Edge | Reconnecting restores checkout | PASS for local UI. The recovery banner and orange confirmation button appeared with one item and NT$60 retained. Live data refresh remains open. |

## Repeat the automated cases

From the repository root with frontend dependencies installed, run the following in PowerShell.

```powershell
cd frontend
node --test tests/order-integration.test.js
```

The runner counts five numbered cases plus their parent. The cases run in order and share a fresh in-memory database. The test uses the project order service, Supabase JavaScript client, schema, migrations and PostgreSQL functions. It checks the HTTP method, RPC path and parameter names before routing the request to PGlite. The test supplies in-memory receipt storage, guest and owner identities and a simulated HTTP gateway. No deployed database, credentials or real customer records are required.

These assertions cover service responses and database state. They do not verify rendered screens, production authentication, real PostgREST routing or live polling.

## Remaining browser verification

Use a team-approved test deployment with Supabase configured. Open a guest session and a separate signed-in owner session. Use two test orders because only a pending order can be cancelled.

1. Submit A once. Match the confirmation ID and total with submit_guest_order. Open 訂單記錄 and match guest_orders to that ID.
2. In the owner dashboard, match A in owner_orders. Accept it once. Verify set_order_status succeeds and the guest screen updates without a reload.
3. Submit B and leave it pending. Cancel it from the guest session. Verify both screens show B cancelled and A still accepted.
4. With an unsent cart, switch Edge Network to Offline. Check the warning, disabled button and retained cart. Restore No throttling without a reload. Confirm a fresh get_menu succeeds and compare the displayed menu before recording live recovery as passed.

Record browser results separately. Redact receipts, tokens and customer details from any screenshots.
