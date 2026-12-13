import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ElNotification } from 'element-plus';
import CheckoutView from '@/views/auth/buyer/CheckoutView.vue';

// Toast diganti mock agar test bisa membaca judul dan pesan tanpa merender DOM.
vi.mock('element-plus', () => ({
    ElMessageBox: { alert: vi.fn() },
    ElNotification: vi.fn(),
}));

// Jeda sebelum CheckoutView pindah ke halaman transaksi setelah checkout sukses.
const REDIRECT_DELAY_MS = 500;
const TRANSACTION_INVOICE_ID = 'invoice-tok-92';

// Backend masih mengirim pesan ini saat checkout sukses, padahal VA baru dibuat dan belum dibayar.
const BACKEND_SUCCESS_MESSAGE = 'Pembayaran Berhasil';

const backendSuccessResponse = {
    status: 'success',
    message: BACKEND_SUCCESS_MESSAGE,
    transaction_invoice_id: TRANSACTION_INVOICE_ID,
};

/**
 * Membuat state CheckoutView minimal untuk memanggil `processCheckout` tanpa mount.
 *
 * @param {object} response Response sukses yang dikembalikan action `processCheckout` di store.
 *
 * @returns {object} Konteks `this` dengan store dan router tiruan.
 */
function createCheckoutContext(response) {
    return {
        paymentName: 'BCA Virtual Account',
        paymentSlug: 'bca',
        paymentMethod: 'va',
        noteds: [],
        isProcessCheckout: false,
        buildShippingOptions: () => [],
        buildClientSnapshot: () => ({}),
        $store: { dispatch: vi.fn(async () => response) },
        $router: { push: vi.fn() },
    };
}

describe('Notifikasi checkout sukses', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        ElNotification.mockClear();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('menyatakan pesanan dibuat dan menunggu pembayaran VA', async () => {
        const context = createCheckoutContext(backendSuccessResponse);

        CheckoutView.methods.processCheckout.call(context);
        await vi.advanceTimersByTimeAsync(0);

        expect(ElNotification).toHaveBeenCalledTimes(1);
        expect(ElNotification).toHaveBeenCalledWith({
            type: 'success',
            title: 'Pesanan Dibuat',
            message: 'Silakan bayar lewat Virtual Account sebelum batas waktu.',
        });
    });

    it('tidak meneruskan pesan Pembayaran Berhasil dari backend', async () => {
        const context = createCheckoutContext(backendSuccessResponse);

        CheckoutView.methods.processCheckout.call(context);
        await vi.advanceTimersByTimeAsync(0);

        const notification = ElNotification.mock.calls[0][0];

        expect(notification.title).not.toBe('Success');
        expect(notification.message).not.toContain(BACKEND_SUCCESS_MESSAGE);
    });

    it('tetap membuka tab Belum Dibayar dengan highlight invoice', async () => {
        const context = createCheckoutContext(backendSuccessResponse);

        CheckoutView.methods.processCheckout.call(context);
        await vi.advanceTimersByTimeAsync(REDIRECT_DELAY_MS);

        expect(context.$router.push).toHaveBeenCalledWith({
            name: 'buyer_transaction',
            query: { status: 'pending_payment', invoice: TRANSACTION_INVOICE_ID },
        });
    });

    it('response tanpa id invoice membuka halaman transaksi tanpa query', async () => {
        const legacyResponse = { status: 'success', message: BACKEND_SUCCESS_MESSAGE };
        const context = createCheckoutContext(legacyResponse);

        CheckoutView.methods.processCheckout.call(context);
        await vi.advanceTimersByTimeAsync(REDIRECT_DELAY_MS);

        expect(context.$router.push).toHaveBeenCalledWith({ name: 'buyer_transaction' });
    });
});
