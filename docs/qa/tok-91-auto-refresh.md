# TOK-91 Auto-refresh QA

[TOK-91](https://muhammadjidan-31088882.atlassian.net/browse/TOK-91) makes the
balance page and the buyer and seller transaction pages reload their data every
15 seconds while the browser tab is visible. Since TOK-90, payment and
withdrawal statuses change asynchronously through Xendit webhooks and scheduled
checks. Local verification uses frontend branch `feature/jd-tok-91`, based on
`2977b19`. The backend is unchanged.

## Automated checks

- `VisibilityPolling.spec.js`: rounds every 15 seconds, no overlap while a
  request is slow, no requests while the tab is hidden, an immediate reload when
  the tab becomes visible, a full stop after `stop()`, and a failed round does
  not stop polling.
- `SaldoView.spec.js`: newest history rows replace shown rows in place, new
  rows go on top, rows from infinite scroll stay, busy states skip a round, and
  stale responses after a date range change or a balance reload are discarded.
- `TransactionPolling.spec.js`:
  - seller polling keeps the approval state and the open modal;
  - busy states skip a round, and stale responses are discarded;
  - an empty page moves back to the last filled page;
  - buyer `Belum Dibayar` changes cover paid, expired, mixed, remaining
    invoices, and unrelated changes;
  - `counts` from another search term or date range are not compared;
  - the notification titles and the tab switch are checked.

## Local scenarios

Checked locally on 6 December 2026 in Chrome against `app.ecommerce.dev`, with
the uncommitted `feature/jd-tok-91` working tree, the local backend on `main`,
Xendit Test Mode, and webhooks delivered through the local ngrok tunnel. A
scenario passes only when DevTools Network shows no page reload (no Clerk
`environment`, `client`, or `me` request) between the action and the change.

| ID | Action | Expected result | Local result |
| --- | --- | --- | --- |
| TOK-91-FE-01 | Withdraw Rp5.000 and keep `Pengaturan` > `Saldo` open. | `Diproses` becomes `Berhasil` without a reload, within about 15 seconds after the Disbursement webhook. | Passed. A withdrawal made at 13:44 changed from `Diproses` to `Berhasil` between 13:50:13 and 13:50:25, and the hold note disappeared. Network showed only `saldo`, `saldo-history`, and Clerk token refreshes. |
| TOK-91-FE-02 | Buyer has one unpaid invoice and stays on `Belum Dibayar`, then pays it on the payment page in another tab. | `Pembayaran Diterima` notification, then the page switches to `Semua` and shows the transaction. | Passed twice (13:25 and 13:31). The notification appeared, the page switched to `Semua`, and the unpaid banner disappeared. |
| TOK-91-FE-03 | Buyer has two unpaid invoices on `Belum Dibayar` and pays one. | The list gets shorter and the notification appears; the page stays on `Belum Dibayar`. | Passed (13:23). The `Belum Dibayar` badge went from 2 to 1 and the page stayed on the tab. |
| TOK-91-FE-04 | An unpaid invoice expires (local `expired_at` moved back, then `transaction:expire`). | `Tagihan Kedaluwarsa` notification, then the page switches to `Kedaluwarsa`. | Passed (13:55). `transaction:expire` reported `selected=1 expired=1`; the notification appeared and the page switched to `Kedaluwarsa`, with the new invoice on top. |
| TOK-91-FE-05 | Seller transaction page is open while the buyer pays. | The status and the filter badges change without a reload. | Passed. The new order appeared on its own and `Semua` went from 6 to 7 (13:30), then the status became `Perlu Persetujuan` after payment (13:31). |
| TOK-91-FE-06 | With DevTools Network open, hide the tab for more than 30 seconds, then show it again. | No requests while hidden; one request right after the tab is visible. | Passed. The tab was hidden for about one minute with no requests, and one transaction request was sent when it became visible again. |
| TOK-91-FE-07 | During a round, keep a detail modal open, type a search term, and keep a checkout `invoice` highlight. | The modal stays open, the typed term is not overwritten, and the highlight stays. | Partly checked in the browser. The modal stayed open and the highlight stayed through several rounds. The search part is covered by `TransactionPolling.spec.js`, not by a browser check. |

## Local notes and limitations

- A first FE-01 attempt was discarded because Chrome reloaded the background tab
  under memory pressure, so that change could not be attributed to polling.
- Payments in FE-02, FE-03, and FE-05 were simulated on the local `Bayar` page
  in Xendit Test Mode. No real payment was made.
- Accepted limitations from the design are not checked here: saldo polling only
  refreshes the newest 30 history rows, an open detail modal keeps its snapshot,
  and the `Belum Dibayar` notification appears only on that tab.
- Found during QA but outside TOK-91: the checkout success notification says
  `Pembayaran Berhasil` while the virtual account is still unpaid.
