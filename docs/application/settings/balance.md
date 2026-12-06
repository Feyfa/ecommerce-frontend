# Balance

This document explains the balance settings page in `Pengaturan`.

## Applies To

Buyer and seller.

## Purpose

The balance settings page lets a user view active balance, review balance history, filter history by date range, and withdraw available balance to a bank account.

## Main Files

- `src/views/auth/SaldoView.vue`
  Owns balance summary, history list, date range filter, withdraw modal, and withdrawal form behavior.

- `src/views/auth/settings/SettingsView.vue`
  Owns the shared settings shell and route placement.

- `src/utils/visibilityPolling.js`
  Shared polling helper used for the balance auto-refresh (TOK-91).

## Balance Summary

The summary card shows:

- total active balance;
- `Saldo Penghasilan`;
- `Saldo Refund`;
- `Tarik Saldo` action.

## History

The history card shows:

- `History` title;
- Element Plus date range picker;
- balance transaction rows;
- income amount in green with a `+ Rp` prefix;
- withdrawal amount in red with a `- Rp` prefix;
- `Pengembalian Saldo` (`withdrawal_refund`) amount in green with a `+ Rp`
  prefix;
- `Pengembalian Pembayaran` (`payment_refund`, TOK-90) amount in green with a
  `+ Rp` prefix. The backend writes it when Xendit confirms a VA payment only
  after the invoice expired; the amount is in the buyer's refund balance and can
  be withdrawn;
- transaction description and related invoice/reference text.

Withdrawal status:

Since TOK-88 the backend holds the balance before Xendit confirms a withdrawal
and sends `withdrawal_status` on every history row. A withdrawal row shows a
label next to its title:

| `withdrawal_status` | Label | Info text below the description |
| --- | --- | --- |
| `processing` | `Diproses` (amber) | `Menunggu konfirmasi bank. Saldo ditahan, jangan ulangi penarikan.` |
| `completed` | `Berhasil` (green) | none |
| `failed` | `Gagal` (red) | `Saldo sudah dikembalikan.` |

A `null` or unknown value shows no label. That covers withdrawals made before
TOK-88, whose final status was never recorded. A failed withdrawal keeps its
`- Rp` row, and the backend adds a separate `Pengembalian Saldo` row that
returns the amount. The backend's 24-hour overdue alert is an internal log and
is never shown in the UI.

History amounts should use Indonesian thousands separators even when the API sends the price as a string. For example:

```text
+ Rp120.000
- Rp20.000
```

Incoming transaction descriptions should show the same invoice id that appears in the transaction detail modal.

The history title and date range control should be vertically aligned.

On desktop, the date range control uses the same compact `320px` proportion as Audit Log. It must remain wide enough to read the selected start and end dates without dominating the card header.

## Date Range

The balance history date filter uses responsive Element Plus date pickers that share the same date state and API request behavior:

- desktop uses one `el-date-picker` with `type="daterange"`;
- mobile uses separate start and end `el-date-picker` controls with `type="date"` so the calendar stays inside the narrow viewport;
- the start date cannot be later than the selected end date;
- the end date cannot be earlier than the selected start date;
- history reloads after both date boundaries are available.

The desktop picker should visually follow the Audit Log date filter style:

- one combined date range input;
- calendar icon;
- start date and end date separated by `-`;
- compact `Mulai` and `Selesai` placeholders;
- consistent border and focus state;
- popper placement that does not cover important content more than necessary.

On mobile, display `Tanggal mulai` and `Tanggal selesai` as full-width stacked fields with the same label, input, and vertical spacing proportions used by Audit Log.

## Withdraw Modal

The withdraw modal includes:

- `Nominal` input;
- `Rp` prefix;
- `Tarik Semua` shortcut;
- bank account selection list;
- cancel action;
- withdraw submit action.

The `Rp` prefix and amount input should feel like one soft input group, not two unrelated controls.

## Validation

Withdrawal should not submit when required input or selected bank account data is invalid.

Use visual disabled state for unavailable actions.

## Withdrawal Result

After a successful request, the new history row is added at the top and the
balance is reloaded. The notification follows `saldoHistory.withdrawal_status`:

- `processing`: an info notification titled `Diproses` with
  `Penarikan Sebesar Rp{amount} Sedang Diproses`;
- anything else: the success notification
  `Penarikan Sebesar Rp{amount} Berhasil`.

Xendit normally answers `PENDING`, so most new withdrawals show `Diproses`
until the backend receives Xendit's Disbursement webhook, or its
`withdrawal:check` safety net sees the final status (TOK-90). The page then
picks up the new label through auto-refresh.

After an error, the page shows `response.data.message`, then reloads the
balance and the history. When Xendit rejected the request, the reload shows the
`Gagal` withdrawal and its `Pengembalian Saldo` row.

## Auto-refresh

Since TOK-91 the page reloads its data every 15 seconds while the browser tab is
visible, so a withdrawal or payment confirmed by webhook appears without a manual
reload.

- Each round sends `GET /saldo` and `GET /saldo-history` (8 requests per minute,
  under the API limit of 60 per minute per user). The interval and the
  visibility handling live in `src/utils/visibilityPolling.js`.
- The next round is scheduled only after the previous one finishes, so requests
  never overlap.
- Rounds are silent: no spinner and no error notification. A failed round is
  retried on the next one.
- A hidden tab sends no requests. When the tab becomes visible again, the page
  reloads once immediately and then resumes the interval. Polling stops when the
  user leaves the page.
- A round is skipped while the balance or history is already loading, while
  infinite scroll is loading the next page, or while a withdrawal is being sent.
- The history request has no excluded ids, so the backend returns the newest 30
  rows in the selected date range. Rows already on screen are replaced in place,
  for example `Diproses` becoming `Berhasil`. Rows not on screen yet, such as
  `Pengembalian Saldo` after a failed withdrawal, are added at the top in the
  backend order. Rows loaded by infinite scroll stay as they are.
- A response sent before the user changed the date range, or before the page
  reloaded the balance after a withdrawal, is discarded.

Limitation: only the newest 30 rows are refreshed. An older `processing`
withdrawal below them changes its label after the user reloads the history.

## Store/API Usage

Balance and withdrawal actions are handled through Vuex actions in `src/store.js`.

Keep backend field names unchanged when building payloads for balance history and withdrawal.
