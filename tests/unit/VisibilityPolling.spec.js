import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POLL_INTERVAL_MS, createVisibilityPoller } from '@/utils/visibilityPolling';

// Durasi yang jauh lebih panjang dari satu interval, untuk membuktikan tidak ada putaran tambahan.
const LONG_WAIT_MS = POLL_INTERVAL_MS * 4;

let isTabHidden = false;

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

describe('Polling halaman berdasarkan visibilitas tab', () => {
    it('memuat ulang setiap interval tanpa tick langsung saat start', async () => {
        const onTick = vi.fn();
        const poller = createVisibilityPoller({ onTick });

        poller.start();
        expect(onTick).not.toHaveBeenCalled();

        await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
        expect(onTick).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
        expect(onTick).toHaveBeenCalledTimes(2);

        poller.stop();
    });

    it('menunggu request sebelumnya selesai sebelum menjadwalkan putaran berikutnya', async () => {
        let finishRequest;
        const onTick = vi.fn(() => new Promise((resolve) => (finishRequest = resolve)));
        const poller = createVisibilityPoller({ onTick });

        poller.start();
        await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS);
        expect(onTick).toHaveBeenCalledTimes(1);

        finishRequest();
        await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
        expect(onTick).toHaveBeenCalledTimes(2);

        poller.stop();
    });

    it('tidak mengirim request selama tab tersembunyi', async () => {
        const onTick = vi.fn();
        const poller = createVisibilityPoller({ onTick });

        poller.start();
        setTabHidden(true);
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS);

        expect(onTick).not.toHaveBeenCalled();

        poller.stop();
    });

    it('langsung memuat ulang saat tab terlihat lagi lalu melanjutkan jadwal', async () => {
        const onTick = vi.fn();
        const poller = createVisibilityPoller({ onTick });

        poller.start();
        setTabHidden(true);
        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS);

        setTabHidden(false);
        await vi.advanceTimersByTimeAsync(0);
        expect(onTick).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
        expect(onTick).toHaveBeenCalledTimes(2);

        poller.stop();
    });

    it('berhenti total setelah stop, termasuk saat tab terlihat lagi', async () => {
        const onTick = vi.fn();
        const poller = createVisibilityPoller({ onTick });

        poller.start();
        await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
        poller.stop();

        await vi.advanceTimersByTimeAsync(LONG_WAIT_MS);
        setTabHidden(false);
        await vi.advanceTimersByTimeAsync(0);

        expect(onTick).toHaveBeenCalledTimes(1);
    });

    it('tetap berjalan setelah satu request gagal', async () => {
        const onTick = vi.fn();
        const poller = createVisibilityPoller({ onTick });

        onTick.mockRejectedValueOnce(new Error('Network Error'));

        poller.start();
        await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);
        await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS);

        expect(onTick).toHaveBeenCalledTimes(2);

        poller.stop();
    });
});
