<template>
    <article
        class="w-full rounded-lg border bg-white shadow-sm transition"
        :class="highlighted ? 'transaction-card-highlighted border-violet-400' : 'border-neutral-200'"
    >
        <div class="flex flex-col gap-3 border-b border-neutral-100 p-4 lg:flex-row lg:items-start lg:justify-between">
            <div class="flex min-w-0 flex-col gap-2">
                <div class="flex flex-wrap items-center gap-2">
                    <span
                        class="inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-semibold"
                        :class="status.class"
                    >
                        <i :class="status.icon"></i>
                        {{ status.label }}
                    </span>
                    <span
                        v-if="highlighted"
                        class="inline-flex items-center gap-2 rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-700"
                    >
                        <i class="fa-solid fa-star"></i>
                        Baru Saja Dibuat
                    </span>
                    <span class="text-sm font-semibold text-neutral-900">{{ displayName }}</span>
                </div>
            </div>

            <div class="text-sm font-medium text-neutral-600">{{ item.transaction_date }}</div>
        </div>

        <div class="grid gap-4 p-4 lg:grid-cols-[minmax(0,1fr)_300px] lg:items-center">
            <div v-if="showPaymentCard" class="grid min-w-0 gap-3 sm:grid-cols-3">
                <div class="flex min-w-0 items-center gap-3 rounded-md bg-neutral-50 p-3">
                    <img
                        v-if="paymentLogo"
                        :src="paymentLogo"
                        class="h-10 w-10 shrink-0 rounded-sm object-cover object-center"
                        alt="Payment logo"
                    />
                    <span
                        v-else
                        class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-white text-violet-700"
                    >
                        <i class="fa-regular fa-credit-card"></i>
                    </span>
                    <div class="min-w-0">
                        <p class="text-xs text-neutral-500">Metode Pembayaran</p>
                        <p class="mt-1 truncate text-sm font-semibold text-neutral-900">{{ item.payment_name }}</p>
                    </div>
                </div>
                <div class="min-w-0 rounded-md bg-neutral-50 p-3">
                    <p class="text-xs text-neutral-500">Virtual Account</p>
                    <p class="mt-1 truncate text-sm font-semibold text-neutral-900">{{ item.payment_account }}</p>
                </div>
                <div class="min-w-0 rounded-md bg-amber-50 p-3">
                    <p class="text-xs text-amber-700">Bayar sebelum</p>
                    <p class="mt-1 truncate text-sm font-semibold text-amber-800">{{ item.expired_at }}</p>
                </div>
            </div>

            <div v-else class="flex min-w-0 gap-3">
                <div
                    class="h-16 w-16 shrink-0 rounded-md bg-neutral-100 bg-cover bg-center bg-no-repeat"
                    :style="productImageStyle"
                ></div>
                <div class="min-w-0">
                    <h3 class="truncate text-sm font-semibold text-neutral-900 sm:text-base">
                        {{ primaryProduct?.name ?? '-' }}
                    </h3>
                    <p class="mt-1 text-sm text-neutral-600">
                        {{ primaryProduct?.total ?? 0 }} x {{ formatCurrency(primaryProduct?.price) }}
                    </p>
                    <p v-if="hiddenProductsCount > 0" class="mt-2 text-xs font-semibold text-violet-700">
                        +{{ hiddenProductsCount }} produk lainnya
                    </p>
                    <p v-else class="mt-2 text-xs font-semibold text-neutral-500">Produk ({{ productCount }})</p>
                </div>
            </div>

            <div class="flex flex-col gap-3 lg:items-end">
                <div class="flex w-full flex-col gap-3 sm:max-w-[300px]">
                    <div class="flex items-start justify-between gap-3">
                        <span class="min-w-0 text-sm text-neutral-500">{{ totalLabel }}</span>
                        <span class="shrink-0 whitespace-nowrap text-base font-bold text-neutral-950">{{
                            formatCurrency(role == 'seller' ? item.product_price : item.total_price)
                        }}</span>
                    </div>

                    <div class="grid gap-2" :class="showPaymentButton ? 'grid-cols-2' : 'grid-cols-1'">
                        <button
                            class="inline-flex min-w-0 items-center justify-center rounded-md border border-violet-600 px-3 py-2 text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
                            @click="$emit('view-detail', item)"
                        >
                            Lihat Detail
                        </button>
                        <button
                            v-if="showPaymentButton"
                            class="inline-flex min-w-0 items-center justify-center gap-2 rounded-md bg-violet-600 px-3 py-2 text-sm font-semibold text-white transition hover:bg-violet-700"
                            @click="$emit('copy-payment', item.payment_account)"
                        >
                            <i class="fa-regular fa-copy"></i>
                            Copy VA
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </article>
</template>

<script>
export default {
    props: {
        item: {
            type: Object,
            required: true,
        },
        role: {
            type: String,
            required: true,
        },
        backendBaseUrl: {
            type: String,
            required: true,
        },
        symlinkFolder: {
            type: String,
            required: true,
        },
        highlighted: {
            type: Boolean,
            default: false,
        },
    },

    emits: ['view-detail', 'copy-payment'],

    computed: {
        /**
         * Mengembalikan nama tampilan yang dihitung dari state reaktif saat ini untuk transaksi card.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi nama tampilan.
         */
        displayName() {
            if (this.showPendingInvoice) return `Pesanan dari ${this.packageCount} toko`;

            return this.role == 'buyer' ? this.item.seller_name : this.item.buyer_name;
        },

        /**
         * Mengembalikan jumlah paket toko pada invoice pending buyer.
         *
         * Response pending buyer dikelompokkan per invoice, sedangkan status lain tetap membawa satu
         * transaksi seller. Fallback satu paket menjaga card lama tetap aman ketika membaca response
         * transaksi yang bukan invoice gabungan.
         *
         * @returns {number} Jumlah toko atau paket yang tercakup oleh item transaksi.
         */
        packageCount() {
            return this.item.packages?.length ?? 1;
        },

        /**
         * Mengembalikan produk jumlah yang dihitung dari state reaktif saat ini untuk transaksi card.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi produk jumlah.
         */
        productCount() {
            return this.item.products?.length ?? 0;
        },

        /**
         * Mengembalikan primary produk yang dihitung dari state reaktif saat ini untuk transaksi card.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi primary produk.
         */
        primaryProduct() {
            return this.item.products?.[0] ?? null;
        },

        /**
         * Memproses produk gambar style untuk transaksi card.
         *
         * @returns {Object} Object produk gambar style yang telah disiapkan.
         */
        productImageStyle() {
            if (!this.primaryProduct?.img) return {};

            return {
                backgroundImage: `url(${this.backendBaseUrl}/${this.symlinkFolder}/${this.primaryProduct.img})`,
            };
        },

        /**
         * Mengembalikan hidden produk jumlah yang dihitung dari state reaktif saat ini untuk transaksi card.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi hidden produk jumlah.
         */
        hiddenProductsCount() {
            return Math.max(this.productCount - 1, 0);
        },

        /**
         * Memproses key status untuk transaksi card.
         *
         * @returns {string} Teks key status yang telah diformat atau ditentukan.
         */
        statusKey() {
            // Invoice kedaluwarsa tetap membawa transaction_status approved_seller dari checkout,
            // jadi harus dikenali dari status invoice sebelum aturan lain.
            if (this.item.invoice_status == 'expired') {
                return 'expired';
            }

            if (this.item.invoice_status == 'pending') return 'pending_payment';
            if (this.item.invoice_status == 'done' && this.item.transaction_status == 'approved_seller')
                return 'waiting_seller';
            if (this.item.invoice_status == 'done' && this.item.transaction_status == 'done') return 'done';

            return 'unknown';
        },

        /**
         * Mengembalikan status yang dihitung dari state reaktif saat ini untuk transaksi card.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi status.
         */
        status() {
            const statusMap = {
                pending_payment: {
                    label: this.role == 'seller' ? 'Menunggu Pembayaran Pembeli' : 'Selesaikan Pembayaran',
                    class: 'border-amber-200 bg-amber-50 text-amber-700',
                    icon: 'fa-solid fa-clock',
                },
                waiting_seller: {
                    label: this.role == 'seller' ? 'Perlu Persetujuan' : 'Menunggu Persetujuan Penjual',
                    class: 'border-blue-200 bg-blue-50 text-blue-700',
                    icon: 'fa-solid fa-hourglass-half',
                },
                done: {
                    label: 'Selesai',
                    class: 'border-emerald-200 bg-emerald-50 text-emerald-700',
                    icon: 'fa-solid fa-circle-check',
                },
                expired: {
                    label: 'Kedaluwarsa',
                    class: 'border-neutral-300 bg-neutral-100 text-neutral-700',
                    icon: 'fa-solid fa-calendar-xmark',
                },
                unknown: {
                    label: 'Status Tidak Dikenal',
                    class: 'border-neutral-200 bg-neutral-50 text-neutral-600',
                    icon: 'fa-solid fa-circle-info',
                },
            };

            return statusMap[this.statusKey];
        },

        /**
         * Mengembalikan show tombol pembayaran yang dihitung dari state reaktif saat ini untuk transaksi card.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi show tombol pembayaran.
         */
        showPaymentButton() {
            return this.role == 'buyer' && this.item.invoice_status == 'pending' && this.item.payment_account;
        },

        /**
         * Mengembalikan show payment card yang dihitung dari state reaktif saat ini untuk transaksi card.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi show payment card.
         */
        showPaymentCard() {
            return this.role == 'buyer' && this.item.invoice_status == 'pending';
        },

        /**
         * Menentukan apakah card mewakili satu invoice pending dengan beberapa toko.
         *
         * @returns {boolean} True jika item memiliki paket transaksi per toko pada invoice pending buyer.
         */
        showPendingInvoice() {
            return this.showPaymentCard && Array.isArray(this.item.packages);
        },

        /**
         * Memproses logo pembayaran untuk transaksi card.
         *
         * @returns {string} Teks logo pembayaran yang telah diformat atau ditentukan.
         */
        paymentLogo() {
            if ((this.item.payment_name ?? '').toLowerCase().includes('bca')) return '/img/bca.png';

            return '';
        },

        /**
         * Memproses label total untuk transaksi card.
         *
         * @returns {string} Teks label total yang telah diformat atau ditentukan.
         */
        totalLabel() {
            if (this.role == 'seller') return 'Total Pendapatan';

            return this.item.invoice_status == 'pending' ? 'Total Pembayaran' : 'Total Harga';
        },
    },

    methods: {
        /**
         * Memformat mata uang untuk ditampilkan untuk transaksi card.
         *
         * @param {*} value Nilai yang diproses oleh function.
         *
         * @returns {string} Teks format mata uang yang telah diformat atau ditentukan.
         */
        formatCurrency(value) {
            return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
        },
    },
};
</script>

<style scoped>
/*
 * Ring sorotan ditulis sebagai box-shadow, bukan utility ring milik Tailwind, supaya denyut
 * pembuka dan ring diamnya berasal dari satu properti yang sama dan tidak saling menimpa.
 * Denyut sengaja dibatasi tiga kali lalu berhenti pada ring diam, karena sorotan bertahan
 * sampai buyer mengubah filter dan animasi tanpa henti akan mengganggu saat kartu dibaca.
 */
.transaction-card-highlighted {
    box-shadow: 0 0 0 4px rgb(221 214 254);
    animation: transaction-card-pulse 1500ms ease-out 3;
}

@keyframes transaction-card-pulse {
    from {
        box-shadow:
            0 0 0 4px rgb(221 214 254),
            0 0 0 4px rgb(139 92 246 / 0.5);
    }

    to {
        box-shadow:
            0 0 0 4px rgb(221 214 254),
            0 0 0 10px rgb(139 92 246 / 0);
    }
}

@media (prefers-reduced-motion: reduce) {
    .transaction-card-highlighted {
        animation: none;
    }
}
</style>
