<template>
    <!-- transaction view -->
    <div v-show="!show.loading" class="w-full">
        <div class="px-4 pt-4 lg:px-6">
            <h1 class="text-3xl font-medium">Transaksi</h1>

            <div
                class="mt-5 grid grid-cols-1 gap-2 md:grid-cols-12 xl:grid-cols-[minmax(320px,27rem)_1fr_192px_270px_112px]"
            >
                <div class="md:col-span-8 xl:col-span-1">
                    <input
                        v-model="searchKeyword"
                        type="text"
                        class="h-10 w-full rounded-md border border-neutral-200 px-3 text-sm outline-none transition focus:border-violet-400"
                        placeholder="Cari penjual / produk / invoice"
                        @input="searchTransactions"
                    />
                </div>

                <div class="hidden xl:block"></div>

                <div class="md:col-span-4 xl:col-span-1">
                    <el-select
                        v-model="selectedFilter"
                        class="transaction-status-filter !w-full"
                        popper-class="transaction-status-popper"
                        @change="changeFilter"
                    >
                        <template #label="{ label }">
                            <span class="inline-flex items-center gap-2">
                                <span>{{ label }}</span>
                                <span class="transaction-status-count">
                                    {{ selectedFilterCount }}
                                </span>
                            </span>
                        </template>
                        <el-option
                            v-for="filter in transactionFilters"
                            :key="filter.value"
                            :label="filter.label"
                            :value="filter.value"
                        >
                            <div class="flex w-full items-center justify-between gap-4">
                                <span>{{ filter.label }}</span>
                                <span class="text-xs font-semibold text-neutral-400">{{ filter.count }}</span>
                            </div>
                        </el-option>
                    </el-select>
                </div>

                <div class="md:col-span-9 xl:col-span-1">
                    <el-date-picker
                        v-model="dateRange"
                        class="transaction-date-filter !w-full"
                        type="daterange"
                        range-separator="-"
                        start-placeholder="Tanggal Mulai"
                        end-placeholder="Tanggal Selesai"
                        value-format="YYYY-MM-DD"
                        format="DD MMM YYYY"
                        @change="changeDateRange"
                    />
                </div>

                <div class="md:col-span-3 xl:col-span-1">
                    <el-select
                        v-model="sortOrder"
                        class="transaction-sort-filter !w-full"
                        popper-class="transaction-sort-popper"
                        @change="changeSort"
                    >
                        <el-option label="Terbaru" value="newest" />
                        <el-option label="Terlama" value="oldest" />
                    </el-select>
                </div>
            </div>
        </div>

        <!-- list -->
        <div class="flex w-full flex-col items-center p-4 lg:px-6">
            <Transition name="transaction-notice">
                <button
                    v-if="showPendingPaymentNotice"
                    class="mb-4 flex w-full items-center justify-between rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-left transition hover:border-amber-300 hover:bg-amber-100 disabled:cursor-wait disabled:opacity-70"
                    :disabled="show.listLoading"
                    @click="changeFilter('pending_payment')"
                >
                    <div class="flex min-w-0 items-center gap-3">
                        <span
                            class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white text-amber-700"
                        >
                            <i class="fa-solid fa-clock"></i>
                        </span>
                        <div class="min-w-0">
                            <p class="font-semibold text-neutral-900">Menunggu Pembayaran</p>
                            <p class="text-sm text-neutral-600">
                                {{ counts.pending_payment }} transaksi belum dibayar. Selesaikan pembayaran supaya
                                transaksi tidak kedaluwarsa.
                            </p>
                        </div>
                    </div>
                    <div class="flex shrink-0 items-center gap-3 text-amber-700">
                        <span
                            class="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-rose-500 px-2 text-xs font-semibold text-white"
                            >{{ counts.pending_payment }}</span
                        >
                        <i class="fa-solid fa-chevron-right"></i>
                    </div>
                </button>
            </Transition>

            <div class="w-full">
                <Transition name="transaction-list" mode="out-in" @after-enter="scrollToHighlightedTransaction">
                    <div
                        v-if="show.listLoading"
                        key="loading"
                        class="w-full rounded-lg border border-neutral-200 bg-white p-4 shadow-sm"
                    >
                        <div class="flex items-center gap-3">
                            <span
                                class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-violet-50 text-violet-600"
                            >
                                <i class="fa-solid fa-spinner fa-spin-pulse"></i>
                            </span>
                            <div>
                                <p class="text-sm font-semibold text-neutral-900">Memuat transaksi</p>
                                <p class="text-xs text-neutral-500">Daftar transaksi sedang diperbarui.</p>
                            </div>
                        </div>

                        <div class="mt-4 space-y-3">
                            <div class="h-4 w-1/3 rounded bg-neutral-100"></div>
                            <div class="grid gap-3 lg:grid-cols-[1fr_1fr_1fr_180px]">
                                <div class="h-12 rounded bg-neutral-100"></div>
                                <div class="h-12 rounded bg-neutral-100"></div>
                                <div class="h-12 rounded bg-amber-50"></div>
                                <div class="h-12 rounded bg-neutral-100"></div>
                            </div>
                        </div>
                    </div>

                    <div
                        v-else-if="counts.all == 0 && selectedFilter == 'paid' && !searchKeyword.trim()"
                        key="empty-all"
                        class="w-full rounded-lg border border-dashed border-neutral-300 bg-white p-8 text-center"
                    >
                        <h3 class="text-lg font-semibold text-neutral-900">Daftar Transaksi Kamu Masih Kosong Nih</h3>
                        <p class="mt-1 text-sm text-neutral-500">
                            Transaksi yang sudah dibuat akan tampil di halaman ini.
                        </p>
                    </div>

                    <div
                        v-else-if="transactions.length == 0"
                        key="empty-filter"
                        class="w-full rounded-lg border border-dashed border-neutral-300 bg-white p-8 text-center"
                    >
                        <h3 class="text-lg font-semibold text-neutral-900">Transaksi Tidak Ditemukan</h3>
                        <p class="mt-1 text-sm text-neutral-500">Belum ada transaksi pada filter ini.</p>
                    </div>

                    <div v-else key="transactions" class="flex w-full flex-col gap-4">
                        <TransactionCard
                            v-for="item in transactions"
                            :key="item.id"
                            ref="transactionCards"
                            role="buyer"
                            :item="item"
                            :backend-base-url="APP_BACKEND_BASE_URL"
                            :symlink-folder="SYMLINK_FOLDER"
                            :highlighted="isHighlightedTransaction(item)"
                            @view-detail="openDetail"
                            @copy-payment="copyText($event, 'Nomor Virtual Account Berhasil Disalin')"
                        />

                        <PaginationView v-if="showPagination" :pagination="pagination" @change-page="changePage" />
                    </div>
                </Transition>
            </div>
        </div>
        <!-- list -->

        <TransactionDetailModal
            v-if="selectedTransaction"
            role="buyer"
            :item="selectedTransaction"
            :backend-base-url="APP_BACKEND_BASE_URL"
            :symlink-folder="SYMLINK_FOLDER"
            @close="selectedTransaction = null"
            @copy-payment="copyText($event, 'Nomor Virtual Account Berhasil Disalin')"
            @copy-invoice="copyText($event, 'Invoice ID Berhasil Disalin')"
        />
    </div>
    <!-- transaction view -->

    <!-- loading view -->
    <div v-show="show.loading" class="w-full text-xl h-full flex justify-center items-center">
        <i class="fas fa-spinner fa-pulse text-4xl"></i>
    </div>
    <!-- loading view -->
</template>

<script>
import { ElNotification } from 'element-plus';
import PaginationView from '@/components/PaginationView.vue';
import TransactionCard from '@/components/transaction/TransactionCard.vue';
import TransactionDetailModal from '@/components/transaction/TransactionDetailModal.vue';
import { createVisibilityPoller } from '@/utils/visibilityPolling';

// Batas `per_page` backend. Tab Belum Dibayar tidak memakai pagination karena backend mengirim
// semua invoice pending sekaligus, jadi nilai ini hanya memakai batas terbesar yang diterima.
const PENDING_PAYMENT_PER_PAGE = 20;

// Toast saat tagihan di tab Belum Dibayar berubah status karena webhook atau cron Xendit.
const PENDING_PAYMENT_NOTIFICATIONS = {
    paid: {
        type: 'success',
        title: 'Pembayaran Diterima',
        message: 'Transaksi yang sudah dibayar sekarang ada di tab Semua.',
    },
    expired: {
        type: 'warning',
        title: 'Tagihan Kedaluwarsa',
        message: 'Tagihan yang melewati batas bayar sekarang ada di tab Kedaluwarsa.',
    },
};

export default {
    components: {
        PaginationView,
        TransactionCard,
        TransactionDetailModal,
    },

    /**
     * Membuat state reaktif yang digunakan komponen untuk halaman transaksi.
     *
     * Filter status dan invoice yang disorot dapat berasal dari query route, misalnya setelah checkout
     * berhasil. Nilai status dibatasi pada daftar filter yang dikenal supaya query sembarang tidak
     * membentuk request status di luar kontrak backend. Satu checkout dapat menghasilkan beberapa
     * transaksi seller pada invoice yang sama, sehingga sorotan disimpan sebagai id invoice, bukan
     * id transaksi.
     *
     * @returns {Object} State reaktif yang diinisialisasi untuk komponen.
     */
    data() {
        const queryStatus = this.$route.query.status ?? '';
        const knownStatuses = ['paid', 'pending_payment', 'waiting_seller', 'done', 'expired'];
        const isKnownStatus = knownStatuses.includes(queryStatus);

        return {
            APP_BACKEND_BASE_URL: import.meta.env.VITE_APP_BACKEND_BASE_URL,
            SYMLINK_FOLDER: import.meta.env.VITE_SYMLINK_FOLDER,

            show: {
                loading: false,
                listLoading: false,
            },

            highlightedInvoiceId: this.$route.query.invoice ?? '',
            pendingHighlightScroll: false,
            selectedFilter: isKnownStatus ? queryStatus : 'paid',
            searchKeyword: '',
            sortOrder: 'newest',
            dateRange: [],
            searchTimeout: null,
            transactionRequestVersion: 0,
            transactionPoller: null,

            // `counts` backend ikut terfilter pencarian dan tanggal, jadi selisih antar respons
            // hanya berarti perubahan status kalau kunci keduanya sama.
            countsQueryKey: '',

            page: 1,
            perPage: 5,
            counts: {
                all: 0,
                paid: 0,
                pending_payment: 0,
                waiting_seller: 0,
                done: 0,
                expired: 0,
            },
            pagination: {
                current_page: 1,
                last_page: 1,
                per_page: 5,
                total: 0,
                from: 0,
                to: 0,
            },
            selectedTransaction: null,
            transactions: [],
        };
    },

    computed: {
        /**
         * Memproses filter transaksi untuk halaman transaksi.
         *
         * @returns {Array<*>} Kumpulan filter transaksi yang telah disiapkan.
         */
        transactionFilters() {
            return [
                { value: 'paid', label: 'Semua', count: this.counts.paid },
                { value: 'pending_payment', label: 'Belum Dibayar', count: this.counts.pending_payment },
                { value: 'waiting_seller', label: 'Menunggu Penjual', count: this.counts.waiting_seller },
                { value: 'done', label: 'Selesai', count: this.counts.done },
                // `Semua` buyer hanya berisi transaksi dibayar, jadi checkout yang tidak dibayar
                // hanya bisa ditemukan lagi lewat tab ini.
                { value: 'expired', label: 'Kedaluwarsa', count: this.counts.expired },
            ];
        },

        /**
         * Mengembalikan jumlah filter terpilih yang dihitung dari state reaktif saat ini untuk halaman transaksi.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi jumlah filter terpilih.
         */
        selectedFilterCount() {
            return this.transactionFilters.find((filter) => filter.value == this.selectedFilter)?.count ?? 0;
        },

        /**
         * Mengembalikan show pending payment notice yang dihitung dari state reaktif saat ini untuk halaman transaksi.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi show pending payment notice.
         */
        showPendingPaymentNotice() {
            return this.counts.pending_payment > 0 && this.selectedFilter != 'pending_payment';
        },

        /**
         * Mengembalikan show pagination yang dihitung dari state reaktif saat ini untuk halaman transaksi.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi show pagination.
         */
        showPagination() {
            return this.selectedFilter != 'pending_payment';
        },
    },

    /**
     * Memuat daftar transaksi awal, lalu memulai polling yang memperbaruinya selama tab terlihat.
     *
     * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
     */
    mounted() {
        // --- step 1 - muat daftar transaksi awal - start ---
        this.show.loading = true;
        this.getTransactions(true);
        // --- step 1 - muat daftar transaksi awal - end ---

        // --- step 2 - mulai polling transaksi - start ---
        // Pembayaran VA dikonfirmasi asinkron lewat webhook atau cron Xendit (TOK-90), jadi
        // status, angka filter, dan banner diperbarui tanpa menunggu buyer me-refresh.
        this.transactionPoller = createVisibilityPoller({ onTick: () => this.pollTransactions() });
        this.transactionPoller.start();
        // --- step 2 - mulai polling transaksi - end ---
    },

    /**
     * Menghentikan polling transaksi saat buyer meninggalkan halaman.
     *
     * @returns {void} Function menerapkan efeknya melalui state komponen.
     */
    beforeUnmount() {
        this.transactionPoller?.stop();
    },

    methods: {
        /**
         * Mengambil daftar transaksi buyer lewat Vuex store untuk filter yang sedang aktif.
         *
         * Hanya respons dari request terakhir yang diterapkan, sehingga respons filter atau polling
         * lama yang datang terlambat tidak menimpa daftar yang sedang dipilih buyer.
         *
         * @param {boolean} [isInitialLoad] True saat halaman pertama kali dibuka, agar spinner
         *     halaman penuh dipakai dan query highlight dari checkout diproses.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        getTransactions(isInitialLoad = false) {
            const requestVersion = ++this.transactionRequestVersion;
            const query = this.buildTransactionQuery();

            if (isInitialLoad) {
                this.show.loading = true;
            } else {
                this.show.listLoading = true;
            }

            this.$store
                .dispatch('getTransactions', query)
                .then((response) => {
                    if (requestVersion !== this.transactionRequestVersion) {
                        return;
                    }

                    this.setTransactionResponse(response, this.buildCountsQueryKey(query));
                    this.show.loading = false;
                    this.show.listLoading = false;

                    if (isInitialLoad) {
                        this.consumeCheckoutQuery();
                    }
                })
                .catch((error) => {
                    if (requestVersion !== this.transactionRequestVersion) {
                        return;
                    }

                    console.error(error);
                    this.show.loading = false;
                    this.show.listLoading = false;
                });
        },

        /**
         * Menyusun parameter `GET /transaction` dari filter, halaman, pencarian, dan tanggal aktif.
         *
         * @returns {object} Parameter yang dikirim lewat action Vuex `getTransactions`.
         */
        buildTransactionQuery() {
            // Satu sumber parameter agar polling mengulang request yang sama dengan tampilan.
            const isPendingTab = this.selectedFilter == 'pending_payment';

            return {
                user_type: 'buyer',
                status_filter: this.selectedFilter,
                search: this.searchKeyword,
                sort: this.sortOrder,
                page: this.page,
                per_page: isPendingTab ? PENDING_PAYMENT_PER_PAGE : this.perPage,
                date_from: this.dateRange?.[0] ?? '',
                date_to: this.dateRange?.[1] ?? '',
            };
        },

        /**
         * Menyusun kunci filter yang memengaruhi `counts`, yaitu pencarian dan rentang tanggal.
         *
         * @param {{search: string, date_from: string, date_to: string}} query Parameter request.
         *
         * @returns {string} Kunci pembanding antar respons.
         */
        buildCountsQueryKey(query) {
            // Status, halaman, dan urutan tidak memengaruhi `counts` backend.
            return JSON.stringify([query.search, query.date_from, query.date_to]);
        },

        /**
         * Memperbarui response transaksi untuk halaman transaksi.
         *
         * @param {*} response Response `GET /transaction` berisi transactions, counts, dan pagination.
         * @param {string} countsQueryKey Kunci pencarian dan tanggal dari request respons ini.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        setTransactionResponse(response, countsQueryKey) {
            this.transactions = response.transactions ?? [];
            this.counts = response.counts ?? this.counts;
            this.countsQueryKey = countsQueryKey;
            this.pagination = response.pagination ?? this.pagination;
        },

        /**
         * Membuka detail untuk halaman transaksi.
         *
         * @param {*} transaction Transaksi yang diproses oleh function.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        openDetail(transaction) {
            this.selectedTransaction = transaction;
        },

        /**
         * Menentukan apakah sebuah transaksi termasuk hasil checkout yang sedang disorot.
         *
         * @param {*} transaction Transaksi yang diproses oleh function.
         *
         * @returns {boolean} Bernilai true ketika transaksi berasal dari invoice yang sedang disorot.
         */
        isHighlightedTransaction(transaction) {
            if (!this.highlightedInvoiceId) return false;

            return transaction.invoice_id == this.highlightedInvoiceId;
        },

        /**
         * Menyorot transaksi hasil checkout yang ditunjuk query invoice setelah daftar awal dimuat.
         *
         * Pencocokan hanya dilakukan terhadap transaksi yang sudah dimuat, dan daftar tersebut telah
         * dibatasi backend pada buyer yang sedang login, sehingga invoice milik user lain tidak pernah
         * ditemukan. Checkout dari beberapa toko menghasilkan beberapa transaksi pada invoice yang sama,
         * dan seluruhnya ikut disorot supaya perilakunya sama untuk satu maupun banyak toko.
         *
         * @returns {void} Membersihkan query route lalu menjadwalkan geser layar ke transaksi tersorot.
         */
        consumeCheckoutQuery() {
            if (!this.highlightedInvoiceId) return;

            // --- step 1 - batalkan sorotan bila invoice tidak ada pada daftar yang dimuat - start ---
            if (!this.transactions.some((item) => this.isHighlightedTransaction(item))) {
                this.highlightedInvoiceId = '';
                return;
            }
            // --- step 1 - batalkan sorotan bila invoice tidak ada pada daftar yang dimuat - end ---

            // --- step 2 - bersihkan query supaya refresh dan tombol back tidak menyorot ulang - start ---
            this.$router.replace({ name: 'buyer_transaction' });
            // --- step 2 - bersihkan query supaya refresh dan tombol back tidak menyorot ulang - end ---

            // --- step 3 - jadwalkan geser layar setelah daftar kartu benar benar terpasang - start ---
            this.pendingHighlightScroll = true;
            // --- step 3 - jadwalkan geser layar setelah daftar kartu benar benar terpasang - end ---
        },

        /**
         * Menggeser kartu tersorot pertama ke layar setelah daftar transaksi selesai dianimasikan.
         *
         * Daftar kartu berada di dalam Transition bermode out-in, sehingga konten baru baru dipasang
         * setelah konten lama selesai keluar. Pemanggilan pada nextTick karena itu masih menemukan ref
         * kosong, dan geser layar dijalankan dari hook after-enter Transition supaya kartu dijamin
         * sudah ada di DOM.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        scrollToHighlightedTransaction() {
            if (!this.pendingHighlightScroll) return;

            this.pendingHighlightScroll = false;

            // Ref di dalam v-for tidak dijamin berurutan seperti data, sehingga kartu dicari lewat
            // prop item-nya, bukan lewat index daftar transaksi.
            const highlightedCard = (this.$refs.transactionCards ?? []).find((card) =>
                this.isHighlightedTransaction(card.item),
            );

            highlightedCard?.$el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        },

        /**
         * Menerapkan filter terpilih perubahan untuk halaman transaksi.
         *
         * @param {*} filter Filter yang diproses oleh function.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        changeFilter(filter) {
            this.highlightedInvoiceId = '';
            this.selectedFilter = filter;
            this.page = 1;
            this.getTransactions();
        },

        /**
         * Menerapkan pengurutan terpilih perubahan untuk halaman transaksi.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        changeSort() {
            this.highlightedInvoiceId = '';
            this.page = 1;
            this.getTransactions();
        },

        /**
         * Menerapkan rentang tanggal terpilih perubahan untuk halaman transaksi.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        changeDateRange() {
            if (!this.dateRange) this.dateRange = [];

            this.highlightedInvoiceId = '';
            this.page = 1;
            this.getTransactions();
        },

        /**
         * Menerapkan halaman terpilih perubahan untuk halaman transaksi.
         *
         * @param {*} page Halaman pagination yang diminta.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        changePage(page) {
            if (page < 1 || page > this.pagination.last_page) return;

            this.highlightedInvoiceId = '';
            this.page = page;
            this.getTransactions();
        },

        /**
         * Menjalankan proses pencarian transaksi dan menyinkronkan state hasilnya untuk halaman transaksi.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        searchTransactions() {
            clearTimeout(this.searchTimeout);
            this.searchTimeout = setTimeout(() => {
                // Timer dikosongkan agar polling tahu tidak ada pencarian yang masih menunggu.
                this.searchTimeout = null;
                this.highlightedInvoiceId = '';
                this.page = 1;
                this.getTransactions();
            }, 400);
        },

        /**
         * Menjalankan proses penyalinan teks dan menyinkronkan state hasilnya untuk halaman transaksi.
         *
         * @param {*} text Teks yang diproses oleh function.
         * @param {*} message Pesan yang ditampilkan atau disimpan oleh alur saat ini.
         *
         * @returns {Promise<*>} Promise diselesaikan setelah alur asynchronous selesai.
         */
        async copyText(text, message) {
            const value = String(text ?? '');
            if (!value) return ElNotification({ type: 'error', title: 'Error', message: 'Data Gagal Disalin' });

            try {
                if (this.copyTextFallback(value)) {
                    ElNotification({ type: 'success', title: 'Success', message: message });
                    return;
                }

                if (navigator.clipboard) await navigator.clipboard.writeText(value);
                else throw new Error('Copy failed');

                ElNotification({ type: 'success', title: 'Success', message: message });
            } catch {
                ElNotification({ type: 'error', title: 'Error', message: 'Data Gagal Disalin' });
            }
        },

        /**
         * Menjalankan proses fallback penyalinan teks dan menyinkronkan state hasilnya untuk halaman transaksi.
         *
         * @param {*} text Teks yang diproses oleh function.
         *
         * @returns {*} Nilai yang dihasilkan oleh operasi fallback penyalinan teks.
         */
        copyTextFallback(text) {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.setAttribute('readonly', '');
            textarea.style.position = 'fixed';
            textarea.style.left = '-9999px';
            document.body.appendChild(textarea);
            textarea.focus();
            textarea.select();
            textarea.setSelectionRange(0, textarea.value.length);
            const copied = document.execCommand('copy');
            document.body.removeChild(textarea);
            return copied;
        },

        /* ========== AUTO-REFRESH START ========== */

        /**
         * Memuat ulang daftar transaksi aktif secara diam-diam pada setiap putaran polling.
         *
         * Putaran dilewati saat daftar sedang dimuat atau pencarian masih menunggu debounce.
         * Highlight invoice dan modal detail tidak disentuh. Di tab Belum Dibayar, selisih `counts`
         * dipakai untuk memberi tahu buyer bahwa tagihannya dibayar atau kedaluwarsa.
         *
         * @param {boolean} [allowPageFallback] False pada request ulang setelah mundur halaman,
         *     agar fallback hanya terjadi sekali per putaran.
         *
         * @returns {Promise<void>} Selesai setelah daftar diperbarui atau putaran dilewati.
         *
         * @throws {Error} Ketika request gagal; poller mengabaikannya dan mencoba lagi nanti.
         */
        async pollTransactions(allowPageFallback = true) {
            // --- step 1 - lewati putaran saat buyer sedang beraksi - start ---
            const isSearchPending = this.searchTimeout !== null;
            const isBusy = this.show.loading || this.show.listLoading;

            if (isBusy || isSearchPending) {
                return;
            }
            // --- step 1 - lewati putaran saat buyer sedang beraksi - end ---

            // --- step 2 - ambil ulang daftar aktif - start ---
            // Request user yang dikirim selama polling berjalan menaikkan versi dan menang.
            const requestVersion = ++this.transactionRequestVersion;
            const query = this.buildTransactionQuery();
            const response = await this.$store.dispatch('getTransactions', query);

            if (requestVersion !== this.transactionRequestVersion) {
                return;
            }
            // --- step 2 - ambil ulang daftar aktif - end ---

            // --- step 3 - mundur ke halaman terakhir yang berisi - start ---
            // Halaman aktif bisa kosong karena transaksinya pindah status sejak putaran sebelumnya.
            const fallbackPage = this.resolvePollFallbackPage(response);

            if (allowPageFallback && fallbackPage !== null) {
                this.page = fallbackPage;
                await this.pollTransactions(false);
                return;
            }
            // --- step 3 - mundur ke halaman terakhir yang berisi - end ---

            // --- step 4 - hitung perubahan tagihan Belum Dibayar - start ---
            // Selisih dihitung sebelum `counts` lama ditimpa respons baru.
            const countsQueryKey = this.buildCountsQueryKey(query);
            const isSameCountsScope = countsQueryKey === this.countsQueryKey;
            const isPendingTab = this.selectedFilter === 'pending_payment';
            const pendingChange =
                isPendingTab && isSameCountsScope
                    ? this.resolvePendingPaymentChange(this.counts, response.counts)
                    : null;
            // --- step 4 - hitung perubahan tagihan Belum Dibayar - end ---

            // --- step 5 - terapkan respons polling - start ---
            // Toast dan pindah tab dijalankan setelah daftar baru tampil agar keduanya konsisten.
            this.setTransactionResponse(response, countsQueryKey);
            this.announcePendingPaymentChange(pendingChange);
            // --- step 5 - terapkan respons polling - end ---
        },

        /**
         * Menentukan halaman tujuan saat respons polling kosong karena halaman aktif sudah habis.
         *
         * @param {{transactions?: Array<object>, pagination?: {last_page?: number}}} response
         *     Response `GET /transaction` hasil polling.
         *
         * @returns {number|null} Halaman terakhir yang berisi, atau null bila tidak perlu mundur.
         */
        resolvePollFallbackPage(response) {
            // Laravel tetap menghitung `last_page` walaupun halaman yang diminta melewatinya.
            const lastPage = response?.pagination?.last_page ?? 1;
            const isEmptyPage = (response?.transactions ?? []).length === 0;

            if (!isEmptyPage || this.page <= lastPage) {
                return null;
            }

            return lastPage;
        },

        /**
         * Membaca penyebab berkurangnya tagihan Belum Dibayar dari selisih `counts` dua respons.
         *
         * `paid` mencakup Menunggu Penjual dan Selesai, sehingga pembayaran tetap terdeteksi
         * walaupun seller langsung menyetujui sebelum putaran berikutnya. Tab tujuan hanya diisi
         * saat tagihan habis; pembayaran diprioritaskan karena tab Semua memuat hasilnya.
         *
         * @param {{pending_payment?: number, paid?: number, expired?: number}} previousCounts
         *     `counts` yang sedang tampil sebelum respons polling.
         * @param {{pending_payment?: number, paid?: number, expired?: number}} [nextCounts]
         *     `counts` dari respons polling.
         *
         * @returns {{isPaid: boolean, isExpired: boolean, nextFilter: string|null}|null}
         *     Perubahan yang perlu diumumkan, atau null bila tidak ada tagihan yang selesai.
         */
        resolvePendingPaymentChange(previousCounts, nextCounts) {
            // --- step 1 - pastikan tagihan berkurang - start ---
            const previousPending = previousCounts?.pending_payment ?? 0;
            const nextPending = nextCounts?.pending_payment ?? 0;

            if (nextPending >= previousPending) {
                return null;
            }
            // --- step 1 - pastikan tagihan berkurang - end ---

            // --- step 2 - kenali penyebabnya - start ---
            // Tagihan yang hilang tanpa kenaikan dibayar atau kedaluwarsa tidak bisa dijelaskan.
            const isPaid = (nextCounts?.paid ?? 0) > (previousCounts?.paid ?? 0);
            const isExpired = (nextCounts?.expired ?? 0) > (previousCounts?.expired ?? 0);

            if (!isPaid && !isExpired) {
                return null;
            }
            // --- step 2 - kenali penyebabnya - end ---

            // --- step 3 - pilih tab tujuan saat tagihan habis - start ---
            let nextFilter = null;

            if (nextPending === 0) {
                nextFilter = isPaid ? 'paid' : 'expired';
            }
            // --- step 3 - pilih tab tujuan saat tagihan habis - end ---

            return { isPaid, isExpired, nextFilter };
        },

        /**
         * Menampilkan toast perubahan tagihan lalu pindah tab bila Belum Dibayar sudah kosong.
         *
         * @param {{isPaid: boolean, isExpired: boolean, nextFilter: string|null}|null} change
         *     Hasil `resolvePendingPaymentChange`.
         *
         * @returns {void} Function menerapkan efeknya melalui notifikasi dan state filter.
         */
        announcePendingPaymentChange(change) {
            if (!change) {
                return;
            }

            // --- step 1 - tampilkan toast per penyebab - start ---
            if (change.isPaid) {
                ElNotification(PENDING_PAYMENT_NOTIFICATIONS.paid);
            }

            if (change.isExpired) {
                ElNotification(PENDING_PAYMENT_NOTIFICATIONS.expired);
            }
            // --- step 1 - tampilkan toast per penyebab - end ---

            // --- step 2 - pindah dari tab yang sudah kosong - start ---
            // Pindah tab memakai alur filter biasa, sehingga highlight invoice ikut dihapus.
            if (change.nextFilter) {
                this.changeFilter(change.nextFilter);
            }
            // --- step 2 - pindah dari tab yang sudah kosong - end ---
        },

        /* ========== AUTO-REFRESH END ========== */
    },
};
</script>

<style scoped>
.transaction-notice-enter-active,
.transaction-notice-leave-active,
.transaction-list-enter-active,
.transaction-list-leave-active {
    transition:
        opacity 180ms ease,
        transform 180ms ease;
}

.transaction-notice-enter-from,
.transaction-notice-leave-to {
    opacity: 0;
    transform: translateY(-6px);
}

.transaction-list-enter-from,
.transaction-list-leave-to {
    opacity: 0;
    transform: translateY(4px);
}
</style>
