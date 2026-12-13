# Transaction

This document explains the current transaction feature from the frontend side.

The goal is to document the buyer and seller transaction UI in one place because both roles share the same feature shape: transaction list, filters, compact transaction cards, pagination, and a detail modal. Role-specific behavior is handled by props, labels, and available actions.

## Purpose

The transaction pages let authenticated users review transaction history and continue the next action for each role.

Current supported actions:

- Show transaction status filters with backend-provided counts.
- Search transactions by seller, buyer, product, invoice, transaction number, or payment name.
- Filter transactions by date range.
- Sort transactions by newest or oldest transaction date.
- Paginate transaction history with a shared numeric pagination component.
- Show compact transaction cards.
- Keep buyer pending payments separate from paid transaction history.
- Open transaction details in a modal.
- Copy buyer virtual account numbers.
- Copy invoice IDs from the detail modal.
- Let sellers approve transactions that are waiting for seller action.

## Main Files

- `src/views/auth/buyer/TransactionView.vue`
  Buyer transaction page. It owns buyer filters, pending-payment notice behavior, buyer default status, buyer search/date/sort state, pagination state, and modal state.

- `src/views/auth/seller/TransactionView.vue`
  Seller transaction page. It owns seller filters, seller search/date/sort state, pagination state, seller approval state, and modal state.

- `src/components/transaction/TransactionCard.vue`
  Shared compact transaction card used by buyer and seller pages.

- `src/components/transaction/TransactionDetailModal.vue`
  Shared modal for transaction details, invoice copy, payment information, product list, shipping information, notes, price details, and seller approval action.

- `src/components/transaction/TransactionInfoRow.vue`
  Small shared label/value row used inside the detail modal.

- `src/components/PaginationView.vue`
  Shared pagination component used by transaction pages.

- `src/utils/visibilityPolling.js`
  Shared polling helper used by the buyer and seller auto-refresh (TOK-91).

- `src/store.js`
  Vuex actions for transaction list loading and seller transaction approval.

- `src/assets/style/style.css`
  Transaction date picker overrides.

- `src/assets/style/select-element-ui.css`
  Transaction status and sort select overrides.

## Routes

The transaction views are reached through authenticated buyer and seller routes.

```text
/buyer/transaction
/seller/transaction
```

The buyer checkout flow routes to the buyer transaction page after checkout succeeds.

## Shared Filters

Both buyer and seller transaction pages send filter state to the backend through `getTransactions`.

Request parameters:

- `user_type`: `buyer` or `seller`.
- `status_filter`: selected transaction status filter.
- `search`: search keyword.
- `sort`: `newest` or `oldest`.
- `page`: current page number.
- `per_page`: page size.
- `date_from`: optional `YYYY-MM-DD` start date.
- `date_to`: optional `YYYY-MM-DD` end date.

The current UI uses:

- an Element Plus status select with a compact count badge;
- a text input for search;
- an Element Plus date range picker with Indonesian start and end date placeholders;
- an Element Plus select for newest/oldest sorting.

On wide desktop screens, the transaction toolbar keeps the capped search input on the left and groups the status select, date range picker, and sort select on the right.

## Buyer Transaction Page

The buyer page defaults to paid transaction history. A `status` route query matching a known filter value
overrides that default on load; any other value falls back to the paid default.

Buyer status filters:

- `Semua`: paid transaction history only.
- `Belum Dibayar`: pending invoices. A multi-store invoice uses one card per invoice, while a single-store invoice keeps the regular transaction card.
- `Menunggu Penjual`: paid transactions waiting for seller approval.
- `Selesai`: completed transactions.
- `Kedaluwarsa`: invoices the backend expired after their payment deadline. One card per seller transaction,
  with pagination, like paid history. `Semua` only shows paid transactions, so this tab is the only place a buyer
  can find an unpaid checkout again. The `status=expired` route query opens it.

Important buyer behavior:

- Pending invoices are intentionally not mixed into the paid history list by default.
- When pending payments exist and the buyer is not already on `Belum Dibayar`, the page shows a `Menunggu Pembayaran` notice.
- Clicking the notice switches the page to `pending_payment`.
- Since TOK-90 the Test Mode payment page (`BayarView.vue`) only asks Xendit to simulate the payment and
  shows `Pembayaran Diproses`. The invoice moves from `Belum Dibayar` to `Menunggu Penjual` after the backend
  receives Xendit's FVA paid webhook (or its safety-net check), the same way as a real bank payment. The
  transaction page picks up the new status through auto-refresh (see [Auto-refresh](#auto-refresh)).
- After a successful checkout the page receives `status=pending_payment` and `invoice=<id>` as route query,
  highlights the loaded invoice card, scrolls it into view, and then clears the query so refresh and back
  navigation do not highlight anything again. A checkout covering several sellers still produces one pending
  card because the buyer has one payment obligation and one virtual account. No modal is opened automatically.
- The highlight persists while the buyer stays on the page and is dropped as soon as the status filter,
  date range, sort order, search term, or page changes.
- Matching runs only against the already loaded, buyer-scoped list, so an unknown, foreign, or already paid
  invoice simply opens the page with nothing highlighted.
- The pending-payment tab does not show pagination because it is an action queue, not history browsing.
- Pending payment cards focus on payment method, virtual account number, expiry date, total payment, store count,
  and copy action when an invoice covers several stores. A single-store pending card keeps its regular transaction
  presentation. In the grouped detail modal, the shipping address is shown once beneath the invoice because it belongs
  to the checkout, while every store package shows its own products, courier, shipping price, and seller note.
- Paid transaction cards focus on product summary, seller display name, each store's product subtotal plus shipping price, and detail action.

## Seller Transaction Page

Seller status filters:

- `Semua`: all seller transaction rows.
- `Belum Dibayar`: buyer has not paid the invoice yet.
- `Perlu Persetujuan`: buyer has paid and the seller must approve the transaction.
- `Selesai`: completed seller transaction rows.
- `Kedaluwarsa`: rows whose invoice expired unpaid. Their stock has already been returned by the backend.

Important seller behavior:

- Seller cards show the buyer name as the counterparty.
- Seller cards show `Total Pendapatan`, based on product price only.
- The detail modal shows `Setujui Transaksi` when the transaction is paid and waiting for seller approval.
- Seller approval dispatches `approvedTransaction`.

## Auto-refresh

Since TOK-91 the buyer and seller transaction pages reload the active list every 15 seconds while the browser tab
is visible. Payments confirmed by Xendit's webhook or the backend safety net therefore appear without a manual
reload.

Shared polling behavior:

- One round repeats the same `GET /transaction` request as the visible list: status filter, page, search term,
  date range, and sort order. That is 4 requests per minute, under the API limit of 60 per minute per user.
- The response carries `counts`, so the filter badges and the buyer `Menunggu Pembayaran` notice update together
  with the list.
- The next round is scheduled only after the previous one finishes. A hidden tab sends no requests; when it
  becomes visible again, the page reloads once immediately. Polling stops when the user leaves the page.
- Rounds are silent: no spinner, no skeleton, and no error notification. A failed round is retried on the next
  one.
- A round is skipped while the list is already loading or a typed search term is still waiting for its
  debounce, so it never overwrites what the user is typing.
- A user action that starts while a round is in flight wins; the older polling response is discarded.
- An open detail modal stays open and keeps the snapshot it was opened with.
- When the active page becomes empty because its transactions changed status, the page moves back to the last
  page that still has rows.

Buyer only:

- The `invoice` highlight from checkout is kept during polling and the page does not scroll again.
- On `Belum Dibayar`, the page compares `counts` with the previous response for the same search term and date
  range:
  - `paid` went up: notification `Pembayaran Diterima`. `paid` covers `Menunggu Penjual` and `Selesai`, so a
    seller approving within the same 15 seconds is still detected;
  - `expired` went up: notification `Tagihan Kedaluwarsa`;
  - both can appear in the same round.
- When `Belum Dibayar` becomes empty, the page switches to `Semua` after a payment, or to `Kedaluwarsa` when
  the invoices only expired. The switch uses the normal filter change, so the checkout highlight is cleared.
- When other invoices remain, the list only gets shorter and the notification still appears.
- On other buyer tabs, the notice and the filter badges update without a notification.

Seller only:

- Polling never resets the approval state, and a round is skipped while an approval request is being sent.

## Transaction Card

`TransactionCard.vue` is role-aware through the `role` prop.

Display rules:

- Buyer cards display `seller_name`.
- Seller cards display `buyer_name`.
- Buyer pending cards show payment details instead of product images. A multi-store pending card uses the label
  `Pesanan dari N toko` and shows the invoice total only once.
- Non-pending cards show the first product, quantity, price, and `+n produk lainnya` when more products exist.
- Buyer pending totals use `Total Pembayaran`.
- Buyer paid totals use `Total Harga`.
- Seller totals use `Total Pendapatan`.
- The total block is capped rather than fixed in width, and the label wraps before the amount does, so large
  amounts stay inside the card instead of overflowing it.
- The optional `highlighted` prop adds an accent ring and a `Baru Saja Dibuat` chip next to the status badge.
  It defaults to `false`, so the seller page is unaffected. The ring pulses three times on appearance and then
  settles into a static ring, because the highlight persists until a filter changes and a continuous animation
  would distract while the card is being read. The pulse is suppressed under `prefers-reduced-motion`.

Status mapping in the card and the detail modal:

```text
invoice_status = expired
  -> expired ("Kedaluwarsa", checked first)

invoice_status = pending
  -> pending_payment

invoice_status = done and transaction_status = approved_seller
  -> waiting_seller

invoice_status = done and transaction_status = done
  -> done
```

An expired invoice keeps `transaction_status = approved_seller` from checkout, so `expired` is checked before the
other rules. Expired cards show the product summary instead of the payment card, and neither the card nor the modal
shows `Copy VA` or the seller approval button.

Payment logos are currently resolved from `/img/bca.png` when `payment_name` contains `bca`.

## Detail Modal

`TransactionDetailModal.vue` keeps long transaction details out of the list card.

The modal includes:

- status badge and transaction date;
- role-based counterparty label;
- invoice ID with copy icon button;
- full product list;
- shipping courier, estimation, and buyer address;
- buyer note;
- payment method and expiry date;
- virtual account number and copy button, for a buyer's `pending` invoice only;
- price summary;
- seller approval action when applicable.

For buyer pending invoices covering several stores, the detail modal keeps the payment and combined price summary in
the right column. The left column shows the invoice, one shared shipping address, and separately labelled store
packages. Each package separates its shipping details from `Catatan untuk <nama toko>` so the note is not presented as
a shipping attribute. Every package uses one outer card with divider-separated product, shipping, and note areas.
Regular buyer and seller transaction details use the same visual hierarchy in one `Detail Pesanan` card, and the seller
sees the label `Catatan dari Pembeli`.

The modal hides the virtual account number for `expired` and `done` invoices, the same rule as the transaction card
(`showPaymentCard`). Xendit rejects an expired virtual account and a `done` invoice is already paid, so showing the
number would only invite a payment attempt. The seller never sees the virtual account.

The modal is intentionally used instead of expanding long details inline. This keeps the list scannable and leaves room for future transaction details to grow.

## Pagination

`PaginationView.vue` receives the backend `pagination` object and emits `change-page`.

Expected pagination shape:

```json
{
  "current_page": 1,
  "last_page": 1,
  "per_page": 5,
  "total": 0,
  "from": 0,
  "to": 0
}
```

The pagination UI shows:

- current item range;
- previous and next controls;
- page numbers;
- ellipsis when the page count is large.

Buyer pending-payment lists do not show pagination. Other transaction lists use pagination.

## API Calls

The frontend uses these backend API actions through `src/store.js`:

```text
GET  /api/transaction
POST /api/transaction/approved
```

Authenticated requests use the current Clerk session token attached by the shared Axios interceptor.

## UI Notes

- The page title is `Transaksi`.
- The list uses compact cards to keep transaction history scannable.
- Transaction details are opened in a modal instead of inline expansion.
- Pending payment is treated as a separate action queue.
- Copy actions use the browser clipboard fallback and show Element Plus notifications.
- Status, date, and sort controls use Element Plus styling so they match the transaction filter bar.
- The transaction card keeps action buttons aligned with the total block.

## Known Decisions

- Transaction documentation is centralized in one frontend document because buyer and seller share most UI concepts.
- Buyer `Semua` intentionally means paid transaction history, not pending invoices.
- Pending payment rows are separated so unpaid invoices do not get buried inside paid history.
- The buyer should see the seller company name when available. The backend falls back to the seller user name when no company name exists.
- The seller should see the buyer user name.
