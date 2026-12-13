import './assets/style/style.css';

import { createApp } from 'vue';
import { clerkPlugin } from '@clerk/vue';
import App from './App.vue';
import router from './router';
import store from './store';
import GlobalPlugin from './plugin/GlobalPlugin';
import { getClerkPluginOptions, isClerkEnabled } from './clerk';
import { installAppUpdates } from './utils/appUpdate';
import ElementPlus from 'element-plus';
import 'element-plus/dist/index.css';
import './assets/style/select-element-ui.css';

const app = createApp(App);

// Aktifkan Clerk hanya ketika environment menyediakan publishable key.
if (isClerkEnabled) {
    app.use(clerkPlugin, getClerkPluginOptions());
}

// TOK-94: tab yang terbuka saat deploy mendapat versi baru tanpa F5 manual. Dipasang sebelum
// `app.use(router)` karena navigasi awal dimulai saat router dipasang. ID build dan nama file
// versi ditanam oleh `vite.config.js`; hanya build production yang mengaktifkannya.
installAppUpdates({
    router,
    isEnabled: import.meta.env.PROD,
    buildId: import.meta.env.APP_BUILD_ID,
    versionUrl: `${import.meta.env.BASE_URL}${import.meta.env.APP_VERSION_FILE}`,
});

app.use(router);
app.use(store);
app.use(ElementPlus);
app.use(GlobalPlugin);

app.mount('#app');
