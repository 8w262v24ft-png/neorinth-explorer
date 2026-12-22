import { createI18n } from 'vue-i18n';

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

export default createI18n({
  legacy: false,
  locale,
  fallbackLocale: 'en',
  messages,
});
