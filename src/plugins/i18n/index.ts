import { watch } from 'vue';
import { createI18n } from 'vue-i18n';
import dayjs from 'dayjs';
import 'dayjs/locale/de';

const messages = Object.fromEntries(
  Object.entries(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    import.meta.glob<{ default: any }>('./locales/*.json', { eager: true })
  ).map(([key, value]) => [key.slice(10, -5), value.default])
);

// Gespeicherte Auswahl, sonst die Sprache des Geräts: Deutsch oder Englisch
const saved = localStorage.getItem('lang') || '';
const locale = saved in messages ? saved : /^de\b/i.test(navigator.language) ? 'de' : 'en';
document.documentElement.setAttribute('lang', locale);

const i18n = createI18n({
  legacy: false,
  locale,
  fallbackLocale: 'en',
  messages,
});

// Datum und „vor 5 Min.“ folgen der gewählten Sprache
watch(i18n.global.locale, (value) => dayjs.locale(value), { immediate: true, flush: 'sync' });

export default i18n;
