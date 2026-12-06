<template>
    <!-- saldo view -->
    <div
        v-if="show.saldo_view"
        class="w-full flex flex-col justify-center mb-8"
        :class="embedded ? 'px-0' : 'px-4 xl:px-6'"
    >
        <!-- title -->
        <h1 v-if="!embedded" class="text-center text-3xl font-medium flex justify-center items-center">Detail Saldo</h1>
        <!-- title -->

        <!-- main -->
        <div class="flex flex-col md:flex-row gap-5" :class="embedded ? 'mt-0' : 'mt-5'">
            <div class="saldo-summary-card flex flex-col justify-center w-full md:w-[45%] xl:w-[40%] h-max">
                <!-- block saldo -->
                <div class="flex flex-col sm:flex-row justify-between w-full gap-3 p-3">
                    <div class="flex gap-3">
                        <div class="flex justify-center items-center">
                            <span>
                                <img src="/img/rupiah.png" class="w-10" />
                            </span>
                        </div>
                        <div>
                            <h3 class="text-[0.8rem]">Total Saldo Aktif</h3>

                            <h2 class="text-[1.1rem] font-semibold">
                                <i v-if="isFetchSaldo" class="ml-1 fas fa-spinner fa-pulse"></i>
                                <span v-else>Rp{{ saldoTotal.toLocaleString('id-ID') }}</span>
                            </h2>
                        </div>
                    </div>
                    <div class="flex justify-center items-center">
                        <button
                            class="saldo-primary-button w-full px-5 h-10"
                            :disabled="isProcessGetPayment || saldoTotal <= 0"
                            :class="{ 'opacity-50': isProcessGetPayment || saldoTotal <= 0 }"
                            @click="openModalRekening"
                        >
                            Tarik Saldo
                            <i v-if="isProcessGetPayment" class="ml-1 fas fa-spinner fa-pulse"></i>
                        </button>
                    </div>
                </div>
                <!-- block saldo -->

                <div class="border-t border-t-slate-200 mx-2"></div>

                <!-- block asal saldo -->
                <div class="flex flex-col w-full p-3 gap-1">
                    <div class="flex justify-between">
                        <span>Saldo Penghasilan</span>
                        <span>
                            <i v-if="isFetchSaldo" class="ml-1 fas fa-spinner fa-pulse"></i>
                            <span v-else>Rp{{ saldoIncome.toLocaleString('id-ID') }}</span>
                        </span>
                    </div>
                    <div class="flex justify-between">
                        <span>Saldo Refund</span>
                        <span>
                            <i v-if="isFetchSaldo" class="ml-1 fas fa-spinner fa-pulse"></i>
                            <span v-else>Rp{{ saldoRefund.toLocaleString('id-ID') }}</span>
                        </span>
                    </div>
                </div>
                <!-- block asal saldo -->

                <!-- list rekening -->
                <Modal v-model:show="modal.rekening">
                    <div class="withdraw-modal">
                        <h3 class="withdraw-modal-title">Tarik Saldo</h3>

                        <!-- input -->
                        <div class="input-container flex flex-col w-full mb-5">
                            <label for="paymentAccount">
                                Nominal
                                <small class="text-[0.7rem] text-neutral-400 ml-1"
                                    >*batas penarikan Rp1-{{ withdrawMaximum.toLocaleString('id-ID') }}</small
                                >
                            </label>
                            <el-input
                                v-model="wihtdrawPriceString"
                                class="custom-input-price withdraw-price-input tracking-widest"
                                placeholder="Nominal"
                                size="large"
                                :clearable="false"
                                @keydown="restrictInput($event, 'integer')"
                                @keyup="validationMaximumWithdraw"
                            >
                                <template #prepend>
                                    <div class="withdraw-currency-prefix">Rp</div>
                                </template>
                                <template #suffix>
                                    <div
                                        class="-tracking-wide font-semibold cursor-pointer text-violet-500"
                                        @click="allNominalWithdraw"
                                    >
                                        Tarik Semua
                                    </div>
                                </template>
                            </el-input>
                            <small
                                v-if="error.withdraw"
                                class="text-[0.7rem] -tracking-normal text-red-500 font-medium mt-0.5"
                            >
                                {{ error.withdraw }}
                            </small>
                        </div>
                        <!-- input -->

                        <!-- list rekening -->
                        <div class="max-h-[510px] sm:max-h-[612px] overflow-auto">
                            <div v-if="payments.length > 0" class="flex flex-col gap-5">
                                <!-- kontent -->
                                <div
                                    v-for="item in payments"
                                    :key="item.account"
                                    class="withdraw-payment-item cursor-pointer w-full rounded py-3 px-3 flex flex-row justify-between items-center text-[0.8rem]"
                                    :class="{
                                        'is-selected': item.account == paymentAccount,
                                        'hover:bg-slate-50': item.account != paymentAccount,
                                    }"
                                    @click="changePayment(item.account)"
                                >
                                    <div class="flex items-center gap-4 w-[80%] xl:w-[85%]">
                                        <img
                                            :src="getImagePayment(item.slug)"
                                            alt=""
                                            class="w-14 h-14 sm:w-20 sm:h-20 rounded-md cursor-default"
                                        />
                                        <div class="flex flex-col gap-1">
                                            <h3 class="text-neutral-500 font-normal -tracking-normal">
                                                {{ item.name }}
                                            </h3>
                                            <h3 class="font-semibold">{{ item.account }}</h3>
                                            <h3 class="uppercase">{{ item.username }}</h3>
                                        </div>
                                    </div>
                                    <div class="w-[20%] xl:w-[15%]">
                                        <div class="flex justify-end">
                                            <input
                                                :id="item.account"
                                                v-model="paymentAccount"
                                                class="accent-violet-500 scale-125 cursor-pointer mr-2"
                                                type="radio"
                                                name="paymentName"
                                                :value="item.account"
                                            />
                                        </div>
                                    </div>
                                </div>
                                <!-- kontent -->
                            </div>
                            <div v-else class="text-center my-5">
                                <h5 class="text-[.9rem]">Rekening Kosong</h5>
                            </div>
                        </div>
                        <!-- list rekening -->

                        <!-- button -->
                        <div class="withdraw-actions flex flex-col gap-2 mt-3 sms:mt-5 md:flex-row md:gap-4">
                            <button class="account-danger-button w-full py-2 px-8 mt-1.5" @click="closeModalRekening">
                                Cancel
                            </button>
                            <button
                                class="account-primary-button w-full py-2 px-8 mt-1.5"
                                :class="{
                                    'opacity-50':
                                        error.withdraw || wihtdrawPrice <= 0 || !paymentAccount || isProcessWithdraw,
                                }"
                                :disabled="error.withdraw || wihtdrawPrice <= 0 || !paymentAccount || isProcessWithdraw"
                                @click="withdrawSaldo"
                            >
                                Tarik Saldo
                                <i v-if="isProcessWithdraw" class="fa-solid fa-spinner fa-spin-pulse ml-1"></i>
                            </button>
                        </div>
                        <!-- button -->
                    </div>
                </Modal>
                <!-- list rekening -->
            </div>
            <div class="saldo-history-card w-full md:w-[55%] xl:w-[60%]">
                <!-- riwayat saldo -->
                <div class="saldo-history-header">
                    <h2 class="text-[1.1rem] font-semibold">History</h2>
                    <div class="date-range-control saldo-desktop-date-range">
                        <el-date-picker
                            v-model="dateRange"
                            class="transaction-date-filter saldo-date-range"
                            type="daterange"
                            placement="bottom-end"
                            :fallback-placements="['bottom-end']"
                            popper-class="saldo-date-range-popper"
                            range-separator="-"
                            start-placeholder="Mulai"
                            end-placeholder="Selesai"
                            value-format="YYYY-MM-DD"
                            :clearable="false"
                            format="DD MMM YYYY"
                            @change="changeDateRange"
                        />
                    </div>

                    <div class="saldo-mobile-date-fields">
                        <div class="saldo-mobile-date-field">
                            <label for="saldoStartDate">Tanggal mulai</label>
                            <el-date-picker
                                id="saldoStartDate"
                                v-model="mobileSaldoStartDate"
                                type="date"
                                placeholder="Pilih tanggal mulai"
                                value-format="YYYY-MM-DD"
                                format="DD MMM YYYY"
                                :clearable="false"
                                :disabled-date="disableMobileSaldoStartDate"
                            />
                        </div>

                        <div class="saldo-mobile-date-field">
                            <label for="saldoEndDate">Tanggal selesai</label>
                            <el-date-picker
                                id="saldoEndDate"
                                v-model="mobileSaldoEndDate"
                                type="date"
                                placeholder="Pilih tanggal selesai"
                                value-format="YYYY-MM-DD"
                                format="DD MMM YYYY"
                                :clearable="false"
                                :disabled-date="disableMobileSaldoEndDate"
                            />
                        </div>
                    </div>
                </div>
                <!-- riwayat saldo -->

                <div class="w-full border-t border-t-slate-200"></div>

                <!-- list riwayat saldo  -->
                <div
                    ref="saldoHistoryContainer"
                    class="w-full max-h-[705px] overflow-auto"
                    @scroll="saldoHistoryScroll"
                >
                    <div v-if="isFetchSaldoHistory" class="text-center py-10">
                        <i class="ml-1 fas fa-spinner fa-pulse"></i>
                    </div>
                    <div v-else>
                        <div v-if="saldoHistory.length == 0" class="py-10 text-center">
                            <p class="text-sm font-medium">History Anda Kosong</p>
                        </div>
                        <div
                            v-for="(item, index) in saldoHistory"
                            v-else
                            :key="item.id"
                            class="saldo-history-item py-3 px-4 text-[0.8rem] flex flex-col justify-center items-start gap-2"
                            :class="{ 'border-b border-b-slate-200': index != saldoHistory.length - 1 }"
                        >
                            <div class="flex flex-wrap items-center gap-2">
                                <h3 class="text-[0.9rem] font-semibold">
                                    {{ item.title }}
                                    <!-- {{ item.id }} -->
                                </h3>
                                <span
                                    v-if="getWithdrawalStatusView(item)"
                                    class="rounded-full px-2 py-0.5 text-[0.65rem] font-semibold"
                                    :class="getWithdrawalStatusView(item).badgeClass"
                                >
                                    {{ getWithdrawalStatusView(item).label }}
                                </span>
                            </div>
                            <p class="text-neutral-700 text-[0.7rem] tracking-wide">{{ item.date }}</p>
                            <p class="font-semibold" :class="getColorMoney(item.type)">
                                {{ formatSaldoHistoryPrice(item) }}
                            </p>
                            <p class="text-neutral-500">{{ item.description }}</p>
                            <p
                                v-if="getWithdrawalStatusView(item)?.info"
                                class="text-[0.7rem]"
                                :class="getWithdrawalStatusView(item).infoClass"
                            >
                                {{ getWithdrawalStatusView(item).info }}
                            </p>
                        </div>
                        <div
                            v-show="saldoHistoryContainerLoading"
                            class="w-full h-[4rem] flex justify-center items-center"
                        >
                            <span>
                                <i class="fas fa-spinner fa-pulse text-xl"></i>
                            </span>
                        </div>
                    </div>
                </div>
                <!-- list riwayat saldo  -->
            </div>
        </div>
        <!-- main -->
    </div>
    <!-- saldo view -->

    <!-- loading view -->
    <div v-else class="w-full text-xl h-full flex justify-center items-center">
        <span>
            <i class="fas fa-spinner fa-pulse text-4xl"></i>
        </span>
    </div>
    <!-- loading view -->
</template>

<script>
import moment from 'moment';
import { ElNotification } from 'element-plus';
import Modal from '@/components/partials/ModalView.vue';
import { createVisibilityPoller } from '@/utils/visibilityPolling';

// Jenis riwayat yang menambah saldo: pemasukan penjualan, pengembalian penarikan gagal, dan
// pembayaran VA yang baru terkonfirmasi setelah invoice kedaluwarsa (TOK-90). Satu daftar dipakai
// untuk warna dan tanda agar keduanya tidak pernah berbeda.
const INCOMING_HISTORY_TYPES = ['incoming', 'withdrawal_refund', 'payment_refund'];

// Tampilan status penarikan dari field `withdrawal_status` backend (TOK-88). Penarikan lama dan
// baris selain penarikan bernilai null, jadi tidak diberi label karena statusnya tidak tercatat.
const WITHDRAWAL_STATUS_VIEWS = {
    processing: {
        label: 'Diproses',
        badgeClass: 'bg-amber-100 text-amber-800',
        info: 'Menunggu konfirmasi bank. Saldo ditahan, jangan ulangi penarikan.',
        infoClass: 'text-amber-700',
    },
    completed: {
        label: 'Berhasil',
        badgeClass: 'bg-green-100 text-green-800',
        info: '',
        infoClass: '',
    },
    failed: {
        label: 'Gagal',
        badgeClass: 'bg-red-100 text-red-800',
        info: 'Saldo sudah dikembalikan.',
        infoClass: 'text-red-700',
    },
};

export default {
    components: {
        Modal,
    },

    props: {
        embedded: {
            type: Boolean,
            default: false,
        },
    },

    /**
     * Membuat state reaktif yang digunakan komponen untuk halaman saldo.
     *
     * @returns {Object} State reaktif yang diinisialisasi untuk komponen.
     */
    data() {
        const today = moment();
        const start = today.clone().subtract(3, 'days');

        const startDate = start.format('YYYY-MM-DD');
        const endDate = today.format('YYYY-MM-DD');

        return {
            startDate,
            endDate,
            dateRange: [startDate, endDate],

            saldoHistoryContainerLoading: false,
            completeSaldoHistory: false,

            isFetchSaldo: false,
            isFetchSaldoHistory: false,
            isProcessGetPayment: false,
            isProcessWithdraw: false,

            modal: {
                rekening: false,
            },

            error: {
                withdraw: false,
            },

            saldoTotal: 0,
            saldoIncome: 0,
            saldoRefund: 0,
            saldoHistory: [],

            // Versi request menandai respons polling yang usang karena user memuat ulang data.
            saldoRequestVersion: 0,
            saldoHistoryRequestVersion: 0,
            saldoPoller: null,

            withdrawMaximum: 1000000,
            wihtdrawPrice: 1,
            wihtdrawPriceString: '1',
            paymentAccount: '',
            payments: [],

            show: {
                saldo_view: false,
            },
        };
    },

    computed: {
        mobileSaldoStartDate: {
            /**
             * Mengembalikan tanggal awal saldo versi mobile yang sedang dipilih pada halaman saldo.
             *
             * @returns {*} Nilai yang dihasilkan oleh operasi get.
             */
            get() {
                return this.dateRange?.[0] || '';
            },
            /**
             * Memperbarui the mobile saldo start date value untuk halaman saldo.
             *
             * @param {*} value Nilai yang diproses oleh function.
             *
             * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
             */
            set(value) {
                this.updateMobileSaldoDate(0, value);
            },
        },

        mobileSaldoEndDate: {
            /**
             * Mengembalikan tanggal akhir saldo versi mobile yang sedang dipilih pada halaman saldo.
             *
             * @returns {*} Nilai yang dihasilkan oleh operasi get.
             */
            get() {
                return this.dateRange?.[1] || '';
            },
            /**
             * Memperbarui the mobile saldo end date value untuk halaman saldo.
             *
             * @param {*} value Nilai yang diproses oleh function.
             *
             * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
             */
            set(value) {
                this.updateMobileSaldoDate(1, value);
            },
        },
    },

    watch: {
        /**
         * Menjalankan proses wihtdraw price string dan menyinkronkan state hasilnya untuk halaman saldo.
         *
         * @param {*} newValue Nilai terbaru yang diberikan oleh watcher reaktif.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        wihtdrawPriceString(newValue) {
            this.wihtdrawPrice = String(newValue).replace(/[.,]/g, '');
            this.wihtdrawPriceString = Number(this.wihtdrawPrice).toLocaleString('id-ID');
        },
        /**
         * Menjalankan proses modal.rekening dan menyinkronkan state hasilnya untuk halaman saldo.
         *
         * @param {*} newValue Nilai terbaru yang diberikan oleh watcher reaktif.
         * @param {*} oldValue Nilai sebelumnya yang diberikan oleh watcher reaktif.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        'modal.rekening': function (newValue, oldValue) {
            if (oldValue && !newValue) {
                this.closeModalRekening();
            }
        },
    },

    /**
     * Memuat saldo dan riwayat awal, lalu memulai polling yang memperbarui keduanya selama tab
     * terlihat.
     *
     * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
     */
    mounted() {
        // --- step 1 - muat saldo dan riwayat awal - start ---
        this.isFetchSaldoHistory = true;
        this.getSaldo();
        this.getSaldoHistory();
        // --- step 1 - muat saldo dan riwayat awal - end ---

        // --- step 2 - mulai polling saldo - start ---
        // Status penarikan berubah asinkron lewat webhook atau cron Xendit (TOK-90), jadi halaman
        // memuat ulang data sendiri tanpa menunggu user me-refresh.
        this.saldoPoller = createVisibilityPoller({ onTick: () => this.pollSaldo() });
        this.saldoPoller.start();
        // --- step 2 - mulai polling saldo - end ---
    },

    /**
     * Menghentikan polling saldo saat user meninggalkan halaman.
     *
     * @returns {void} Function menerapkan efeknya melalui state komponen.
     */
    beforeUnmount() {
        this.saldoPoller?.stop();
    },

    methods: {
        /**
         * Mengirim penarikan saldo lalu memperbarui saldo, riwayat, dan notifikasi sesuai hasilnya.
         *
         * Sejak TOK-88 backend menahan saldo sebelum Xendit menjawab. Penarikan yang diterima
         * biasanya masih berstatus Diproses, sehingga notifikasinya tidak menyebut berhasil.
         * Penolakan Xendit menambah baris Gagal dan Pengembalian Saldo di riwayat, jadi saldo dan
         * riwayat dimuat ulang setelah error.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        withdrawSaldo() {
            let isError = false;
            let message = '';
            if (this.wihtdrawPrice <= 0) {
                isError = true;
                message = `Nominal Uang Harus Di Atas Rp${this.wihtdrawPrice.toLocaleString('id-ID')}`;
            } else if (this.wihtdrawPrice > this.withdrawMaximum) {
                isError = true;
                message = `Nominal Uang Maximal ${this.withdrawMaximum.toLocaleString('id-ID')}`;
            } else if (!this.paymentAccount) {
                isError = true;
                message = 'Rekening Harus Dipilih';
            }
            if (isError) {
                ElNotification({ type: 'error', title: 'Error', message: message });
                return;
            }

            this.isProcessWithdraw = true;
            this.$store
                .dispatch('withdrawSaldo', {
                    paymentAccount: this.paymentAccount,
                    wihtdrawPrice: this.wihtdrawPrice,
                })
                .then((response) => {
                    // console.log(response);

                    this.isProcessWithdraw = false;
                    const withdrawPriceString = this.wihtdrawPriceString;
                    if (response.saldoHistory) {
                        this.saldoHistory = [response.saldoHistory, ...this.saldoHistory];
                    }

                    this.getSaldo();
                    this.closeModalRekening();

                    const status = response?.saldoHistory?.withdrawal_status;

                    ElNotification(this.buildWithdrawNotification(status, withdrawPriceString));
                })
                .catch((error) => {
                    this.isProcessWithdraw = false;
                    ElNotification({
                        type: 'error',
                        title: 'Error',
                        message: error?.response?.data?.message ?? 'Something Went Wrong',
                    });

                    // Penolakan Xendit sudah menulis baris Gagal dan Pengembalian Saldo di backend.
                    this.getSaldo();
                    this.reloadSaldoHistory();
                });
        },

        /**
         * Menyusun notifikasi penarikan yang diterima backend sesuai status penarikannya.
         *
         * @param {string|null|undefined} withdrawalStatus Status `withdrawal_status` dari backend.
         * @param {string} amountString Nominal yang sudah diformat, misalnya `100.000`.
         *
         * @returns {{type: string, title: string, message: string}} Opsi untuk ElNotification.
         */
        buildWithdrawNotification(withdrawalStatus, amountString) {
            // Diproses berarti dana belum pasti sampai, jadi jangan menyebutnya berhasil.
            if (withdrawalStatus === 'processing') {
                return {
                    type: 'info',
                    title: 'Diproses',
                    message: `Penarikan Sebesar Rp${amountString} Sedang Diproses`,
                };
            }

            return {
                type: 'success',
                title: 'Success',
                message: `Penarikan Sebesar Rp${amountString} Berhasil`,
            };
        },

        /**
         * Mengambil tampilan label dan teks info untuk status penarikan pada satu baris riwayat.
         *
         * @param {{withdrawal_status?: string|null}} [item] Baris riwayat dari API.
         *
         * @returns {{label: string, badgeClass: string, info: string, infoClass: string}|null}
         *     Tampilan status, atau null untuk baris tanpa status penarikan.
         */
        getWithdrawalStatusView(item = {}) {
            // Status yang tidak dikenal tidak ditebak agar label tidak menyesatkan user.
            return WITHDRAWAL_STATUS_VIEWS[item.withdrawal_status] ?? null;
        },

        /**
         * Mengosongkan lalu memuat ulang riwayat saldo untuk rentang tanggal yang aktif.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen.
         */
        reloadSaldoHistory() {
            // Daftar dikosongkan agar ID lama tidak mengecualikan baris yang berubah. Versi
            // dinaikkan agar respons polling rentang tanggal lama tidak digabung ke daftar baru.
            this.saldoHistoryRequestVersion++;
            this.isFetchSaldoHistory = true;
            this.saldoHistory = [];
            this.getSaldoHistory();
        },

        /**
         * Menjalankan proses validation maximum withdraw dan menyinkronkan state hasilnya untuk halaman saldo.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        validationMaximumWithdraw() {
            this.error.withdraw =
                this.wihtdrawPrice > this.withdrawMaximum
                    ? `Maximal Penarikan Rp${this.withdrawMaximum.toLocaleString('id-ID')}`
                    : '';
        },

        /**
         * Menjalankan proses all nominal withdraw dan menyinkronkan state hasilnya untuk halaman saldo.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        allNominalWithdraw() {
            if (this.saldoTotal > this.withdrawMaximum) {
                ElNotification({
                    type: 'error',
                    title: 'Error',
                    message: `Saldo Anda ${this.saldoTotal.toLocaleString('id-ID')} Maximal Penarikan Rp${this.withdrawMaximum.toLocaleString('id-ID')}`,
                });
                return;
            }
            this.wihtdrawPriceString = this.saldoTotal;
        },

        /**
         * Menerapkan terpilih payment perubahan untuk halaman saldo.
         *
         * @param {*} account Nilai akun yang diproses oleh function.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        changePayment(account) {
            this.paymentAccount = account;
        },

        /**
         * Menjalankan proses restrict input dan menyinkronkan state hasilnya untuk halaman saldo.
         *
         * @param {*} event Event browser atau komponen yang memicu handler.
         * @param {*} inputType Nilai input type yang diproses oleh function.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        restrictInput(event, inputType) {
            const input = event.target.value;
            // Allow backspace, arrow keys, and other non-character keys
            const char = event.key;
            if (['Backspace', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(char)) {
                return;
            }

            if (inputType == 'integer') {
                if (!/^\d$/.test(char)) {
                    event.preventDefault();
                }
            }

            // Abaikan karakter yang bukan angka.
            if (!char.match(/[0-9]/) && char !== '.') {
                event.preventDefault();
            }

            // Allow only one period
            if (char === '.' && input.includes('.')) {
                event.preventDefault();
            }
        },

        /**
         * Mengambil gambar payment untuk halaman saldo.
         *
         * @param {*} slug Slug yang diproses oleh function.
         *
         * @returns {string} Teks get gambar payment yang telah diformat atau ditentukan.
         */
        getImagePayment(slug) {
            return `/img/${slug}.png`;
        },

        /**
         * Menutup modal rekening untuk halaman saldo.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        closeModalRekening() {
            this.wihtdrawPrice = 1;
            (this.wihtdrawPriceString = '1'), (this.modal.rekening = false);
            this.paymentAccount = '';
            this.payments = [];
        },

        /**
         * Membuka modal rekening untuk halaman saldo, dengan mendelegasikan pekerjaan backend atau shared state melalui Vuex store.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        openModalRekening() {
            this.paymentAccount = '';
            this.isProcessGetPayment = true;
            this.$store
                .dispatch('getPayment', {
                    searchPayment: this.searchPayment,
                })
                .then((response) => {
                    // console.log(response);
                    this.isProcessGetPayment = false;

                    this.payments = response.payments;
                    if (this.payments.length == 0) {
                        this.modal.rekening = false;
                        ElNotification({
                            type: 'error',
                            title: 'error',
                            message:
                                'Anda belum menambahkan rekening. Tambahkan rekening terlebih dahulu sebelum melakukan tarik saldo.',
                        });
                        return;
                    }

                    this.modal.rekening = true;
                })
                .catch((error) => {
                    console.error(error);
                    this.isProcessGetPayment = false;
                    const message = error?.response?.data?.message ?? 'Something Went Wrong';
                    ElNotification({ type: 'error', title: 'Error', message: message });
                });
        },

        /**
         * Menjalankan proses saldo history scroll dan menyinkronkan state hasilnya untuk halaman saldo.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        saldoHistoryScroll() {
            const saldoHistoryContainer = this.$refs.saldoHistoryContainer;
            const tolerant = 2;

            // console.log({
            //   'scrollTop': saldoHistoryContainer.scrollTop,
            //   'clientHeight': saldoHistoryContainer.clientHeight,
            //   'scrollHeight': saldoHistoryContainer.scrollHeight,
            //   'total_ceil': Math.ceil(saldoHistoryContainer.scrollTop + saldoHistoryContainer.clientHeight),
            //   'tolerant': tolerant,
            //   'this.saldoHistoryContainerLoading': this.saldoHistoryContainerLoading,
            //   'this.completeSaldoHistory': this.completeSaldoHistory
            // });

            if (
                Math.ceil(saldoHistoryContainer.scrollTop + saldoHistoryContainer.clientHeight) >=
                    saldoHistoryContainer.scrollHeight - tolerant &&
                !this.saldoHistoryContainerLoading &&
                !this.completeSaldoHistory &&
                this.saldoHistory.length > 0
            ) {
                this.saldoHistoryContainerLoading = true;

                this.$nextTick(() => {
                    saldoHistoryContainer.scrollTop = saldoHistoryContainer.scrollHeight;

                    this.getSaldoHistory();
                });
            }
        },

        /**
         * Menerapkan rentang tanggal terpilih perubahan untuk halaman saldo.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        changeDateRange() {
            if (!this.dateRange || this.dateRange.length != 2) {
                this.dateRange = [this.startDate, this.endDate];
                return;
            }

            this.startDate = this.dateRange[0];
            this.endDate = this.dateRange[1];
            this.reloadSaldoHistory();
        },

        /**
         * Memperbarui mobile saldo date untuk halaman saldo.
         *
         * @param {*} index Posisi item target dengan indeks yang dimulai dari nol.
         * @param {*} value Nilai yang diproses oleh function.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        updateMobileSaldoDate(index, value) {
            // --- step 1 - salin rentang terpilih agar perubahan computed tetap reaktif - start ---
            const nextRange = Array.isArray(this.dateRange) ? [...this.dateRange] : [];
            nextRange[index] = value || '';
            this.dateRange = nextRange;
            // --- step 1 - salin rentang terpilih agar perubahan computed tetap reaktif - end ---

            // --- step 2 - muat riwayat saldo hanya setelah kedua batas tanggal tersedia - start ---
            if (nextRange[0] && nextRange[1]) this.changeDateRange();
            // --- step 2 - muat riwayat saldo hanya setelah kedua batas tanggal tersedia - end ---
        },

        /**
         * Mengembalikan disable mobile saldo start date yang ditentukan modul untuk halaman saldo.
         *
         * @param {*} date Tanggal yang diproses oleh function.
         *
         * @returns {boolean} Menunjukkan apakah kondisi disable mobile saldo start date terpenuhi.
         */
        disableMobileSaldoStartDate(date) {
            if (!this.mobileSaldoEndDate) return false;

            return moment(date).format('YYYY-MM-DD') > this.mobileSaldoEndDate;
        },

        /**
         * Mengembalikan disable mobile saldo end date yang ditentukan modul untuk halaman saldo.
         *
         * @param {*} date Tanggal yang diproses oleh function.
         *
         * @returns {boolean} Menunjukkan apakah kondisi disable mobile saldo end date terpenuhi.
         */
        disableMobileSaldoEndDate(date) {
            if (!this.mobileSaldoStartDate) return false;

            return moment(date).format('YYYY-MM-DD') < this.mobileSaldoStartDate;
        },

        /**
         * Memilih warna berdasarkan arah mutasi yang dikenali.
         *
         * @param {string|null} [type] Jenis mutasi dari API.
         *
         * @returns {string} Kelas warna nominal riwayat.
         */
        getColorMoney(type = '') {
            // Jenis yang belum dikenal tetap tampil tanpa isyarat arus masuk atau keluar.
            if (INCOMING_HISTORY_TYPES.includes(type)) {
                return 'text-green-700';
            }

            if (type === 'withdrawal') {
                return 'text-red-700';
            }

            return 'text-neutral-700';
        },

        /**
         * Menampilkan nominal riwayat dengan tanda arah untuk jenis yang dikenali.
         *
         * @param {{type?: string|null, price?: number|string|null}} [item] Baris dari API.
         *
         * @returns {string} Nominal rupiah atau penanda nominal yang tidak tersedia.
         */
        formatSaldoHistoryPrice(item = {}) {
            // Nominal yang tidak tercatat harus bisa dibedakan dari nilai nol yang valid.
            if (item.price === null || item.price === undefined) {
                return '—';
            }

            // --- step 1 - format nominal rupiah - start ---
            const price = Number(item.price);
            const amount = `Rp${price.toLocaleString('id-ID')}`;
            // --- step 1 - format nominal rupiah - end ---

            // --- step 2 - tentukan tanda mutasi - start ---
            // Pengembalian penarikan gagal dan pembayaran terlambat adalah dana masuk.
            let prefix = '';

            if (INCOMING_HISTORY_TYPES.includes(item.type)) {
                prefix = '+ ';
            } else if (item.type === 'withdrawal') {
                prefix = '- ';
            }
            // --- step 2 - tentukan tanda mutasi - end ---

            return `${prefix}${amount}`;
        },

        /**
         * Mengambil ringkasan saldo lewat Vuex store dengan spinner dan notifikasi error.
         *
         * Versi request dinaikkan agar respons polling yang dikirim sebelum request ini tidak
         * menimpa saldo terbaru, misalnya setelah tarik saldo.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        getSaldo() {
            this.saldoRequestVersion++;
            this.isFetchSaldo = true;
            this.$store
                .dispatch('getSaldo')
                .then((response) => {
                    this.isFetchSaldo = false;
                    this.applySaldoSummary(response);
                })
                .catch((error) => {
                    this.isFetchSaldo = false;
                    const message = error?.response?.data?.message ?? 'Something Wrong';
                    ElNotification({ type: 'error', title: 'Error', message: message });
                });
        },

        /**
         * Mengambil halaman riwayat saldo berikutnya lewat Vuex store lalu menambahkannya di bawah.
         *
         * ID yang sudah tampil dikirim agar backend melewatinya. Dipakai untuk muat awal, ganti
         * rentang tanggal, dan infinite scroll.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
         */
        getSaldoHistory() {
            /* GET ALL ID */
            let saldo_history_current_ids = this.saldoHistory.map((saldo) => saldo.id);
            saldo_history_current_ids = JSON.stringify(saldo_history_current_ids);
            /* GET ALL ID */

            this.$store
                .dispatch('getSaldoHistory', {
                    startDate: this.startDate,
                    endDate: this.endDate,
                    saldo_history_current_ids: saldo_history_current_ids,
                })
                .then((response) => {
                    this.show.saldo_view = true;
                    this.isFetchSaldoHistory = false;
                    this.saldoHistoryContainerLoading = false;

                    this.completeSaldoHistory = response.saldoHistory.length == 0;

                    // Polling bisa sudah menambahkan baris baru yang ikut terbawa di halaman ini,
                    // jadi baris yang sudah tampil dilewati agar tidak muncul dua kali.
                    const shownIds = new Set(this.saldoHistory.map((saldo) => saldo.id));
                    const nextRows = response.saldoHistory.filter((row) => !shownIds.has(row.id));

                    this.saldoHistory = [...this.saldoHistory, ...nextRows];

                    // this.saldoHistory = response.saldoHistory;
                })
                .catch((error) => {
                    this.show.saldo_view = true;
                    this.isFetchSaldoHistory = false;
                    this.saldoHistoryContainerLoading = false;
                    const message = error?.response?.data?.message ?? 'Something Wrong';
                    ElNotification({ type: 'error', title: 'Error', message: message });
                });
        },

        /**
         * Menyalin ringkasan saldo dari response API ke state halaman.
         *
         * @param {{saldoTotal?: number, saldoIncome?: number, saldoRefund?: number}} [response]
         *     Response `GET /saldo`.
         *
         * @returns {void} Function menerapkan efeknya melalui state komponen.
         */
        applySaldoSummary(response) {
            // Nilai yang tidak dikirim dianggap nol agar format rupiah tidak gagal.
            this.saldoTotal = response?.saldoTotal ?? 0;
            this.saldoIncome = response?.saldoIncome ?? 0;
            this.saldoRefund = response?.saldoRefund ?? 0;
        },

        /* ========== AUTO-REFRESH START ========== */

        /**
         * Memuat ulang ringkasan saldo dan riwayat terbaru secara diam-diam pada setiap putaran
         * polling (TOK-91).
         *
         * Putaran dilewati saat halaman sedang memuat data atau memproses tarik saldo, agar polling
         * tidak bertabrakan dengan aksi user. Polling tidak menampilkan spinner maupun notifikasi
         * error; kegagalan dicoba lagi pada putaran berikutnya.
         *
         * @returns {Promise<void>} Selesai setelah kedua request selesai atau putaran dilewati.
         */
        async pollSaldo() {
            const isBusy =
                this.isFetchSaldo ||
                this.isFetchSaldoHistory ||
                this.saldoHistoryContainerLoading ||
                this.isProcessWithdraw;

            if (isBusy) {
                return;
            }

            await Promise.all([this.pollSaldoSummary(), this.pollSaldoHistory()]);
        },

        /**
         * Mengambil ringkasan saldo untuk polling tanpa spinner dan tanpa notifikasi error.
         *
         * @returns {Promise<void>} Selesai setelah ringkasan diterapkan atau dibuang karena usang.
         *
         * @throws {Error} Ketika request gagal; poller mengabaikannya dan mencoba lagi nanti.
         */
        async pollSaldoSummary() {
            const requestVersion = this.saldoRequestVersion;
            const response = await this.$store.dispatch('getSaldo');

            // User sudah memuat saldo lagi selama request ini berjalan, jadi hasilnya lebih baru.
            if (requestVersion !== this.saldoRequestVersion) {
                return;
            }

            this.applySaldoSummary(response);
        },

        /**
         * Mengambil riwayat terbaru untuk polling lalu menggabungkannya ke daftar yang tampil.
         *
         * @returns {Promise<void>} Selesai setelah riwayat digabung atau dibuang karena usang.
         *
         * @throws {Error} Ketika request gagal; poller mengabaikannya dan mencoba lagi nanti.
         */
        async pollSaldoHistory() {
            // --- step 1 - ambil riwayat terbaru pada rentang aktif - start ---
            // Tanpa ID yang dikecualikan, backend mengirim baris terbaru pada rentang aktif.
            const requestVersion = this.saldoHistoryRequestVersion;
            const response = await this.$store.dispatch('getSaldoHistory', {
                startDate: this.startDate,
                endDate: this.endDate,
                saldo_history_current_ids: JSON.stringify([]),
            });
            // --- step 1 - ambil riwayat terbaru pada rentang aktif - end ---

            // --- step 2 - gabungkan riwayat yang masih berlaku - start ---
            // Rentang tanggal sudah diganti, jadi respons ini tidak cocok dengan daftar baru.
            if (requestVersion !== this.saldoHistoryRequestVersion) {
                return;
            }

            const latestRows = response?.saldoHistory ?? [];

            this.saldoHistory = this.mergeSaldoHistory(this.saldoHistory, latestRows);
            // --- step 2 - gabungkan riwayat yang masih berlaku - end ---
        },

        /**
         * Menggabungkan riwayat terbaru dari polling ke daftar riwayat yang sedang tampil.
         *
         * Baris yang sudah tampil diganti di tempat agar perubahan status penarikan terlihat tanpa
         * menggeser daftar. Baris yang belum tampil adalah mutasi baru, misalnya pengembalian saldo
         * setelah penarikan gagal, sehingga diletakkan di atas dengan urutan dari backend.
         *
         * @param {Array<{id: string}>} shownRows Riwayat yang sedang tampil, termasuk hasil scroll.
         * @param {Array<{id: string}>} latestRows Riwayat terbaru dari backend, terbaru lebih dulu.
         *
         * @returns {Array<{id: string}>} Daftar riwayat baru tanpa duplikat ID.
         */
        mergeSaldoHistory(shownRows, latestRows) {
            // --- step 1 - perbarui baris yang sudah tampil - start ---
            const latestById = new Map(latestRows.map((row) => [row.id, row]));
            const updatedRows = shownRows.map((row) => latestById.get(row.id) ?? row);
            // --- step 1 - perbarui baris yang sudah tampil - end ---

            // --- step 2 - ambil mutasi baru - start ---
            const shownIds = new Set(shownRows.map((row) => row.id));
            const newRows = latestRows.filter((row) => !shownIds.has(row.id));
            // --- step 2 - ambil mutasi baru - end ---

            return [...newRows, ...updatedRows];
        },

        /* ========== AUTO-REFRESH END ========== */
    },
};
</script>

<style>
.saldo-summary-card,
.saldo-history-card {
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    background: #ffffff;
    box-shadow: 0 10px 25px rgba(15, 23, 42, 0.06);
}

.saldo-primary-button,
.account-primary-button,
.account-danger-button {
    border-radius: 7px;
    border: 1px solid transparent;
    color: #ffffff;
    font-weight: 600;
    transition: 150ms ease-in-out;
}

.saldo-primary-button,
.account-primary-button {
    border-color: #7c3aed;
    background: #8b5cf6;
}

.saldo-primary-button:not(:disabled):hover,
.account-primary-button:not(:disabled):hover {
    background: #7c3aed;
}

.account-danger-button {
    border-color: #dc2626;
    background: #ef4444;
}

.account-danger-button:not(:disabled):hover {
    background: #dc2626;
}

.saldo-history-item {
    transition: background 150ms ease-in-out;
}

.saldo-history-item:hover {
    background: #fafafa;
}

.saldo-history-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 16px 18px 18px;
}

.saldo-history-header h2 {
    line-height: 44px;
}

.withdraw-modal {
    padding: 22px;
}

.withdraw-modal-title {
    margin-bottom: 18px;
    color: #111827;
    text-align: center;
    font-size: 24px;
    font-weight: 700;
}

.withdraw-currency-prefix {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 100%;
    min-width: 54px;
    border-right: 1px solid #eef2f7;
    color: #64748b;
    font-weight: 700;
}

.withdraw-payment-item {
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    background: #ffffff;
    transition: 150ms ease-in-out;
}

.withdraw-payment-item.is-selected {
    border: 2px solid #8b5cf6;
    background: #f5f3ff;
}

.withdraw-actions {
    justify-content: space-between;
}

.date-range-control {
    width: 100%;
    max-width: 320px;
    flex: 0 1 320px;
}

.saldo-date-range.el-date-editor.el-input__wrapper {
    width: 100% !important;
    height: 44px;
    min-height: 44px;
}

.saldo-mobile-date-fields {
    display: none;
}

@media (max-width: 768px) {
    .saldo-history-header {
        flex-direction: column;
        align-items: stretch;
    }

    .saldo-history-header h2 {
        line-height: 1.4;
    }

    .date-range-control {
        max-width: none;
        flex-basis: auto;
    }

    .saldo-desktop-date-range {
        display: none;
    }

    .saldo-mobile-date-fields {
        display: flex;
        flex-direction: column;
        gap: 22px;
        width: 100%;
    }

    .saldo-mobile-date-field label {
        display: block;
        margin-bottom: 6px;
        color: #475569;
        font-size: 12px;
        font-weight: 700;
    }

    .saldo-mobile-date-field .el-date-editor {
        width: 100%;
        height: 44px;
        min-height: 44px;
    }
}

.custom-input-price .el-input-group__append,
.custom-input-price .el-input-group__prepend {
    padding: 0 !important;
}

.withdraw-price-input.el-input-group {
    border-radius: 6px;
}

.withdraw-price-input .el-input-group__prepend {
    overflow: hidden;
    border: 1px solid #cbd5e1 !important;
    border-right: 0 !important;
    border-radius: 6px 0 0 6px !important;
    background: #f8fafc !important;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05) !important;
}

.withdraw-price-input .el-input__wrapper {
    height: 44px;
    min-height: 44px;
    border: 1px solid #cbd5e1 !important;
    border-left: 0 !important;
    border-radius: 0 6px 6px 0 !important;
    background: #ffffff;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05) !important;
}

.withdraw-price-input .el-input-group__prepend:has(+ .el-input__wrapper:hover),
.withdraw-price-input .el-input-group__prepend:has(+ .el-input__wrapper:focus-within) {
    border-color: #8b5cf6 !important;
}

.withdraw-price-input .el-input__wrapper:hover,
.withdraw-price-input .el-input__wrapper:focus-within {
    border-color: #8b5cf6 !important;
    box-shadow:
        0 0 0 2px #ede9fe,
        0 1px 2px rgba(15, 23, 42, 0.05) !important;
}

input::-webkit-outer-spin-button,
input::-webkit-inner-spin-button {
    -webkit-appearance: none;
    margin: 0;
}
</style>
