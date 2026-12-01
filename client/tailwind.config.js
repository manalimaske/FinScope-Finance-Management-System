// Colours come only from the theme tokens in src/styles/tokens.css, so every component
// switches between day and night themes automatically. Never use raw hex values.
const token = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      background: token('background'),
      surface: token('surface'),
      'surface-muted': token('surface-muted'),
      text: token('text'),
      'text-muted': token('text-muted'),
      heading: token('heading'),
      primary: token('primary'),
      'on-primary': token('on-primary'),
      accent: token('accent'),
      'on-accent': token('on-accent'),
      warning: token('warning'),
      'on-warning': token('on-warning'),
      border: token('border'),
      income: token('income'),
      expense: token('expense'),
      'gradient-from': token('gradient-from'),
      'gradient-to': token('gradient-to'),
    },
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      screens: {
        xs: '360px',
      },
    },
  },
  plugins: [],
};
