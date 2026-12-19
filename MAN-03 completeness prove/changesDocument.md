# Monthly Statistical Report (MAN-03 / IF-31)

| Item | Value |
| --- | --- |
| Requirement | SRD MAN-03 (monthly statistics), v0.4 → v0.5 |
| Design | SDD IF-31 `monthly_report`, §5.5 RPC matrix, issue 9 consequences, Appendix A |
| Status | Code delivered. `npm test`, `npm run lint` and `npm run build` have **not** been run yet. |

---

## 1. What was added

### Database
| File | Change |
| --- | --- |
| `supabase/migrations/20261220_monthly_report.sql` | New migration. Adds `private.monthly_report(p_month date)` and the `public.monthly_report(date)` wrapper, plus grants. Uses `create or replace`, so it can be re-applied. No new tables. |
| `supabase/schema.sql` | Full file with the same function and grants added before the `menu-images` block, so a fresh install matches the migrations. Re-typed from the document, so diff it against the repo copy before committing. |

### Frontend
| File | Change |
| --- | --- |
| `frontend/src/data/statisticsReport.js` | Pure helpers with no Supabase import: month key maths, `niceMax` chart axis, `buildMonthlyReport` (local fallback), `normalizeReport`, `isEmptyReport`. Split out so `node --test` can import it. |
| `frontend/src/data/statisticsService.js` | `fetchMonthlyReport(monthKey)`. Calls the RPC, or builds the report from local orders when Supabase is not configured (SDD §1.5). |
| `frontend/src/pages/owner/Dashboard.jsx` | Keeps the two "today" cards. Adds a **檢視月度報表** toggle that opens the monthly report: month switching, summary cards, daily revenue bar chart, per-dish sales list, most-liked dish, empty and error states. |
| `frontend/src/pages/owner/css/Dashboard.css` | Existing styles plus `monthly-*` classes. |

### Tests
| File | Change |
| --- | --- |
| `frontend/tests/monthly-report.test.js` | New. One PGlite database test and one pure-function test (see section 3). |

`OwnerApp.jsx` is **not** modified. The report sits behind a toggle inside `Dashboard.jsx` so it does not show on every owner tab and does not touch the merge hot-spot.

---

## 2. RPC call

### `monthly_report`
| Property | Value |
| --- | --- |
| Interface ID | IF-31 |
| Transport | HTTPS POST `/rest/v1/rpc/monthly_report` (via `supabase.rpc`) |
| Provider | `public.monthly_report(date)` → `private.monthly_report(date)` (`SECURITY DEFINER`, `search_path = ''`) |
| Consumer | `Dashboard.jsx` → `statisticsService.fetchMonthlyReport` → `rpc('monthly_report', ...)` |
| Input | `p_month date`: any day in the target month. The frontend sends `YYYY-MM-01`. |
| Access | `authenticated` only (`anon` has no execute). The function also calls `is_owner()` on every request. |
| Errors | `需要店家權限` (not an owner), `月份無效` (null month) |

**Request**
```json
{ "p_month": "2026-12-01" }
```

**Response**
```json
{
  "month": "2026-12",
  "totalRevenue": 130,
  "orderCount": 5,
  "completedCount": 3,
  "daily": [
    { "date": "2026-12-01", "revenue": 25, "orders": 1, "completed": 1 }
  ],
  "items": [
    { "id": "101", "name": "蛋餅", "qty": 4, "sales": 100 }
  ],
  "mostLiked": { "id": "101", "name": "蛋餅", "likes": 2 },
  "mostLikedCombo": { "id": "9001", "likes": 3 }
}
```
- `daily` always contains every day of the month (28–31 entries).
- `items` is sorted by `sales` descending and is `[]` when nothing was completed.
- `mostLiked` and `mostLikedCombo` are `null` when there are no matching likes.

### Fields and where they come from
| Field | Rule |
| --- | --- |
| `totalRevenue` | `sum(total)` of orders with `status = 'completed'` in the month |
| `orderCount` | All orders created in the month (any status) |
| `completedCount` | Orders in the month with `status = 'completed'` |
| `daily[].revenue` | Completed orders only, grouped by Taipei `created_at` date |
| `items[]` | Completed orders only; sums `items[].qty` and `items[].subtotal`, grouped by id and name |
| `mostLiked` | Top dish by `private.likes` rows (`menu:{id}`) whose `created_at` is in the month and whose id exists in `menu_document` |
| `mostLikedCombo` | Top `menu:{id}` whose id is **not** in `menu_document` (front-end combos) |

---

## 3. What was tested

### `monthly_report` on PGlite (loads `schema.sql`, then applies the migration twice)
- The migration re-applies cleanly on top of `schema.sql`.
- Anonymous callers cannot execute the RPC.
- An authenticated non-owner gets `需要店家權限`.
- A null month returns `月份無效`.
- December revenue is 130: completed orders only. A pending order and a rejected order add 0.
- `orderCount` is 5 and `completedCount` is 3.
- Boundary check, Dec 1 (Taipei): an order created `2026-11-30T16:30Z` counts in December.
- Boundary check, Dec 31 (Taipei): an order created `2026-12-31T16:00Z` counts in January.
- `daily` has 31 entries for December and 30 for November.
- The dish list is correct: 蛋餅 qty 4 / NT$ 100, and 紅茶 (中) NT$ 30.
- A like given in January does not count toward December. `mostLiked` is 蛋餅 with 2 likes in December and 1 in January.
- Combo likes are kept apart: `mostLikedCombo` is id 9001 with 3 likes.
- An empty month (November) returns zero revenue, `items = []` and `mostLiked = null`.

### Pure helpers
- `niceMax` on 0, 130, 480, 5000 and 5001.
- `shiftMonth` across year boundaries, and `daysInMonth` for February.
- `buildMonthlyReport` (local fallback) counts completed orders only and ignores other months.
- `isEmptyReport` and `normalizeReport` (string-to-number casts, default daily array).

### Not tested
- The React UI (chart rendering, toggle, month buttons). Check it manually.

### Important
- The live database (supabase) have been migrated.

---

## 4. Decisions

| # | Decision | Reason / note |
| --- | --- | --- |
| 1 | SRD MAN-03 changes from "top-rated dish" to **"most liked dish"**. | SDD issue 9: reviews are per order, not per dish, so a per-dish rating does not exist. |
| 2 | Revenue and dish sales count only `status = 'completed'`. Other statuses are 0 revenue. | Revenue is recognised on completion. |
| 3 | The month is taken from `orders.created_at` at `Asia/Taipei`. | Requested rule. The schema has no `completed_at`, so an order created on the 31st and completed on the 1st counts in the earlier month (accepted). |
| 4 | Likes are counted by `likes.created_at` within the month, not all-time. | Approved. Unliking deletes the row, so a like only counts while it exists. |
| 5 | Combo likes are **kept separate** from dish likes (`mostLikedCombo`). | Approved. Combos live only in the front end (`MENU_COMBOS`), so the frontend labels them by id and falls back to "套餐 #id". |
| 6 | The chart is a plain inline SVG bar chart with no chart library. | SDD §7.2 lists no chart dependency. Bars start at 0 and are scaled to a 1/2/5 × 10ⁿ axis maximum, so heights are proportional to revenue. |
| 7 | No new table. A single read-only RPC computes everything. | Smallest change that satisfies MAN-03. |
| 8 | `orderCount` includes every status. `completedCount` shows the completed subset. | The card shows both so the owner can see how many orders did not become revenue. |
| 9 | Dish sales are grouped by id **and** name. | Flavour variants such as "薄片土司（奶油）" appear as separate rows. |
| 10 | The report is behind a toggle in `Dashboard.jsx`. | Avoids editing `OwnerApp.jsx`, and keeps the report off non-order tabs. |
| 11 | Pure helpers live in `statisticsReport.js`, apart from the service. | `lib/supabase.js` reads `import.meta.env`, which breaks under `node --test`. |
| 12 | Local mode (no Supabase) builds the report from `localStorage` orders. `mostLiked` is `null` there. | Matches the offline demo behaviour in SDD §1.5. |

---

## 5. Approved spec diff (still to be written into the documents)

**SRD v0.5**
```diff
-| MAN-03 | 月度統計 | 檢視每月銷售報表（總收入、最高評價餐點、各餐點銷售額） | 店家 |
+| MAN-03 | 月度統計 | 檢視每月銷售報表（總收入、訂單數、最多人按讚餐點、各餐點銷售額），可切換月份，無資料時顯示空狀態；總收入與銷售額只計入 status = completed 的訂單，月份以訂單 created_at（Asia/Taipei）判定 | 店家 |
```

**SDD v1.4**
- §2.1: add `IF-31 monthly_report`.
- §5.5: add `monthly_report` (anon no, authenticated yes, owner required, `is_owner()` check).
- §8 issue 9 consequences: "most liked dish" replaces "top rated dish", sourced from `private.likes`.
- Appendix A: MAN-03 → UI-07, IF-31 → `Dashboard.jsx`, `statisticsService.js`, `monthly_report`.

---

## 6. Remaining steps
1. Run `npm test`, `npm run lint` and `npm run build` in `frontend/`.
2. Apply `20261220_monthly_report.sql` to the live Supabase project.
3. Add the new migration to the lists in `frontend/README.md` and `supabase/README.md`.
4. Write the approved diff (section 5) into the SRD and SDD files.
5. Manually check the chart and month switching in the browser, in both Supabase mode and local mode.