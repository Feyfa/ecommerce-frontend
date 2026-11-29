# TOK-89 Transaction Expiry QA

[TOK-89](https://muhammadjidan-31088882.atlassian.net/browse/TOK-89) expires
unpaid invoices after their payment deadline and returns their stock. The
backend sends `invoice_status = expired` and a new `counts.expired`, and accepts
`status_filter=expired`. This page shows that state. Local verification used
frontend branch `bug/jd-tok-89`, based on `d5c6dfb`.

## Local scenarios

- **TOK-89-FE-01 Expired label.** Passed. The transaction card and the detail
  modal show `Kedaluwarsa` for an expired invoice, for buyer and seller, even
  though its `transaction_status` is still `approved_seller`.
- **TOK-89-FE-02 No payment or approval action.** Passed. Neither the card nor
  the modal shows `Copy VA` for an expired invoice, and the modal shows no
  seller approval button.
- **TOK-89-FE-03 Pending stays unchanged.** Passed. A pending invoice still shows
  `Selesaikan Pembayaran`.
- **TOK-89-FE-04 Kedaluwarsa tab.** Passed. The buyer and seller transaction
  pages list a `Kedaluwarsa` filter with `counts.expired`. The buyer route query
  `status=expired` opens it.
- **TOK-89-FE-05 Seller dashboard.** Passed. A recent transaction with an
  expired invoice shows `Kedaluwarsa` in neutral colors instead of
  `Perlu Diproses`. Removing the new check temporarily made the test fail with
  `Perlu Diproses`.
- **TOK-89-FE-06 Checks.** Passed. `npm run test:unit` (52 tests, 41 before),
  `npm run lint`, `npm run format:check`, and `npm run build` passed.
- **TOK-89-FE-07 Browser flow.** Passed, local, with the backend on
  `bug/jd-tok-89` after `php artisan migrate`:
  - A buyer checkout of one Burger Krabby Patty created a `pending` invoice
    shown as `Selesaikan Pembayaran` with `Copy VA`. The product stock went
    from 99 to 98. The VA was not paid.
  - The invoice `expired_at` was moved 10 minutes into the past in the local
    database, beyond the five-minute grace period.
  - `php artisan transaction:expire` printed `selected=1 expired=1 skipped=0`.
    The invoice became `expired` with `stock_restored_at` set, the stock went
    back to 99, and `laravel.log` stayed empty. A second run printed
    `selected=0 expired=0 skipped=0`.
  - Buyer: the `Kedaluwarsa` tab had count 1 and listed the transaction as
    `Kedaluwarsa` with its product summary and no `Copy VA`. Its detail modal
    had no `Copy VA` either. `Belum Dibayar` had count 0, showed
    `Transaksi Tidak Ditemukan`, and no `Menunggu Pembayaran` notice.
  - Seller: the `Kedaluwarsa` tab had count 1 and listed the transaction,
    `Perlu Persetujuan` had count 0, and the detail modal showed no
    `Setujui Transaksi` button. The product page showed `Stok: 99`.
  - Seller dashboard: `Transaksi Terbaru` labelled the row `Kedaluwarsa`, and
    `Pesanan Baru` stayed 0.
  - The local database had no overdue `pending` invoice before the migration,
    so marking old invoices without returning stock was not seen in the
    browser. It is covered by the backend migration tests.

## Local coverage

The unit tests call the component computed properties and methods directly
with plain objects. They do not render the components, so layout and the
Element Plus select are covered only by the browser flow.
