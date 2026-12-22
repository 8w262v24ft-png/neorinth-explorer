import App from '@/App.vue';
import i18n from '@/plugins/i18n';
import '@/style.css';
import '@/plugins/markdown';
import { createApp } from 'vue';
import { createPinia } from 'pinia';
import LazyLoad from 'lazy-load-vue3';

import router from './router';

// Create vue app
const app = createApp(App);
// Use plugins
app.use(i18n);
app.use(createPinia());
app.use(router);
app.use(LazyLoad, { component: true });
// Erst anzeigen, wenn die Seite bereit ist. Bis dahin bleibt das Logo aus index.html stehen.
router.isReady().finally(() => app.mount('#app'));


