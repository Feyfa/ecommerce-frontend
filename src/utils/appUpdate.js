import { h } from 'vue';
import { ElNotification } from 'element-plus';
import { createAppVersionWatcher } from '@/utils/appVersion';

// URL tujuan terakhir yang dimuat ulang karena chunk route gagal dimuat (TOK-94). Disimpan di
// sessionStorage agar bertahan melewati reload, tetapi tidak terbawa ke tab lain.
export const CHUNK_RELOAD_TARGET_KEY = 'tokshop.chunkReloadTarget';

// Pesan error browser saat file JavaScript atau CSS sebuah route tidak bisa dimuat. Setelah
// deploy, image baru hanya berisi chunk baru, jadi tab lama yang meminta chunk lama mendapat 404.
const CHUNK_LOAD_ERROR_PATTERNS = [
    // Chrome dan Edge.
    'Failed to fetch dynamically imported module',
    // Firefox.
    'error loading dynamically imported module',
    // Safari.
    'Importing a module script failed',
    // Helper preload Vite saat CSS route gagal dimuat.
    'Unable to preload CSS',
];

// Gaya tombol Muat Ulang di notifikasi versi baru, mengikuti tombol utama ungu aplikasi.
const RELOAD_BUTTON_LAYOUT_CLASS = 'mt-2 rounded-md px-3 py-1.5';
const RELOAD_BUTTON_LOOK_CLASS = 'bg-violet-600 text-xs font-semibold text-white';

/* ========== CHUNK LOAD RECOVERY START ========== */

/**
 * Menentukan apakah error navigasi berasal dari chunk route yang gagal dimuat.
 *
 * Hanya error ini yang boleh memicu reload. Error lain, misalnya kegagalan request auth di guard,
 * tetap ditangani alur aslinya.
 *
 * @param {unknown} error Error yang diteruskan vue-router ke `router.onError`.
 *
 * @returns {boolean} True jika pesan error cocok dengan kegagalan memuat chunk.
 */
export function isChunkLoadError(error) {
    const message = typeof error?.message === 'string' ? error.message : '';

    return CHUNK_LOAD_ERROR_PATTERNS.some((pattern) => message.includes(pattern));
}

/**
 * Membuat handler `router.onError` yang memuat penuh URL tujuan saat chunk route gagal dimuat.
 *
 * Setiap URL hanya dicoba sekali. Jika chunk untuk URL yang sama gagal lagi setelah reload
 * (misalnya deploy rusak dan chunk memang tidak ada), handler berhenti agar tab tidak masuk loop
 * reload, lalu memanggil `onGiveUp`.
 *
 * @param {object} options Dependensi handler.
 * @param {Storage} options.storage Penyimpanan URL yang sudah pernah dicoba (sessionStorage).
 * @param {(url: string) => void} options.reloadTo Memuat penuh URL tujuan.
 * @param {() => void} options.onGiveUp Dipanggil saat URL yang sama sudah pernah dicoba.
 *
 * @returns {(error: unknown, to: object) => void} Handler untuk `router.onError`.
 */
export function createChunkErrorHandler({ storage, reloadTo, onGiveUp }) {
    return (error, to) => {
        // --- step 1 - abaikan error yang bukan kegagalan chunk - start ---
        if (!isChunkLoadError(error)) {
            return;
        }
        // --- step 1 - abaikan error yang bukan kegagalan chunk - end ---

        // --- step 2 - hentikan percobaan untuk URL yang sudah pernah dimuat ulang - start ---
        if (storage.getItem(CHUNK_RELOAD_TARGET_KEY) === to.fullPath) {
            storage.removeItem(CHUNK_RELOAD_TARGET_KEY);
            onGiveUp();

            return;
        }
        // --- step 2 - hentikan percobaan untuk URL yang sudah pernah dimuat ulang - end ---

        // --- step 3 - catat URL lalu muat ulang dari build terbaru - start ---
        storage.setItem(CHUNK_RELOAD_TARGET_KEY, to.fullPath);
        reloadTo(to.fullPath);
        // --- step 3 - catat URL lalu muat ulang dari build terbaru - end ---
    };
}

/**
 * Membuat hook `router.afterEach` yang menghapus catatan reload setelah navigasi berhasil.
 *
 * Catatan hanya perlu bertahan sampai halaman tujuan berhasil dibuka dari build baru. Setelah itu
 * dihapus, supaya deploy berikutnya bisa memicu satu reload lagi untuk URL yang sama.
 *
 * @param {Storage} storage Penyimpanan yang dipakai `createChunkErrorHandler`.
 *
 * @returns {(to: object, from: object, failure?: unknown) => void} Hook `router.afterEach`.
 */
export function createChunkReloadCleanup(storage) {
    return (_to, _from, failure) => {
        if (failure) {
            return;
        }

        storage.removeItem(CHUNK_RELOAD_TARGET_KEY);
    };
}

/* ========== CHUNK LOAD RECOVERY END ========== */

/* ========== NEW VERSION HANDLING START ========== */

/**
 * Membuat navigation guard yang memuat penuh URL tujuan setelah versi baru terdeteksi.
 *
 * Reload terjadi di momen user memang berpindah halaman, sehingga isian form di halaman yang
 * sedang dibuka tidak hilang tanpa aksi user. Guard dijalankan sebelum komponen route dimuat,
 * jadi tab lama tidak sempat meminta chunk yang sudah hilang dari server.
 *
 * @param {object} options Dependensi guard.
 * @param {() => boolean} options.hasNewVersion Status apakah server sudah menyajikan build lain.
 * @param {(url: string) => void} options.reloadTo Memuat penuh URL tujuan.
 *
 * @returns {(to: object) => boolean} Guard `router.beforeEach`; false membatalkan navigasi SPA.
 */
export function createNewVersionNavigationGuard({ hasNewVersion, reloadTo }) {
    return (to) => {
        if (!hasNewVersion()) {
            return true;
        }

        reloadTo(to.fullPath);

        return false;
    };
}

/**
 * Menampilkan notifikasi menetap bahwa versi baru tersedia, dengan tombol Muat Ulang.
 *
 * Notifikasi tidak menutup sendiri dan tidak memaksa reload, supaya user yang sedang mengisi form
 * bisa menyelesaikannya dulu. Navigasi berikutnya tetap memuat versi baru secara otomatis.
 *
 * @param {object} options Dependensi notifikasi.
 * @param {() => void} options.reload Memuat ulang halaman saat tombol diklik.
 * @param {Function} [options.notify] Fungsi notifikasi Element Plus; diganti tiruan di test.
 *
 * @returns {void}
 */
export function showNewVersionNotification({ reload, notify = ElNotification }) {
    const message = h('div', [
        h('p', 'TokShop sudah diperbarui. Muat ulang untuk memakai versi terbaru.'),
        h(
            'button',
            {
                type: 'button',
                class: [RELOAD_BUTTON_LAYOUT_CLASS, RELOAD_BUTTON_LOOK_CLASS],
                onClick: () => reload(),
            },
            'Muat Ulang',
        ),
    ]);

    notify({
        type: 'info',
        title: 'Versi baru tersedia',
        message,
        duration: 0,
    });
}

/* ========== NEW VERSION HANDLING END ========== */

/* ========== INSTALLATION START ========== */

/**
 * Memasang deteksi versi baru dan pemulihan chunk yang gagal dimuat ke router aplikasi.
 *
 * Dipanggil sekali dari `main.js` sebelum `app.use(router)`, karena navigasi awal dimulai saat
 * router dipasang ke aplikasi. Tidak melakukan apa pun saat dinonaktifkan (mode development atau
 * test) atau saat ID build tidak tersedia.
 *
 * @param {object} options Pengaturan dan dependensi.
 * @param {import('vue-router').Router} options.router Router aplikasi.
 * @param {boolean} options.isEnabled True hanya untuk build production.
 * @param {string|undefined} options.buildId ID build yang tertanam di bundle.
 * @param {string} options.versionUrl URL file versi di server frontend.
 * @param {Storage} [options.storage] Penyimpanan catatan reload chunk.
 * @param {(url: string) => void} [options.reloadTo] Memuat penuh URL tertentu.
 * @param {() => void} [options.reload] Memuat ulang halaman yang sedang dibuka.
 * @param {Function} [options.notify] Fungsi notifikasi Element Plus.
 *
 * @returns {{stop: () => void}|null} Pengendali pengawas versi, atau null jika tidak dipasang.
 */
export function installAppUpdates({
    router,
    isEnabled,
    buildId,
    versionUrl,
    storage = window.sessionStorage,
    reloadTo = (url) => window.location.assign(url),
    reload = () => window.location.reload(),
    notify = ElNotification,
}) {
    // --- step 1 - lewati mode development, test, dan build tanpa ID - start ---
    // Dev server memakai HMR; tanpa ID build tidak ada yang bisa dibandingkan.
    if (!isEnabled || !buildId) {
        return null;
    }
    // --- step 1 - lewati mode development, test, dan build tanpa ID - end ---

    // --- step 2 - pulihkan navigasi yang gagal karena chunk lama hilang - start ---
    router.onError(
        createChunkErrorHandler({
            storage,
            reloadTo,
            onGiveUp: () => {
                notify({
                    type: 'error',
                    title: 'Halaman gagal dimuat',
                    message: 'Periksa koneksi Anda, lalu muat ulang halaman.',
                });
            },
        }),
    );
    router.afterEach(createChunkReloadCleanup(storage));
    // --- step 2 - pulihkan navigasi yang gagal karena chunk lama hilang - end ---

    // --- step 3 - jalankan pengawas versi baru - start ---
    // Pengecekan pertama baru terjadi satu interval setelah start, jadi guard di step 4 sudah
    // terpasang sebelum versi baru mungkin ditemukan.
    const watcher = createAppVersionWatcher({
        currentBuildId: buildId,
        versionUrl,
        onNewVersion: () => showNewVersionNotification({ reload, notify }),
    });

    watcher.start();
    // --- step 3 - jalankan pengawas versi baru - end ---

    // --- step 4 - pasang guard muat penuh setelah versi baru - start ---
    router.beforeEach(
        createNewVersionNavigationGuard({
            hasNewVersion: () => watcher.hasNewVersion(),
            reloadTo,
        }),
    );
    // --- step 4 - pasang guard muat penuh setelah versi baru - end ---

    return { stop: () => watcher.stop() };
}

/* ========== INSTALLATION END ========== */
