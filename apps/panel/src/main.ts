import { createApp } from 'vue';
import './assets/main.css';
import App from './app/App.vue';
import { router } from './app/router';
import { i18n } from './support/i18n';

document.documentElement.lang = i18n.global.locale.value;
createApp(App).use(router).use(i18n).mount('#app');
