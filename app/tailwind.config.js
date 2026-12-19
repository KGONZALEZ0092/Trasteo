/** @type {import('tailwindcss').Config} */
// Misma configuración que la app actual (index.html): la paleta «amber» apunta a las variables
// del tema de acento, de modo que los 5 temas (ámbar, coral, océano, violeta, lima) siguen funcionando.
const ac = (n) => `rgb(var(--ac-${n}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', '.dark-mode'],
  theme: {
    extend: {
      colors: {
        amber: { 50: ac(50), 100: ac(100), 200: ac(200), 300: ac(300), 400: ac(400), 500: ac(500), 600: ac(600), 700: ac(700), 800: ac(800), 900: ac(900), 950: ac(950) },
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        serif: ['Merriweather', 'Georgia', 'serif'],
        display: ['Syne', 'Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
