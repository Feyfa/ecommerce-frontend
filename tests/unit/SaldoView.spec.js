import { describe, expect, it, vi } from 'vitest';
import SaldoView from '@/views/auth/SaldoView.vue';

const HISTORY_PRICE = 125_000;
const { formatSaldoHistoryPrice, getColorMoney } = SaldoView.methods;
const { buildWithdrawNotification, getWithdrawalStatusView } = SaldoView.methods;
const { mergeSaldoHistory, pollSaldo, pollSaldoHistory, pollSaldoSummary } = SaldoView.methods;
const { applySaldoSummary } = SaldoView.methods;

describe('Tampilan nominal riwayat saldo', () => {
    it.each([
        // Jenis mutasi yang dikenali, termasuk nominal dalam bentuk string.
        {
            name: 'pemasukan dengan nominal string',
            row: { type: 'incoming', price: String(HISTORY_PRICE) },
            amount: '+ Rp125.000',
            color: 'text-green-700',
        },
        {
            name: 'penarikan dengan nominal terisi',
            row: { type: 'withdrawal', price: HISTORY_PRICE },
            amount: '- Rp125.000',
            color: 'text-red-700',
        },
        {
            name: 'pengembalian saldo dari penarikan gagal',
            row: { type: 'withdrawal_refund', price: HISTORY_PRICE },
            amount: '+ Rp125.000',
            color: 'text-green-700',
        },
        {
            name: 'pengembalian pembayaran setelah invoice kedaluwarsa',
            row: { type: 'payment_refund', price: HISTORY_PRICE },
            amount: '+ Rp125.000',
            color: 'text-green-700',
        },

        // Jenis mutasi lama dan tipe null tanpa arah saldo yang dikenali.
        {
            name: 'jenis tidak dikenal dengan nominal terisi',
            row: { type: 'legacy_adjustment', price: HISTORY_PRICE },
            amount: 'Rp125.000',
            color: 'text-neutral-700',
        },
        {
            name: 'jenis null dengan nominal terisi',
            row: { type: null, price: HISTORY_PRICE },
            amount: 'Rp125.000',
            color: 'text-neutral-700',
        },

        // Nominal yang hilang, nominal nol, dan field opsional yang tidak dikirim.
        {
            name: 'penarikan dengan nominal null',
            row: { type: 'withdrawal', price: null },
            amount: '—',
            color: 'text-red-700',
        },
        {
            name: 'pemasukan dengan nominal nol',
            row: { type: 'incoming', price: 0 },
            amount: '+ Rp0',
            color: 'text-green-700',
        },
        {
            name: 'baris tanpa jenis dan nominal',
            row: {},
            amount: '—',
            color: 'text-neutral-700',
        },
    ])('memformat $name', ({ row, amount, color }) => {
        // Jalur render memakai kedua formatter untuk teks dan warna nominal.
        expect(formatSaldoHistoryPrice(row)).toBe(amount);
        expect(getColorMoney(row.type)).toBe(color);
    });
});

describe('Status penarikan pada riwayat saldo', () => {
    it.each([
        // Status yang dikirim backend sejak TOK-88.
        {
            status: 'processing',
            label: 'Diproses',
            info: 'Menunggu konfirmasi bank. Saldo ditahan, jangan ulangi penarikan.',
        },
        { status: 'completed', label: 'Berhasil', info: '' },
        { status: 'failed', label: 'Gagal', info: 'Saldo sudah dikembalikan.' },
    ])('menampilkan label $label untuk status $status', ({ status, label, info }) => {
        const view = getWithdrawalStatusView({ type: 'withdrawal', withdrawal_status: status });

        expect(view.label).toBe(label);
        expect(view.info).toBe(info);
    });

    it.each([
        // Penarikan lama, baris non-penarikan, dan status yang tidak dikenal tidak diberi label.
        { name: 'status null', row: { type: 'withdrawal', withdrawal_status: null } },
        { name: 'field tidak dikirim', row: { type: 'incoming' } },
        { name: 'status tidak dikenal', row: { type: 'withdrawal', withdrawal_status: 'queued' } },
    ])('tidak memberi label untuk $name', ({ row }) => {
        expect(getWithdrawalStatusView(row)).toBeNull();
    });
});

describe('Notifikasi setelah tarik saldo', () => {
    it('menyebut Diproses untuk penarikan yang menunggu bank', () => {
        // Dana belum pasti sampai, jadi notifikasi tidak boleh menyebut berhasil.
        expect(buildWithdrawNotification('processing', '100.000')).toEqual({
            type: 'info',
            title: 'Diproses',
            message: 'Penarikan Sebesar Rp100.000 Sedang Diproses',
        });
    });

    it('tetap menyebut berhasil untuk penarikan yang sudah selesai', () => {
        expect(buildWithdrawNotification('completed', '100.000')).toEqual({
            type: 'success',
            title: 'Success',
            message: 'Penarikan Sebesar Rp100.000 Berhasil',
        });
    });
});

describe('Penggabungan riwayat saldo dari polling', () => {
    const processingWithdrawal = { id: 'w-1', type: 'withdrawal', withdrawal_status: 'processing' };
    const olderIncome = { id: 'i-1', type: 'incoming' };
    const shownRows = [processingWithdrawal, olderIncome];

    it('mengganti baris yang sudah tampil di tempat', () => {
        const completedWithdrawal = { ...processingWithdrawal, withdrawal_status: 'completed' };

        const rows = mergeSaldoHistory(shownRows, [completedWithdrawal]);

        expect(rows).toEqual([completedWithdrawal, olderIncome]);
    });

    it('menaruh mutasi baru di atas dengan urutan dari backend', () => {
        const refund = { id: 'r-1', type: 'withdrawal_refund' };
        const failedWithdrawal = { ...processingWithdrawal, withdrawal_status: 'failed' };

        const rows = mergeSaldoHistory(shownRows, [refund, failedWithdrawal]);

        expect(rows).toEqual([refund, failedWithdrawal, olderIncome]);
    });

    it('mengisi daftar yang masih kosong', () => {
        expect(mergeSaldoHistory([], [olderIncome])).toEqual([olderIncome]);
    });

    it('mempertahankan baris hasil scroll yang tidak ikut dikirim ulang', () => {
        expect(mergeSaldoHistory(shownRows, [])).toEqual(shownRows);
    });
});

describe('Polling halaman saldo', () => {
    /**
     * Membuat state halaman saldo minimal untuk memanggil method polling tanpa mount komponen.
     *
     * @param {object} [overrides] State yang ingin diubah dari kondisi halaman diam.
     *
     * @returns {object} Konteks `this` untuk method polling.
     */
    function createPollingContext(overrides = {}) {
        return {
            isFetchSaldo: false,
            isFetchSaldoHistory: false,
            saldoHistoryContainerLoading: false,
            isProcessWithdraw: false,
            pollSaldoSummary: vi.fn(),
            pollSaldoHistory: vi.fn(),
            ...overrides,
        };
    }

    it('memuat ringkasan dan riwayat saat halaman diam', async () => {
        const context = createPollingContext();

        await pollSaldo.call(context);

        expect(context.pollSaldoSummary).toHaveBeenCalledTimes(1);
        expect(context.pollSaldoHistory).toHaveBeenCalledTimes(1);
    });

    const busyFlags = [
        'isFetchSaldo', // ringkasan saldo sedang dimuat
        'isFetchSaldoHistory', // muat awal atau ganti rentang tanggal
        'saldoHistoryContainerLoading', // infinite scroll
        'isProcessWithdraw', // tarik saldo sedang dikirim
    ];

    it.each(busyFlags)('melewati putaran saat %s aktif', async (busyFlag) => {
        const context = createPollingContext({ [busyFlag]: true });

        await pollSaldo.call(context);

        expect(context.pollSaldoSummary).not.toHaveBeenCalled();
        expect(context.pollSaldoHistory).not.toHaveBeenCalled();
    });

    it('membuang riwayat polling saat rentang tanggal diganti di tengah request', async () => {
        const shownRow = { id: 'i-1', type: 'incoming' };
        const context = {
            startDate: '2026-12-01',
            endDate: '2026-12-06',
            saldoHistory: [shownRow],
            saldoHistoryRequestVersion: 1,
            mergeSaldoHistory,
            $store: {
                dispatch: vi.fn(async () => {
                    // User mengganti rentang tanggal sebelum respons polling diterima.
                    context.saldoHistoryRequestVersion = 2;

                    return { saldoHistory: [{ id: 'w-1', type: 'withdrawal' }] };
                }),
            },
        };

        await pollSaldoHistory.call(context);

        expect(context.saldoHistory).toEqual([shownRow]);
    });

    it('membuang ringkasan polling saat saldo dimuat ulang di tengah request', async () => {
        // Saldo yang sudah dimuat ulang user dan tidak boleh ditimpa respons polling lama.
        const reloadedTotal = 50_000;
        const context = {
            saldoTotal: reloadedTotal,
            saldoRequestVersion: 1,
            applySaldoSummary,
            $store: {
                dispatch: vi.fn(async () => {
                    // Tarik saldo memuat ulang saldo sebelum respons polling diterima.
                    context.saldoRequestVersion = 2;

                    return { saldoTotal: HISTORY_PRICE };
                }),
            },
        };

        await pollSaldoSummary.call(context);

        expect(context.saldoTotal).toBe(reloadedTotal);
    });
});
