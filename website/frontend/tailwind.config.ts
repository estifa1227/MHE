import type { Config } from 'tailwindcss';

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        parchment: {
          50: '#FDFBF7',
          100: '#FAF6EE',
          200: '#F2E9D8',
          300: '#E5D5B8',
        },
        burgundy: {
          700: '#8B2630',
          800: '#6B1D24',
          900: '#4F0D18',
          950: '#350810',
        },
        sacredGold: {
          300: '#E5B94C',
          400: '#D4A017',
          500: '#C5962B',
          600: '#B8860B',
        },
        olive: {
          700: '#2A5440',
          800: '#214232',
          900: '#162D22',
        },
        ink: {
          700: 'rgb(var(--ink-700) / <alpha-value>)',
          800: 'rgb(var(--ink-800) / <alpha-value>)',
          900: 'rgb(var(--ink-900) / <alpha-value>)',
        },
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', '"Noto Serif Ethiopic"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', '"Noto Sans Ethiopic"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
} satisfies Config;
