import { describe, expect, it, vi } from 'vitest';
import { ElNotification } from 'element-plus';
import BuyerTransactionView from '@/views/auth/buyer/TransactionView.vue';
import SellerTransactionView from '@/views/auth/seller/TransactionView.vue';

// Toast diganti mock agar test bisa membaca judul yang ditampilkan tanpa merender DOM.
vi.mock('element-plus', () => ({
    ElMessageBox: { confirm: vi.fn() },
    ElNotification: vi.fn(),
}));

// Halaman yang diminta melewati halaman terakhir setelah transaksinya pindah status.
const STALE_PAGE = 3;
const LAST_FILLED_PAGE = 2;

const filledResponse = {
    transactions: [{ id: 'transaction-1' }],
    counts: { all: 1 },
    pagination: { last_page: LAST_FILLED_PAGE },
};
const emptyResponse = {
    transactions: [],
    counts: { all: 0 },
    pagination: { last_page: LAST_FILLED_PAGE },
};

/**
 * Membuat state halaman transaksi seller minimal untuk memanggil method polling tanpa mount.
 *
 * @param {object} [overrides] State yang ingin diubah dari kondisi halaman diam.
 *
 * @returns {object} Konteks `this` dengan `pollTransactions` terikat untuk pemanggilan ulang.
 */
function createSellerContext(overrides = {}) {
    const context = {
        show: { loading: false },
        isFetchingTransactions: false,
        searchTimeout: null,
        isSellerApprovedTransaction: {},
        transactionRequestVersion: 0,
        page: 1,
        selectedTransaction: null,
        buildTransactionQuery: () => ({ page: context.page }),
        setTransactionResponse: vi.fn(),
        resolvePollFallbackPage: SellerTransactionView.methods.resolvePollFallbackPage,
        $store: { dispatch: vi.fn(async () => filledResponse) },
        ...overrides,
    };

    context.pollTransactions = SellerTransactionView.methods.pollTransactions.bind(context);

    return context;
}

describe('Polling transaksi seller', () => {
    it('memperbarui daftar tanpa me-reset persetujuan dan modal yang terbuka', async () => {
        const openedTransaction = { id: 'transaction-1' };
        const context = createSellerContext({
            selectedTransaction: openedTransaction,
            isSellerApprovedTransaction: { 'transaction-2': false },
        });

        await context.pollTransactions();

        expect(context.setTransactionResponse).toHaveBeenCalledWith(filledResponse);
        expect(context.selectedTransaction).toBe(openedTransaction);
        expect(context.isSellerApprovedTransaction).toEqual({ 'transaction-2': false });
    });

    it.each([
        { name: 'daftar awal dimuat', overrides: { show: { loading: true } } },
        { name: 'request user berjalan', overrides: { isFetchingTransactions: true } },
        { name: 'pencarian menunggu debounce', overrides: { searchTimeout: 1 } },
        { name: 'persetujuan dikirim', overrides: { isSellerApprovedTransaction: { t: true } } },
    ])('melewati putaran saat $name', async ({ overrides }) => {
        const context = createSellerContext(overrides);

        await context.pollTransactions();

        expect(context.$store.dispatch).not.toHaveBeenCalled();
        expect(context.setTransactionResponse).not.toHaveBeenCalled();
    });

    it('membuang respons polling saat seller mengganti filter di tengah request', async () => {
        const context = createSellerContext();

        context.$store.dispatch = vi.fn(async () => {
            // getTransactions dari aksi seller menaikkan versi sebelum respons polling tiba.
            context.transactionRequestVersion++;

            return filledResponse;
        });

        await context.pollTransactions();

        expect(context.setTransactionResponse).not.toHaveBeenCalled();
    });

    it('mundur ke halaman terakhir yang berisi saat halaman aktif menjadi kosong', async () => {
        const context = createSellerContext({ page: STALE_PAGE });
        const dispatch = vi.fn();

        dispatch.mockResolvedValueOnce(emptyResponse);
        dispatch.mockResolvedValueOnce(filledResponse);
        context.$store.dispatch = dispatch;

        await context.pollTransactions();

        expect(context.page).toBe(LAST_FILLED_PAGE);
        expect(context.$store.dispatch).toHaveBeenCalledTimes(2);
        expect(context.setTransactionResponse).toHaveBeenCalledWith(filledResponse);
    });
});

describe('Halaman tujuan saat respons polling kosong', () => {
    const { resolvePollFallbackPage } = SellerTransactionView.methods;

    it.each([
        {
            name: 'halaman masih berisi',
            page: STALE_PAGE,
            response: filledResponse,
            expected: null,
        },
        {
            name: 'halaman masih ada',
            page: LAST_FILLED_PAGE,
            response: emptyResponse,
            expected: null,
        },
        {
            name: 'daftar kosong total',
            page: 1,
            response: { transactions: [] },
            expected: null,
        },
        {
            name: 'halaman melewati halaman terakhir',
            page: STALE_PAGE,
            response: emptyResponse,
            expected: LAST_FILLED_PAGE,
        },
    ])('$name', ({ page, response, expected }) => {
        expect(resolvePollFallbackPage.call({ page }, response)).toBe(expected);
    });
});

describe('Perubahan tagihan Belum Dibayar buyer', () => {
    const { resolvePendingPaymentChange } = BuyerTransactionView.methods;
    const previousCounts = { pending_payment: 2, paid: 3, expired: 1 };

    it.each([
        {
            name: 'semua tagihan dibayar',
            nextCounts: { pending_payment: 0, paid: 5, expired: 1 },
            expected: { isPaid: true, isExpired: false, nextFilter: 'paid' },
        },
        {
            name: 'semua tagihan kedaluwarsa',
            nextCounts: { pending_payment: 0, paid: 3, expired: 3 },
            expected: { isPaid: false, isExpired: true, nextFilter: 'expired' },
        },
        {
            name: 'dibayar dan kedaluwarsa bersamaan',
            nextCounts: { pending_payment: 0, paid: 4, expired: 2 },
            expected: { isPaid: true, isExpired: true, nextFilter: 'paid' },
        },
        {
            name: 'masih ada tagihan lain',
            nextCounts: { pending_payment: 1, paid: 4, expired: 1 },
            expected: { isPaid: true, isExpired: false, nextFilter: null },
        },
    ])('$name', ({ nextCounts, expected }) => {
        expect(resolvePendingPaymentChange(previousCounts, nextCounts)).toEqual(expected);
    });

    it.each([
        {
            name: 'tagihan tidak berkurang',
            nextCounts: { pending_payment: 2, paid: 4, expired: 1 },
        },
        {
            name: 'tagihan berkurang tanpa penyebab yang dikenali',
            nextCounts: { pending_payment: 1, paid: 3, expired: 1 },
        },
        {
            name: 'respons tanpa counts',
            nextCounts: undefined,
        },
    ])('tidak mengumumkan apa pun saat $name', ({ nextCounts }) => {
        expect(resolvePendingPaymentChange(previousCounts, nextCounts)).toBeNull();
    });
});

describe('Polling transaksi buyer', () => {
    const pendingCounts = { pending_payment: 1, paid: 3, expired: 0 };
    const paidCounts = { pending_payment: 0, paid: 4, expired: 0 };
    const paidResponse = { transactions: [], counts: paidCounts, pagination: { last_page: 1 } };
    const { buildCountsQueryKey, resolvePendingPaymentChange } = BuyerTransactionView.methods;

    /**
     * Membuat state halaman transaksi buyer minimal di tab Belum Dibayar tanpa mount komponen.
     *
     * @param {object} [overrides] State yang ingin diubah dari kondisi halaman diam.
     *
     * @returns {object} Konteks `this` dengan `pollTransactions` terikat untuk pemanggilan ulang.
     */
    function createBuyerContext(overrides = {}) {
        const query = { search: '', date_from: '', date_to: '' };
        const context = {
            show: { loading: false, listLoading: false },
            searchTimeout: null,
            transactionRequestVersion: 0,
            selectedFilter: 'pending_payment',
            highlightedInvoiceId: 'invoice-1',
            page: 1,
            transactions: [{ id: 'invoice-1' }],
            counts: pendingCounts,
            countsQueryKey: buildCountsQueryKey(query),
            pagination: { last_page: 1 },
            buildTransactionQuery: () => query,
            buildCountsQueryKey,
            resolvePendingPaymentChange,
            resolvePollFallbackPage: BuyerTransactionView.methods.resolvePollFallbackPage,
            setTransactionResponse: BuyerTransactionView.methods.setTransactionResponse,
            announcePendingPaymentChange: vi.fn(),
            $store: { dispatch: vi.fn(async () => paidResponse) },
            ...overrides,
        };

        context.pollTransactions = BuyerTransactionView.methods.pollTransactions.bind(context);

        return context;
    }

    it('mengumumkan tagihan yang dibayar dan mempertahankan highlight', async () => {
        const context = createBuyerContext();

        await context.pollTransactions();

        expect(context.counts).toBe(paidCounts);
        expect(context.highlightedInvoiceId).toBe('invoice-1');
        expect(context.announcePendingPaymentChange).toHaveBeenCalledWith({
            isPaid: true,
            isExpired: false,
            nextFilter: 'paid',
        });
    });

    it('tidak membandingkan counts dari pencarian atau tanggal yang berbeda', async () => {
        const context = createBuyerContext({ countsQueryKey: '["kopi","",""]' });

        await context.pollTransactions();

        expect(context.counts).toBe(paidCounts);
        expect(context.announcePendingPaymentChange).toHaveBeenCalledWith(null);
    });

    it('tidak mengumumkan perubahan saat buyer berada di tab lain', async () => {
        const context = createBuyerContext({ selectedFilter: 'paid' });

        await context.pollTransactions();

        expect(context.announcePendingPaymentChange).toHaveBeenCalledWith(null);
    });

    const initialLoading = { show: { loading: true, listLoading: false } };
    const filterLoading = { show: { loading: false, listLoading: true } };

    it.each([
        { name: 'daftar awal dimuat', overrides: initialLoading },
        { name: 'filter sedang dimuat', overrides: filterLoading },
        { name: 'pencarian menunggu debounce', overrides: { searchTimeout: 1 } },
    ])('melewati putaran saat $name', async ({ overrides }) => {
        const context = createBuyerContext(overrides);

        await context.pollTransactions();

        expect(context.$store.dispatch).not.toHaveBeenCalled();
        expect(context.announcePendingPaymentChange).not.toHaveBeenCalled();
    });
});

describe('Toast dan pindah tab setelah tagihan berubah', () => {
    const { announcePendingPaymentChange } = BuyerTransactionView.methods;

    it('menampilkan kedua toast lalu pindah ke tab tujuan', () => {
        const context = { changeFilter: vi.fn() };

        announcePendingPaymentChange.call(context, {
            isPaid: true,
            isExpired: true,
            nextFilter: 'paid',
        });

        const titles = ElNotification.mock.calls.map(([options]) => options.title);

        expect(titles).toEqual(['Pembayaran Diterima', 'Tagihan Kedaluwarsa']);
        expect(context.changeFilter).toHaveBeenCalledWith('paid');
    });

    it('tetap di tab Belum Dibayar saat masih ada tagihan lain', () => {
        const context = { changeFilter: vi.fn() };

        announcePendingPaymentChange.call(context, {
            isPaid: true,
            isExpired: false,
            nextFilter: null,
        });

        expect(ElNotification).toHaveBeenCalledTimes(1);
        expect(context.changeFilter).not.toHaveBeenCalled();
    });

    it('tidak melakukan apa pun tanpa perubahan', () => {
        const context = { changeFilter: vi.fn() };

        announcePendingPaymentChange.call(context, null);

        expect(ElNotification).not.toHaveBeenCalled();
        expect(context.changeFilter).not.toHaveBeenCalled();
    });
});
