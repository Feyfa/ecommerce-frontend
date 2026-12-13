# TOK-92 Checkout Toast And Expired VA QA

[TOK-92](https://muhammadjidan-31088882.atlassian.net/browse/TOK-92) fixes two
buyer views that gave misleading payment information:

- after checkout, the success notification said `Pembayaran Berhasil` (the
  backend message) while the invoice was still `pending` and the virtual
  account was unpaid;
- the buyer detail modal still showed the virtual account number for `expired`
  and `done` invoices, although the copy button and the transaction card already
  hid it outside `pending`.

The fix is frontend-only. The backend still returns `message: 'Pembayaran
Berhasil'` from checkout; the frontend no longer shows it. Local verification
uses frontend branch `bug/jd-tok-92`, based on `138bf47`.

## Automated checks

- `CheckoutNotification.spec.js`:
  - the success notification is titled `Pesanan Dibuat` with the message
    `Silakan bayar lewat Virtual Account sebelum batas waktu.`;
  - the backend message `Pembayaran Berhasil` and the title `Success` are not
    shown;
  - the redirect to `buyer_transaction` with `status=pending_payment` and
    `invoice=<id>` is unchanged, and a response without an invoice id still
    redirects without query.
- `TransactionStatus.spec.js`, `Nomor VA di modal detail`:
  - a buyer `pending` invoice still renders the VA number and
    `Copy Virtual Account`;
  - buyer `expired`, `done` waiting for the seller, and `done` finished invoices
    render neither;
  - the seller never sees the VA number;
  - the modal rule `showPaymentAccount` matches the card rule `showPaymentCard`
    for every status and role.
  - Putting back the old modal rule (`role == 'buyer'`) made the three buyer
    `expired` and `done` cases fail, so the tests catch the original bug.

## Local scenarios

Checked locally on 13 December 2026 in Chrome against `app.ecommerce.dev`, with
the uncommitted `bug/jd-tok-92` working tree served by Vite, the local backend on
`main`, and Xendit Test Mode. Buyer `muhammad jidan`, seller `Toko Fisika`.
Invoice states were confirmed with read-only queries on the local database.

| ID | Action | Expected result | Local result |
| --- | --- | --- | --- |
| TOK-92-FE-01 | Buyer checks out 1 Dimsum Isi 5 with BCA Virtual Account. | Notification `Pesanan Dibuat` / `Silakan bayar lewat Virtual Account sebelum batas waktu.`; the page opens `Belum Dibayar` and highlights the new invoice. | Passed (10:17). One screenshot showed the new notification, the `Belum Dibayar` filter, and the `Baru Saja Dibuat` highlight. The database showed invoice `a372bca5` as `pending` with a VA, Rp25.000, expiring 14 December 10:00. |
| TOK-92-FE-02 | Open the detail modal of that `pending` invoice as buyer. | The VA number and `Copy Virtual Account` are shown. | Passed (10:18). The modal showed VA `381659999095435`, the same number as the card, and the copy button. |
| TOK-92-FE-03 | Open the detail modal of an `expired` invoice and of a paid (`done`) invoice as buyer. | No VA number and no copy button; method and expiry date stay. | Passed. Expired Dimsum Isi 5 from 6 December 13:53 (10:19) and paid Burger Krabby Patty from 6 December 13:30, waiting for the seller (10:20): both showed BCA Virtual Account and `Expired` only. |
| TOK-92-FE-04 | Open the detail modal of the new `pending` order as seller. | Unchanged: no VA number. | Passed (10:22). The seller modal for invoice `a372bca5` showed the method and `Expired` only. |
| TOK-92-FE-05 | Run `npm run lint`, `npm run format:check`, `npm run test:unit`, and `npm run build`. | All pass. | Passed on 13 December 2026: lint and format clean, 110 tests passed (97 before), build succeeded with the existing chunk-size warning only. |

## Local notes and limitations

- FE-03 reused an expired and a paid invoice left by earlier local QA (TOK-89 and
  TOK-91). A finished (`Selesai`) invoice was not opened in the browser; it uses
  the same `done` rule and is covered by `TransactionStatus.spec.js`.
- FE-04 checked only the new `pending` order in the browser. Seller modals for
  `expired` and `done` invoices are covered by unit tests; the seller never saw
  the VA row before this change either.
- The FE-01 invoice was left unpaid. No real payment was made; it expires on its
  own through the running scheduler.
