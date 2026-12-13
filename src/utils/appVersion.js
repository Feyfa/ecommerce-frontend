import { createVisibilityPoller } from '@/utils/visibilityPolling';

// Jeda antar pengecekan file versi selama tab terlihat (TOK-94). Satu tab aktif mengirim sekitar
// 60 request kecil per jam ke nginx frontend. Request ini tidak melewati API backend, jadi tidak
// memakai jatah throttle API. Nilai lebih kecil membuat tab lebih cepat tahu ada deploy baru.
export const APP_VERSION_CHECK_INTERVAL_MS = 60_000;

/**
 * Membuat URL file versi dengan penanda waktu untuk satu kali pengecekan.
 *
 * Nginx frontend sudah mengirim file versi dengan `no-cache`, tetapi penanda waktu memastikan
 * cache perantara (browser atau Cloudflare) tidak pernah menjawab dengan isi lama.
 *
 * @param {string} versionUrl URL file versi tanpa query, misalnya `/version.json`.
 * @param {number} timestamp Nilai waktu yang membuat setiap URL berbeda.
 *
 * @returns {string} URL file versi yang unik untuk satu pengecekan.
 */
export function buildVersionRequestUrl(versionUrl, timestamp) {
    return `${versionUrl}?t=${timestamp}`;
}

/**
 * Mengambil ID build yang sedang disajikan server frontend.
 *
 * Semua kegagalan (jaringan putus, status bukan 2xx, JSON rusak, field `build` kosong)
 * menghasilkan null, supaya pemanggil tidak pernah menganggap kegagalan sebagai versi baru dan
 * tidak memicu reload yang tidak perlu.
 *
 * @param {object} options Pengaturan pengambilan file versi.
 * @param {string} options.versionUrl URL file versi tanpa query.
 * @param {typeof fetch} [options.fetchImpl] Implementasi fetch; diganti tiruan di test.
 * @param {() => number} [options.now] Sumber waktu untuk penanda URL; diganti tiruan di test.
 *
 * @returns {Promise<string|null>} ID build di server, atau null jika tidak dapat dibaca.
 */
export async function fetchServerBuildId({ versionUrl, fetchImpl = fetch, now = Date.now }) {
    // --- step 1 - minta file versi terbaru - start ---
    let response;

    try {
        response = await fetchImpl(buildVersionRequestUrl(versionUrl, now()), {
            cache: 'no-store',
        });
    } catch {
        return null;
    }

    if (!response.ok) {
        return null;
    }
    // --- step 1 - minta file versi terbaru - end ---

    // --- step 2 - baca ID build dari isi file - start ---
    let payload;

    try {
        payload = await response.json();
    } catch {
        return null;
    }

    const buildId = payload?.build;
    const isValidBuildId = typeof buildId === 'string' && buildId !== '';
    // --- step 2 - baca ID build dari isi file - end ---

    return isValidBuildId ? buildId : null;
}

/**
 * Membuat pengawas yang memberi tahu sekali saat server menyajikan build lain dari build tab ini.
 *
 * Pengecekan hanya berjalan selama tab terlihat dan langsung dilakukan saat tab terlihat lagi
 * (pola `createVisibilityPoller` dari TOK-91). Setelah versi baru ditemukan, polling berhenti
 * karena tidak ada lagi yang perlu dicek sampai tab dimuat ulang.
 *
 * @param {object} options Pengaturan pengawas versi.
 * @param {string} options.currentBuildId ID build yang tertanam di bundle tab ini.
 * @param {string} options.versionUrl URL file versi tanpa query.
 * @param {(serverBuildId: string) => void} options.onNewVersion Dipanggil sekali dengan ID build
 *     server saat berbeda dari `currentBuildId`.
 * @param {typeof fetch} [options.fetchImpl] Implementasi fetch; diganti tiruan di test.
 * @param {number} [options.intervalMs] Jeda antar pengecekan dalam milidetik.
 *
 * @returns {{start: () => void, stop: () => void, hasNewVersion: () => boolean}} Pengendali
 *     pengawas dan status apakah versi baru sudah ditemukan.
 */
export function createAppVersionWatcher({
    currentBuildId,
    versionUrl,
    onNewVersion,
    fetchImpl,
    intervalMs = APP_VERSION_CHECK_INTERVAL_MS,
}) {
    let isNewVersionFound = false;

    /**
     * Membandingkan ID build server dengan ID build tab dan memberi tahu jika berbeda.
     *
     * @returns {Promise<void>} Selesai setelah satu pengecekan.
     */
    const checkVersion = async () => {
        // --- step 1 - baca build yang disajikan server - start ---
        const serverBuildId = await fetchServerBuildId({ versionUrl, fetchImpl });

        // Gagal membaca atau build masih sama: tunggu putaran berikutnya.
        if (serverBuildId === null || serverBuildId === currentBuildId) {
            return;
        }
        // --- step 1 - baca build yang disajikan server - end ---

        // --- step 2 - tandai versi baru dan berhenti mengecek - start ---
        isNewVersionFound = true;
        poller.stop();
        onNewVersion(serverBuildId);
        // --- step 2 - tandai versi baru dan berhenti mengecek - end ---
    };

    const poller = createVisibilityPoller({ onTick: checkVersion, intervalMs });

    return {
        /**
         * Memulai pengecekan berkala, kecuali versi baru sudah ditemukan.
         *
         * @returns {void}
         */
        start() {
            if (isNewVersionFound) {
                return;
            }

            poller.start();
        },

        /**
         * Menghentikan pengecekan berkala dan melepas listener visibilitas.
         *
         * @returns {void}
         */
        stop() {
            poller.stop();
        },

        /**
         * Memberi tahu apakah server sudah menyajikan build lain dari build tab ini.
         *
         * @returns {boolean} True setelah versi baru ditemukan.
         */
        hasNewVersion() {
            return isNewVersionFound;
        },
    };
}
