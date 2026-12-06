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
                        placeholder="Cari pembeli / produk / invoice"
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
                        start-placeholder="Start Date"
                        end-placeholder="End Date"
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
            <div
                v-if="counts.all == 0 && selectedFilter == 'all' && !searchKeyword.trim()"
                class="w-full rounded-lg border border-dashed border-neutral-300 bg-white p-8 text-center"
            >
                <h3 class="text-lg font-semibold text-neutral-900">Daftar Transaksi Kamu Masih Kosong Nih</h3>
                <p class="mt-1 text-sm text-neutral-500">Transaksi dari pembeli akan tampil di halaman ini.</p>
            </div>

            <div
                v-else-if="transactions.length == 0"
                class="w-full rounded-lg border border-dashed border-neutral-300 bg-white p-8 text-center"
            >
                <h3 class="text-lg font-semibold text-neutral-900">Transaksi Tidak Ditemukan</h3>
                <p class="mt-1 text-sm text-neutral-500">Belum ada transaksi pada filter ini.</p>
            </div>

            <div v-else class="flex w-full flex-col gap-4">
                <TransactionCard
                    v-for="item in transactions"
                    :key="item.id"
                    role="seller"
                    :item="item"
                    :backend-base-url="APP_BACKEND_BASE_URL"
                    :symlink-folder="SYMLINK_FOLDER"
                    @view-detail="openDetail"
                />

                <PaginationView :pagination="pagination" @change-page="changePage" />
            </div>
        </div>
        <!-- list -->

        <TransactionDetailModal
            v-if="selectedTransaction"
            role="seller"
            :item="selectedTransaction"
            :approving="!!isSellerApprovedTransaction[selectedTransaction.id]"
            :backend-base-url="APP_BACKEND_BASE_URL"
            :symlink-folder="SYMLINK_FOLDER"
            @close="selectedTransaction = null"
            @copy-invoice="copyText($event, 'Invoice ID Berhasil Disalin')"
            @approve="approvedTransaction"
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
import { ElMessageBox, ElNotification } from 'element-plus';
import PaginationView from '@/components/PaginationView.vue';
import TransactionCard from '@/components/transaction/TransactionCard.vue';
import TransactionDetailModal from '@/components/transaction/TransactionDetailModal.vue';
import { createVisibilityPoller } from '@/utils/visibilityPolling';

export default {
    components: {
        PaginationView,
        TransactionCard,
        TransactionDetailModal,
    },

    /**
     * Membuat state reaktif yang digunakan komponen untuk halaman transaksi.
     *
     * @returns {Object} State reaktif yang diinisialisasi untuk komponen.
     */
    data() {
        return {
            APP_BACKEND_BASE_URL: import.meta.env.VITE_APP_BACKEND_BASE_URL,
            SYMLINK_FOLDER: import.meta.env.VITE_SYMLINK_FOLDER,

            show: {
                loading: false,
            },

            selectedFilter: 'all',
            searchKeyword: '',
            sortOrder: 'newest',
            dateRange: [],
            searchTimeout: null,

            // Polling memakai versi request yang sama dengan aksi user agar respons lama dibuang.
            transactionRequestVersion: 0,
            isFetchingTransactions: false,
            transactionPoller: null,

            page: 1,
            perPage: 5,
            counts: {
                all: 0,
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
            isSellerApprovedTransaction: {},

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
                { value: 'all', label: 'Semua', count: this.counts.all },
                { value: 'pending_payment', label: 'Belum Dibayar', count: this.counts.pending_payment },
                { value: 'waiting_seller', label: 'Perlu Persetujuan', count: this.counts.waiting_seller },
                { value: 'done', label: 'Selesai', count: this.counts.done },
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
    },

    /**
     * Memuat daftar transaksi awal, lalu memulai polling yang memperbaruinya selama tab terlihat.
     *
     * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
     */
    mounted() {
        // --- step 1 - muat daftar transaksi awal - start ---
        this.show.loading = true;
        this.getTransactions();
        // --- step 1 - muat daftar transaksi awal - end ---

        // --- step 2 - mulai polling transaksi - start ---
        // Pembayaran buyer dikonfirmasi asinkron lewat webhook atau cron Xendit (TOK-90), jadi
        // status, angka filter, dan daftar diperbarui tanpa menunggu seller me-refresh.
        this.transactionPoller = createVisibilityPoller({ onTick: () => this.pollTransactions() });
        this.transactionPoller.start();
        // --- step 2 - mulai polling transaksi - end ---
    },

    /**
     * Menghentikan polling transaksi saat seller meninggalkan halaman.
     *
     * @returns {void} Function menerapkan efeknya melalui state komponen.
     */
    beforeUnmount() {
        this.transactionPoller?.stop();
    },

    methods: {
        /**
         * Mengambil daftar transaksi seller lewat Vuex store untuk filter yang sedang aktif.
         *
         * Hanya respons dari request terakhir yang diterapkan, sehingga respons polling atau filter
         * lama yang datang terlambat tidak menimpa daftar yang sedang dipilih seller.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        getTransactions() {
            const requestVersion = ++this.transactionRequestVersion;

            this.isFetchingTransactions = true;
            this.$store
                .dispatch('getTransactions', this.buildTransactionQuery())
                .then((response) => {
                    if (requestVersion !== this.transactionRequestVersion) {
                        return;
                    }

                    this.setTransactionResponse(response);
                    this.isSellerApprovedTransaction = {};
                    this.isFetchingTransactions = false;
                    this.show.loading = false;
                })
                .catch((error) => {
                    if (requestVersion !== this.transactionRequestVersion) {
                        return;
                    }

                    console.error(error);
                    this.isFetchingTransactions = false;
                    this.show.loading = false;
                });
        },

        /**
         * Menyusun parameter `GET /transaction` dari filter, halaman, pencarian, dan tanggal aktif.
         *
         * @returns {object} Parameter yang dikirim lewat action Vuex `getTransactions`.
         */
        buildTransactionQuery() {
            // Satu sumber parameter agar polling mengulang request yang sama dengan tampilan.
            return {
                user_type: 'seller',
                status_filter: this.selectedFilter,
                search: this.searchKeyword,
                sort: this.sortOrder,
                page: this.page,
                per_page: this.perPage,
                date_from: this.dateRange?.[0] ?? '',
                date_to: this.dateRange?.[1] ?? '',
            };
        },

        /**
         * Memperbarui response transaksi untuk halaman transaksi.
         *
         * @param {*} response Response yang dikembalikan backend atau provider.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        setTransactionResponse(response) {
            this.transactions = response.transactions ?? [];
            this.counts = response.counts ?? this.counts;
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
         * Menerapkan filter terpilih perubahan untuk halaman transaksi.
         *
         * @param {*} filter Filter yang diproses oleh function.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        changeFilter(filter) {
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

        /**
         * Menjalankan proses approved transaksi dan menyinkronkan state hasilnya untuk halaman transaksi, dengan mendelegasikan pekerjaan backend atau shared state melalui Vuex store.
         *
         * @param {*} transaction_user_id Nilai transaksi user id yang diproses oleh function.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        approvedTransaction(transaction_user_id) {
            ElMessageBox.confirm('Yakin Ingin Menyetujui Transaksi Ini ?', 'Persetujuan', {
                confirmButtonText: 'Setuju',
                cancelButtonText: 'Cancel',
                /**
                 * Menjalankan proses callback dan menyinkronkan state hasilnya untuk halaman transaksi, dengan mendelegasikan pekerjaan backend atau shared state melalui Vuex store.
                 *
                 * @param {*} action Nilai action yang diproses oleh function.
                 *
                 * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
                 */
                callback: (action) => {
                    if (action == 'confirm') {
                        this.isSellerApprovedTransaction[transaction_user_id] = true;
                        this.$store
                            .dispatch('approvedTransaction', {
                                transaction_user_id: transaction_user_id,
                                user_type: 'seller',
                            })
                            .then(() => {
                                this.isSellerApprovedTransaction[transaction_user_id] = false;
                                this.selectedTransaction = null;
                                this.getTransactions();
                                ElNotification({
                                    type: 'success',
                                    title: 'Success',
                                    message: 'Persetujuan Transaksi Berhasil, Uang Sudah Masuk Ke Saldo Anda',
                                });
                            })
                            .catch((error) => {
                                console.error(error);
                                this.isSellerApprovedTransaction[transaction_user_id] = false;
                                const message =
                                    typeof error.response?.data?.message === 'string'
                                        ? error.response.data.message
                                        : 'Ups Sepertinya Ada Yang Salah';
                                ElNotification({ type: 'error', title: 'Error', message: message });
                            });
                    }
                },
            });
        },

        /* ========== AUTO-REFRESH START ========== */

        /**
         * Memuat ulang daftar transaksi aktif secara diam-diam pada setiap putaran polling.
         *
         * Putaran dilewati saat daftar sedang dimuat, pencarian masih menunggu debounce, atau
         * persetujuan sedang dikirim. Polling tidak me-reset state persetujuan dan tidak menyentuh
         * modal detail, sehingga modal yang terbuka tetap terbuka.
         *
         * @param {boolean} [allowPageFallback] False pada request ulang setelah mundur halaman,
         *     agar fallback hanya terjadi sekali per putaran.
         *
         * @returns {Promise<void>} Selesai setelah daftar diperbarui atau putaran dilewati.
         *
         * @throws {Error} Ketika request gagal; poller mengabaikannya dan mencoba lagi nanti.
         */
        async pollTransactions(allowPageFallback = true) {
            // --- step 1 - lewati putaran saat seller sedang beraksi - start ---
            const isApproving = Object.values(this.isSellerApprovedTransaction).some(Boolean);
            const isSearchPending = this.searchTimeout !== null;
            const isBusy = this.show.loading || this.isFetchingTransactions;

            if (isBusy || isSearchPending || isApproving) {
                return;
            }
            // --- step 1 - lewati putaran saat seller sedang beraksi - end ---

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

            this.setTransactionResponse(response);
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

        /* ========== AUTO-REFRESH END ========== */
    },
};
</script>
