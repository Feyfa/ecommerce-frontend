import { fileURLToPath, URL } from 'node:url';

import { createLogger, defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';

const appUrl = 'https://app.ecommerce.dev/';

// TOK-94: tab yang sudah terbuka membandingkan ID build miliknya dengan isi file ini di server
// untuk mengetahui apakah ada deploy baru. Nama file dan ID ditanam ke bundle lewat `define`,
// jadi kode runtime tidak menyalin nilai yang sama secara terpisah.
const appVersionFileName = 'version.json';

// Dibuat sekali setiap kali config dimuat, sehingga setiap `npm run build` (termasuk build image
// staging dan production) mendapat ID berbeda tanpa bergantung pada `.git`, yang tidak ikut ke
// konteks Docker.
const appBuildId = new Date().toISOString();

const logger = createLogger();
const defaultInfo = logger.info;
/**
 * Menjalankan proses strip ansi dan menyinkronkan state hasilnya di modul vite.config.
 *
 * @param {*} value Nilai yang diproses oleh function.
 *
 * @returns {*} Nilai yang dihasilkan oleh operasi strip ansi.
 */
// Byte escape ANSI memang harus menjadi bagian pola agar output logger dapat dibersihkan.
// eslint-disable-next-line no-control-regex
const stripAnsi = (value) => value.replace(/\x1B\[[0-?]*[ -/]*[@-~]/g, '');

/**
 * Menjalankan proses info dan menyinkronkan state hasilnya di modul vite.config.
 *
 * @param {*} message Pesan yang ditampilkan atau disimpan oleh alur saat ini.
 * @param {*} options Pengaturan opsional yang mengendalikan operasi.
 *
 * @returns {void} Function menerapkan efeknya melalui state komponen atau aplikasi.
 */
logger.info = (message, options) => {
    const plainMessage = stripAnsi(message);

    if (plainMessage.includes('Local:') && plainMessage.includes('127.0.0.1:43010')) {
        defaultInfo(`  -> Local:   ${appUrl}`, options);
        return;
    }

    defaultInfo(message, options);
};

/**
 * Membuat plugin Vite yang menulis file versi berisi ID build ke folder hasil build.
 *
 * Plugin hanya berjalan saat `vite build`. Dev server memakai HMR dan tidak membutuhkan file
 * versi. Nginx frontend menyajikan file non-asset ini dengan `no-cache`, jadi tab selalu membaca
 * isi terbaru setelah deploy.
 *
 * @param {string} fileName Nama file versi di root folder hasil build.
 * @param {string} buildId ID build yang juga ditanam di bundle JavaScript.
 *
 * @returns {import('vite').Plugin} Plugin yang menambahkan file versi ke output build.
 */
const appVersionPlugin = (fileName, buildId) => ({
    name: 'tokshop-app-version',
    apply: 'build',

    /**
     * Menambahkan file versi sebagai asset statis tanpa hash, agar URL-nya tetap sama di setiap
     * build dan bisa ditanyakan oleh tab yang menjalankan build lama.
     *
     * @returns {void} File versi didaftarkan ke bundle lewat `emitFile`.
     */
    generateBundle() {
        this.emitFile({
            type: 'asset',
            fileName,
            source: JSON.stringify({ build: buildId }),
        });
    },
});

// https://vitejs.dev/config/
export default defineConfig({
    customLogger: logger,
    plugins: [vue(), appVersionPlugin(appVersionFileName, appBuildId)],
    define: {
        // Kunci tanpa prefix VITE_ menandakan nilai ini dari config build, bukan dari file `.env`.
        'import.meta.env.APP_BUILD_ID': JSON.stringify(appBuildId),
        'import.meta.env.APP_VERSION_FILE': JSON.stringify(appVersionFileName),
    },
    server: {
        host: '127.0.0.1',
        port: 43010,
        strictPort: true,
        hmr: {
            protocol: 'wss',
            host: 'app.ecommerce.dev',
            clientPort: 443,
        },
    },
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
});
