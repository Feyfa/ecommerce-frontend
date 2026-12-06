# TOK-90 Xendit Webhook QA

[TOK-90](https://muhammadjidan-31088882.atlassian.net/browse/TOK-90) moves the
VA payment and withdrawal statuses to Xendit webhooks, with scheduled checks as
the safety net. The backend no longer marks an invoice paid inside the payment
simulation request, and it can now write a `payment_refund` balance history
row. Local verification used frontend branch `bug/jd-tok-90`, based on
`7caf09c`.

## Local scenarios

- **TOK-90-FE-01 Payment simulation message.** Passed in the browser on
  5 December 2026. After a successful simulation of a Rp25.000 BCA VA the
  payment page showed `Pembayaran Diproses` with a message that the status
  changes after Xendit confirms it, instead of `Berhasil Dibayar`. After the
  FVA paid webhook arrived through an ngrok tunnel and the pages were reloaded,
  the buyer and seller transaction pages showed the invoice as paid.
- **TOK-90-FE-02 Late payment refund row.** Passed in unit tests and in the
  browser on 6 December 2026. `SaldoView.spec.js` covers a `payment_refund`
  row. After a replayed late payment for a Rp30.000 expired invoice, the buyer's
  saldo page showed `Saldo Refund` Rp30.000 in the total and one
  `Pengembalian Pembayaran` row with `+ Rp30.000` in green, like the other
  incoming rows. A second replay of the same payment added no row.

Not covered locally: automatic refresh of the saldo and transaction pages,
which is TOK-91.
