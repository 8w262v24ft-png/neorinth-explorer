/**
 * Brand colours live here. Change `primary` (and --hero-from / --hero-to in
 * src/style.css) to recolour the whole explorer.
 * @type {import('tailwindcss').Config}
 */
const themes = require('daisyui/src/theming/themes');

module.exports = {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{vue,js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        yes: '#17935a',
        no: '#e5484d',
        info: '#2b7fd4',
        main: 'var(--text-main)',
        secondary: 'var(--text-secondary)',
        active: 'var(--bg-active)',
        line: 'var(--line)',
      },
      borderRadius: { DEFAULT: '0.75rem', sm: '0.5rem', md: '0.625rem' },
      boxShadow: { DEFAULT: '0 0 0 1px var(--line)' },
    },
  },
  plugins: [require('daisyui')],
  daisyui: {
    logs: false,
    themes: [
      {
        light: {
          ...themes['[data-theme=light]'],
          primary: '#047a55',
          'primary-content': '#ffffff',
          'base-100': '#ffffff',
          'base-200': '#f3f6f4',
          'base-300': '#e1e7e3',
          'base-content': '#1b231e',
          success: '#17935a',
          warning: '#b7791f',
          error: '#d13438',
          info: '#2b7fd4',
          '--rounded-btn': '0.625rem',
          '--rounded-box': '0.75rem',
          '--btn-text-case': 'none',
        },
      },
      {
        dark: {
          ...themes['[data-theme=dark]'],
          primary: '#08cab6',
          'primary-content': '#03211d',
          'base-100': '#121614',
          'base-200': '#1c221f',
          'base-300': '#2a322d',
          'base-content': '#d8e0db',
          success: '#4ade80',
          warning: '#fbbf24',
          error: '#ff7b7b',
          info: '#60a5fa',
          '--rounded-btn': '0.625rem',
          '--rounded-box': '0.75rem',
          '--btn-text-case': 'none',
        },
      },
    ],
  },
};
