# Breakfast System • Integration test report

On 2026-12-23, all seven automated order scenarios passed against isolated PostgreSQL at commit `fc2e51d`. Browser checks on Vercel covered the menu, scheduling, queue and guest actions. The owner dashboard, recovery after the fix and rejection of stale edits still need deployed browser checks.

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
| TC-API-11 | Local integration | Guest edits a pending order in place | PASS. Quantity changed from two to three at NT$25 each. Both views showed the update. The ID, creation time, daily number, pickup time and receipt were preserved. |
| TC-API-12 | Local integration | Protect accepted orders and require a receipt | PASS. The database rejected an edit after acceptance. Without a saved receipt the service stopped before sending a request. |

## Customer browser evidence

The deployed Edge checks covered seven case IDs including 01, 07 and 08 above. These observations used different orders and prices from the automated fixtures.

| Case | Order | Vercel observation |
| --- | --- | --- |
| TC-API-02 | D01 | At 03:06, `submit_guest_order` returned a pending, unpaid dine-in order for table A-00. One 元氣蛋餅套餐 cost NT$35. |
| TC-API-03 | D01 | `guest_orders` and 訂單狀態 showed the same order, table, time and item. |
| TC-API-06 | D01 | `cancel_guest_order` returned `cancelled`. The screen showed 已取消 and removed the edit and cancel actions. |
| TC-API-11 | D02 | One NT$35 meal became two for NT$70. The screen retained D02, 03:45 and the 04:21 estimate. It showed 不要洋蔥 and 系統整合測試，請勿製作. The `update_guest_order` response was still pending. |

The automated test checks the internal ID and receipt. The screenshots establish the visible order number and do not confirm cancellation of D02.

In a separate local UI check, discarding the draft kept the original NT$60 order. Saving two meals produced NT$120. Removing the last item displayed 「請至少保留一項餐點。」 and disabled saving. Discarding that empty draft preserved NT$120.

## Repeat the automated cases

From the repository root with frontend dependencies installed, run the following in PowerShell.

```powershell
cd frontend
node --test tests/order-integration.test.js
```

The runner reports eight tests for this file, counting seven cases (02–06, 11 and 12) and their parent. These are included in the full suite of 156 tests. The cases run in order and share a fresh in-memory database. The test uses the project order service, Supabase JavaScript client, schema, migrations and PostgreSQL functions. It checks the HTTP method, RPC path and parameter names before routing the request to PGlite. The test supplies in-memory receipt storage, guest and owner identities and a simulated HTTP gateway. No deployed database, credentials or real customer records are required.

These assertions cover service responses and database state. They do not verify rendered screens, production authentication, real PostgREST routing or live polling.

## Remaining browser verification

Use a team-approved test deployment with Supabase configured. Keep guest and authorized owner sessions separate. Use test data only.

1. **04–05**. Submit one test order. Check that it appears once in the owner dashboard with the same number and amount. Open a guest edit draft. Accept the order as the owner and verify that the guest status updates without reloading.
2. **12**. Verify the stale draft cannot overwrite the accepted order. Check both views for the original quantity and total.
3. **09–10**. With an unsent cart, switch Edge Network to Offline. Check the warning, disabled confirmation button and retained cart. Restore No throttling without reloading. Confirm a fresh `get_menu` succeeds, the menu matches the response and checkout recovers.

Record deployed results separately. Redact receipts, tokens and customer details from screenshots.
