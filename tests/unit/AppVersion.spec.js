import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    APP_VERSION_CHECK_INTERVAL_MS,
    buildVersionRequestUrl,
    createAppVersionWatcher,
    fetchServerBuildId,
} from '@/utils/appVersion';

const VERSION_URL = '/version.json';
const CURRENT_BUILD_ID = 'build-a';
const NEW_BUILD_ID = 'build-b';
const FIXED_TIMESTAMP = 1_765_600_000_000;
const NOT_FOUND_STATUS = 404;

// Durasi beberapa interval, untuk membuktikan tidak ada pengecekan tambahan.
const LONG_WAIT_CHECKS = 4;
const LONG_WAIT_MS = APP_VERSION_CHECK_INTERVAL_MS * LONG_WAIT_CHECKS;

let isTabHidden = false;

/**
 * Membuat response fetch tiruan yang berhasil dengan isi JSON tertentu.
 *
 * @param {object} payload Isi file versi yang dikembalikan server.
 *
 * @returns {object} Objek mirip Response dengan `ok` dan `json()`.
 */
function okResponse(payload) {
    return { ok: true, json: async () => payload };
}

/**
 * Mengubah visibilitas tab di jsdom lalu memicu event yang didengar poller.
 *
 * @param {boolean} hidden True untuk tab tersembunyi, false untuk tab yang terlihat.
 *
 * @returns {void}
 */
function setTabHidden(hidden) {
    isTabHidden = hidden;
    document.dispatchEvent(new Event('visibilitychange'));
}

beforeEach(() => {
    vi.useFakeTimers();
    isTabHidden = false;

    // jsdom selalu menganggap tab terlihat, jadi getter ditimpa agar test bisa menyembunyikannya.
    Object.defineProperty(document, 'hidden', {
        configurable: true,
        get: () => isTabHidden,
    });
});

afterEach(() => {
    delete document.hidden;
    vi.useRealTimers();
});

describe('Membaca ID build dari server', () => {
    it('meminta file versi tanpa cache dengan penanda waktu', async () => {
        const fetchImpl = vi.fn(async () => okResponse({ build: NEW_BUILD_ID }));
        const expectedUrl = `/version.json?t=${FIXED_TIMESTAMP}`;

        const buildId = await fetchServerBuildId({
            versionUrl: VERSION_URL,
            fetchImpl,
            now: () => FIXED_TIMESTAMP,
        });

        expect(buildId).toBe(NEW_BUILD_ID);
        expect(buildVersionRequestUrl(VERSION_URL, FIXED_TIMESTAMP)).toBe(expectedUrl);
        expect(fetchImpl).toHaveBeenCalledWith(expectedUrl, { cache: 'no-store' });
    });

    const brokenJsonResponse = { ok: true, json: async () => Promise.reject(new SyntaxError()) };

    it.each([
        ['jaringan putus', async () => Promise.reject(new TypeError('Failed to fetch'))],
        ['status 404', async () => ({ ok: false, status: NOT_FOUND_STATUS })],
        ['JSON rusak', async () => brokenJsonResponse],
        ['field build tidak ada', async () => okResponse({})],
        ['field build kosong', async () => okResponse({ build: '' })],
    ])('mengembalikan null saat %s', async (_case, fetchImpl) => {
        const buildId = await fetchServerBuildId({ versionUrl: VERSION_URL, fetchImpl });

        expect(buildId).toBeNull();
    });
});

describe('Pengawas versi aplikasi', () => {
    it('tidak memberi tahu selama server masih menyajikan build yang sama', async () => {
        const onNewVersion = vi.fn();
        const fetchImpl = vi.fn(async () => okResponse({ build: CURRENT_BUILD_ID }));
        const watcher = createAppVersionWatcher({
            currentBuildId: CURRENT_BUILD_ID,
            versionUrl: VERSION_URL,
            onNewVersion,
            fetchImpl,
        });

        watcher.start();
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS);
        watcher.stop();

        expect(fetchImpl).toHaveBeenCalledTimes(LONG_WAIT_CHECKS);
        expect(onNewVersion).not.toHaveBeenCalled();
        expect(watcher.hasNewVersion()).toBe(false);
    });

    it('memberi tahu sekali saat build berbeda lalu berhenti mengecek', async () => {
        const onNewVersion = vi.fn();
        const fetchImpl = vi.fn(async () => okResponse({ build: NEW_BUILD_ID }));
        const watcher = createAppVersionWatcher({
            currentBuildId: CURRENT_BUILD_ID,
            versionUrl: VERSION_URL,
            onNewVersion,
            fetchImpl,
        });

        watcher.start();
        await vi.advanceTimersByTimeAsync(APP_VERSION_CHECK_INTERVAL_MS);

        expect(onNewVersion).toHaveBeenCalledTimes(1);
        expect(onNewVersion).toHaveBeenCalledWith(NEW_BUILD_ID);
        expect(watcher.hasNewVersion()).toBe(true);

        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS);

        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });

    it('request gagal tidak dianggap versi baru dan polling tetap berjalan', async () => {
        const onNewVersion = vi.fn();
        const fetchImpl = vi
            .fn()
            .mockRejectedValueOnce(new TypeError('Failed to fetch'))
            .mockResolvedValueOnce({ ok: false, status: NOT_FOUND_STATUS })
            .mockResolvedValue(okResponse({ build: NEW_BUILD_ID }));
        const watcher = createAppVersionWatcher({
            currentBuildId: CURRENT_BUILD_ID,
            versionUrl: VERSION_URL,
            onNewVersion,
            fetchImpl,
        });

        watcher.start();
        await vi.advanceTimersByTimeAsync(APP_VERSION_CHECK_INTERVAL_MS * 2);

        expect(onNewVersion).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(APP_VERSION_CHECK_INTERVAL_MS);

        expect(onNewVersion).toHaveBeenCalledWith(NEW_BUILD_ID);
    });

    it('tab tersembunyi tidak mengirim request; tab terlihat langsung mengecek', async () => {
        const onNewVersion = vi.fn();
        const fetchImpl = vi.fn(async () => okResponse({ build: NEW_BUILD_ID }));
        const watcher = createAppVersionWatcher({
            currentBuildId: CURRENT_BUILD_ID,
            versionUrl: VERSION_URL,
            onNewVersion,
            fetchImpl,
        });

        watcher.start();
        setTabHidden(true);
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS);

        expect(fetchImpl).not.toHaveBeenCalled();

        setTabHidden(false);
        await vi.advanceTimersByTimeAsync(0);

        expect(fetchImpl).toHaveBeenCalledTimes(1);
        expect(onNewVersion).toHaveBeenCalledWith(NEW_BUILD_ID);
    });

    it('start setelah versi baru ditemukan tidak memulai polling lagi', async () => {
        const fetchImpl = vi.fn(async () => okResponse({ build: NEW_BUILD_ID }));
        const watcher = createAppVersionWatcher({
            currentBuildId: CURRENT_BUILD_ID,
            versionUrl: VERSION_URL,
            onNewVersion: vi.fn(),
            fetchImpl,
        });

        watcher.start();
        await vi.advanceTimersByTimeAsync(APP_VERSION_CHECK_INTERVAL_MS);
        watcher.start();
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS);

        expect(fetchImpl).toHaveBeenCalledTimes(1);
    });
});
