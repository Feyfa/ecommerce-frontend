// Jeda antar putaran polling halaman Saldo dan Transaksi (TOK-91).
// API membatasi 60 request per menit per user (throttle group `api` di backend). Satu putaran
// halaman Saldo mengirim 2 request (8 per menit), dan halaman Transaksi 1 request (4 per menit),
// sehingga masih jauh di bawah batas walaupun user juga memakai fitur lain.
export const POLL_INTERVAL_MS = 15_000;

/**
 * Membuat polling yang hanya berjalan selama tab browser terlihat.
 *
 * Putaran berikutnya baru dijadwalkan setelah Promise `onTick` selesai, sehingga request tidak
 * pernah tumpang-tindih walaupun jaringan lambat. Tab yang tersembunyi tidak mengirim request.
 * Saat tab terlihat lagi, data langsung dimuat ulang sekali agar user tidak menunggu satu
 * interval penuh. Dipasang di hook `mounted` dan dihentikan di `beforeUnmount`.
 *
 * @param {object} options Pengaturan polling.
 * @param {() => (Promise<void>|void)} options.onTick Pemuat ulang data halaman. Error-nya
 *     diabaikan agar satu kegagalan jaringan tidak menghentikan polling.
 * @param {number} [options.intervalMs] Jeda antar putaran dalam milidetik.
 *
 * @returns {{start: () => void, stop: () => void}} Pengendali polling halaman.
 */
export function createVisibilityPoller({ onTick, intervalMs = POLL_INTERVAL_MS }) {
    let timerId = null;
    let isRunning = false;
    let isTicking = false;

    /**
     * Membatalkan putaran yang sudah dijadwalkan tetapi belum berjalan.
     *
     * @returns {void}
     */
    const clearTimer = () => {
        clearTimeout(timerId);
        timerId = null;
    };

    /**
     * Menjadwalkan putaran berikutnya selama polling aktif dan tab terlihat.
     *
     * @returns {void}
     */
    const scheduleNext = () => {
        clearTimer();

        if (!isRunning || document.hidden) {
            return;
        }

        timerId = setTimeout(runTick, intervalMs);
    };

    /**
     * Menjalankan satu putaran pemuatan ulang lalu menjadwalkan putaran berikutnya.
     *
     * @returns {Promise<void>} Selesai setelah `onTick` selesai dan jadwal berikutnya dibuat.
     */
    const runTick = async () => {
        // --- step 1 - cegah putaran ganda - start ---
        // Putaran yang masih berjalan akan menjadwalkan putaran berikutnya sendiri setelah selesai.
        timerId = null;

        if (!isRunning || isTicking || document.hidden) {
            return;
        }
        // --- step 1 - cegah putaran ganda - end ---

        // --- step 2 - muat ulang data halaman - start ---
        isTicking = true;

        try {
            await onTick();
        } catch {
            // Gagal jaringan tidak ditampilkan; putaran berikutnya mencoba lagi.
        } finally {
            isTicking = false;
        }
        // --- step 2 - muat ulang data halaman - end ---

        scheduleNext();
    };

    /**
     * Menghentikan polling saat tab tersembunyi dan langsung memuat ulang saat tab terlihat lagi.
     *
     * @returns {void}
     */
    const handleVisibilityChange = () => {
        clearTimer();

        if (!document.hidden) {
            runTick();
        }
    };

    return {
        /**
         * Memulai polling; putaran pertama berjalan satu interval setelah dipanggil.
         *
         * @returns {void}
         */
        start() {
            // Pemanggilan ganda tidak boleh memasang listener kedua.
            if (isRunning) {
                return;
            }

            isRunning = true;
            document.addEventListener('visibilitychange', handleVisibilityChange);

            // Halaman sudah memuat datanya sendiri saat mounted, jadi polling tidak langsung tick.
            scheduleNext();
        },

        /**
         * Menghentikan polling dan melepas listener. Putaran yang sedang berjalan tetap selesai,
         * tetapi tidak menjadwalkan putaran berikutnya.
         *
         * @returns {void}
         */
        stop() {
            isRunning = false;
            clearTimer();
            document.removeEventListener('visibilitychange', handleVisibilityChange);
        },
    };
}
