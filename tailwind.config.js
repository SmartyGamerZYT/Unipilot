/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        darkBg: '#F4F1EA',
        darkCard: '#F4F1EA',
        darkCardHover: '#FFFFFF',
        darkBorder: 'rgba(28, 25, 23, 0.15)',
        ink: '#1C1917',
        oat: '#F4F1EA',
        espresso: '#1C1917',
        lime: { DEFAULT: '#A3E635', soft: 'rgba(163, 230, 53, 0.25)', border: 'rgba(132, 204, 22, 0.60)' },
        coral: { DEFAULT: '#A3E635', soft: 'rgba(163, 230, 53, 0.25)', hover: '#96D12E' },
        warm: '#F4F1EA',
        primary: {
          50: 'rgba(163, 230, 53, 0.12)',
          100: 'rgba(163, 230, 53, 0.25)',
          400: '#B5EF56',
          500: '#A3E635',
          600: '#84CC16',
          glow: 'rgba(163, 230, 53, 0.12)',
        },
        neon: {
          blue: '#A3E635',
          purple: '#A3E635',
          emerald: '#A3E635',
          amber: '#A3E635',
          rose: '#A3E635',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      borderRadius: { card: '12px', control: '8px' },
      boxShadow: { 'glow-primary': 'none', 'glow-cyan': 'none', 'glow-purple': 'none' },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      }
    },
  },
  plugins: [],
}
