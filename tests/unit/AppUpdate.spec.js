import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMemoryHistory, createRouter } from 'vue-router';
import { APP_VERSION_CHECK_INTERVAL_MS } from '@/utils/appVersion';
import {
    CHUNK_RELOAD_TARGET_KEY,
    createChunkErrorHandler,
    createChunkReloadCleanup,
    createNewVersionNavigationGuard,
    installAppUpdates,
    isChunkLoadError,
    showNewVersionNotification,
} from '@/utils/appUpdate';

vi.mock('element-plus', () => ({
    ElNotification: vi.fn(),
}));

const CURRENT_BUILD_ID = 'build-a';
const NEW_BUILD_ID = 'build-b';
const VERSION_URL = '/version.json';
const CHECKOUT_PATH = '/buyer/checkout';
const TRANSACTION_PATH = '/buyer/transaction?status=pending_payment';

// Pesan Chrome saat chunk route lama sudah tidak ada di server setelah deploy.
const OLD_CHUNK_URL = 'https://tokshop.click/assets/CheckoutView-old.js';
const CHROME_CHUNK_ERROR_PREFIX = 'Failed to fetch dynamically imported module';
const chromeChunkError = new TypeError(`${CHROME_CHUNK_ERROR_PREFIX}: ${OLD_CHUNK_URL}`);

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
 * Membuat penyimpanan tiruan dengan antarmuka sessionStorage yang dipakai modul.
 *
 * @returns {Storage} Penyimpanan berbasis Map yang terisolasi per test.
 */
function createMemoryStorage() {
    const values = new Map();

    return {
        getItem: (key) => (values.has(key) ? values.get(key) : null),
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: (key) => values.delete(key),
    };
}

/**
 * Membuat router memory dengan satu route yang chunk-nya gagal dimuat.
 *
 * @returns {import('vue-router').Router} Router untuk test integrasi navigasi.
 */
function createTestRouter() {
    const page = { render: () => null };

    return createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', component: page },
            { path: '/buyer/transaction', component: page },
            { path: CHECKOUT_PATH, component: () => Promise.reject(chromeChunkError) },
        ],
    });
}

describe('Mengenali error chunk route', () => {
    it.each([
        ['Chrome', chromeChunkError.message],
        ['Firefox', 'error loading dynamically imported module: /assets/X.js'],
        ['Safari', 'Importing a module script failed.'],
        ['preload CSS Vite', 'Unable to preload CSS for /assets/X.css'],
    ])('mengenali pesan %s', (_browser, message) => {
        expect(isChunkLoadError(new TypeError(message))).toBe(true);
    });

    it.each([
        ['error auth', new Error('Request failed with status code 401')],
        ['nilai bukan error', 'Failed'],
        ['undefined', undefined],
    ])('tidak menganggap %s sebagai error chunk', (_case, error) => {
        expect(isChunkLoadError(error)).toBe(false);
    });
});

describe('Guard navigasi versi baru', () => {
    it('membiarkan navigasi SPA selama belum ada versi baru', () => {
        const reloadTo = vi.fn();
        const guard = createNewVersionNavigationGuard({ hasNewVersion: () => false, reloadTo });

        expect(guard({ fullPath: CHECKOUT_PATH })).toBe(true);
        expect(reloadTo).not.toHaveBeenCalled();
    });

    it('memuat penuh URL tujuan lengkap dengan query setelah versi baru terdeteksi', () => {
        const reloadTo = vi.fn();
        const guard = createNewVersionNavigationGuard({ hasNewVersion: () => true, reloadTo });

        expect(guard({ fullPath: TRANSACTION_PATH })).toBe(false);
        expect(reloadTo).toHaveBeenCalledWith(TRANSACTION_PATH);
    });
});

describe('Pemulihan chunk gagal dimuat', () => {
    it('mengabaikan error yang bukan kegagalan chunk', () => {
        const storage = createMemoryStorage();
        const reloadTo = vi.fn();
        const handler = createChunkErrorHandler({ storage, reloadTo, onGiveUp: vi.fn() });

        handler(new Error('Request failed with status code 500'), { fullPath: CHECKOUT_PATH });

        expect(reloadTo).not.toHaveBeenCalled();
        expect(storage.getItem(CHUNK_RELOAD_TARGET_KEY)).toBeNull();
    });

    it('memuat ulang URL tujuan sekali lalu berhenti jika gagal lagi', () => {
        const storage = createMemoryStorage();
        const reloadTo = vi.fn();
        const onGiveUp = vi.fn();
        const handler = createChunkErrorHandler({ storage, reloadTo, onGiveUp });

        handler(chromeChunkError, { fullPath: CHECKOUT_PATH });

        expect(reloadTo).toHaveBeenCalledWith(CHECKOUT_PATH);
        expect(storage.getItem(CHUNK_RELOAD_TARGET_KEY)).toBe(CHECKOUT_PATH);

        handler(chromeChunkError, { fullPath: CHECKOUT_PATH });

        expect(reloadTo).toHaveBeenCalledTimes(1);
        expect(onGiveUp).toHaveBeenCalledTimes(1);
        expect(storage.getItem(CHUNK_RELOAD_TARGET_KEY)).toBeNull();
    });

    it('menghapus catatan reload hanya setelah navigasi berhasil', () => {
        const storage = createMemoryStorage();
        const cleanup = createChunkReloadCleanup(storage);

        storage.setItem(CHUNK_RELOAD_TARGET_KEY, CHECKOUT_PATH);
        cleanup({}, {}, new Error('navigation aborted'));

        expect(storage.getItem(CHUNK_RELOAD_TARGET_KEY)).toBe(CHECKOUT_PATH);

        cleanup({}, {}, undefined);

        expect(storage.getItem(CHUNK_RELOAD_TARGET_KEY)).toBeNull();
    });
});

describe('Notifikasi versi baru', () => {
    it('menampilkan notifikasi menetap dengan tombol Muat Ulang', async () => {
        const notify = vi.fn();
        const reload = vi.fn();

        showNewVersionNotification({ reload, notify });

        const options = notify.mock.calls[0][0];
        const wrapper = mount({ render: () => options.message });

        expect(options).toMatchObject({ type: 'info', title: 'Versi baru tersedia', duration: 0 });
        expect(wrapper.text()).toContain('TokShop sudah diperbarui');

        await wrapper.get('button').trigger('click');

        expect(reload).toHaveBeenCalledTimes(1);
    });
});

describe('Pemasangan di router aplikasi', () => {
    let watcherControl = null;

    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        watcherControl?.stop();
        watcherControl = null;
        vi.unstubAllGlobals();
        vi.useRealTimers();
    });

    it.each([
        ['mode development', { isEnabled: false, buildId: CURRENT_BUILD_ID }],
        ['build tanpa ID', { isEnabled: true, buildId: undefined }],
    ])('tidak memasang apa pun di %s', (_case, options) => {
        const router = { onError: vi.fn(), afterEach: vi.fn(), beforeEach: vi.fn() };
        const fetchSpy = vi.fn();

        vi.stubGlobal('fetch', fetchSpy);

        const result = installAppUpdates({ router, versionUrl: VERSION_URL, ...options });

        expect(result).toBeNull();
        expect(router.onError).not.toHaveBeenCalled();
        expect(router.beforeEach).not.toHaveBeenCalled();
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('navigasi ke route dengan chunk lama yang hilang memuat penuh URL tujuan', async () => {
        const router = createTestRouter();
        const storage = createMemoryStorage();
        const reloadTo = vi.fn();
        const fetchSpy = vi.fn(async () => okResponse({}));

        vi.stubGlobal('fetch', fetchSpy);
        watcherControl = installAppUpdates({
            router,
            isEnabled: true,
            buildId: CURRENT_BUILD_ID,
            versionUrl: VERSION_URL,
            storage,
            reloadTo,
            reload: vi.fn(),
            notify: vi.fn(),
        });

        await router.push('/');
        await expect(router.push(CHECKOUT_PATH)).rejects.toThrow(chromeChunkError.message);

        expect(reloadTo).toHaveBeenCalledWith(CHECKOUT_PATH);
        expect(storage.getItem(CHUNK_RELOAD_TARGET_KEY)).toBe(CHECKOUT_PATH);
    });

    it('versi baru menampilkan notifikasi lalu navigasi berikutnya memuat penuh', async () => {
        const router = createTestRouter();
        const reloadTo = vi.fn();
        const notify = vi.fn();
        const fetchSpy = vi.fn(async () => okResponse({ build: NEW_BUILD_ID }));

        vi.stubGlobal('fetch', fetchSpy);
        watcherControl = installAppUpdates({
            router,
            isEnabled: true,
            buildId: CURRENT_BUILD_ID,
            versionUrl: VERSION_URL,
            storage: createMemoryStorage(),
            reloadTo,
            reload: vi.fn(),
            notify,
        });

        await router.push('/');
        await vi.advanceTimersByTimeAsync(APP_VERSION_CHECK_INTERVAL_MS);

        const newVersionNotice = expect.objectContaining({ title: 'Versi baru tersedia' });

        expect(fetchSpy).toHaveBeenCalledTimes(1);
        expect(notify).toHaveBeenCalledWith(newVersionNotice);

        await router.push(TRANSACTION_PATH);

        expect(reloadTo).toHaveBeenCalledWith(TRANSACTION_PATH);
        expect(router.currentRoute.value.fullPath).toBe('/');
    });
});
