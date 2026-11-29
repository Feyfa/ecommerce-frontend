import { describe, expect, it } from 'vitest';
import TransactionCard from '@/components/transaction/TransactionCard.vue';
import TransactionDetailModal from '@/components/transaction/TransactionDetailModal.vue';
import BuyerTransactionView from '@/views/auth/buyer/TransactionView.vue';
import SellerTransactionView from '@/views/auth/seller/TransactionView.vue';
import SellerDashboardView from '@/views/auth/seller/DashboardView.vue';

const EXPIRED_COUNT = 3;
const VIRTUAL_ACCOUNT = '381659999000001';

// Invoice kedaluwarsa tetap membawa transaction_status approved_seller dari checkout.
const expiredItem = {
    invoice_status: 'expired',
    transaction_status: 'approved_seller',
    payment_account: VIRTUAL_ACCOUNT,
};

const statusComponents = [
    { name: 'kartu transaksi', component: TransactionCard },
    { name: 'modal detail transaksi', component: TransactionDetailModal },
];

/**
 * Membaca label status sebuah komponen transaksi untuk item dan role tertentu.
 *
 * @param {object} component Komponen Options API yang punya computed statusKey dan status.
 * @param {object} item Baris transaksi dari API.
 * @param {string} role Perspektif buyer atau seller.
 *
 * @returns {object} Label, class, dan icon status.
 */
function readStatus(component, item, role) {
    const statusKey = component.computed.statusKey.call({ item, role });

    return component.computed.status.call({ item, role, statusKey });
}

describe('Status transaksi kedaluwarsa', () => {
    const labelTitle = '$name menampilkan Kedaluwarsa untuk buyer dan seller';
    const pendingTitle = '$name tetap menampilkan pending sebagai Selesaikan Pembayaran';

    it.each(statusComponents)(labelTitle, ({ component }) => {
        for (const role of ['buyer', 'seller']) {
            expect(readStatus(component, expiredItem, role).label).toBe('Kedaluwarsa');
        }
    });

    it.each(statusComponents)('$name tidak menampilkan tombol Copy VA', ({ component }) => {
        const showPaymentButton = component.computed.showPaymentButton.call({
            item: expiredItem,
            role: 'buyer',
        });

        expect(showPaymentButton).toBeFalsy();
    });

    it.each(statusComponents)(pendingTitle, ({ component }) => {
        const pendingItem = { ...expiredItem, invoice_status: 'pending' };

        expect(readStatus(component, pendingItem, 'buyer').label).toBe('Selesaikan Pembayaran');
    });

    it('modal detail tidak menampilkan tombol setujui untuk invoice kedaluwarsa', () => {
        const showApproveButton = TransactionDetailModal.computed.showApproveButton.call({
            item: expiredItem,
            role: 'seller',
        });

        expect(showApproveButton).toBe(false);
    });
});

describe('Tab Kedaluwarsa', () => {
    const transactionViews = [
        { name: 'buyer', view: BuyerTransactionView },
        { name: 'seller', view: SellerTransactionView },
    ];

    it.each(transactionViews)('halaman transaksi $name punya tab Kedaluwarsa', ({ view }) => {
        const counts = { expired: EXPIRED_COUNT };
        const filters = view.computed.transactionFilters.call({ counts });

        expect(filters).toContainEqual({
            value: 'expired',
            label: 'Kedaluwarsa',
            count: EXPIRED_COUNT,
        });
    });

    it('query route status=expired membuka tab Kedaluwarsa buyer', () => {
        const state = BuyerTransactionView.data.call({ $route: { query: { status: 'expired' } } });

        expect(state.selectedFilter).toBe('expired');
    });
});

describe('Dashboard seller', () => {
    it('invoice kedaluwarsa tidak tampil sebagai Perlu Diproses', () => {
        const transaction = { invoice_status: 'expired', status: 'approved_seller' };
        const { statusLabel, statusClass } = SellerDashboardView.methods;

        expect(statusLabel(transaction)).toBe('Kedaluwarsa');
        expect(statusClass(transaction)).toBe('bg-neutral-100 text-neutral-700');
    });
});
