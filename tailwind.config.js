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
        darkBg: '#121212',
        darkCard: '#1e1e1e',
        darkCardHover: '#252525',
        darkBorder: '#2c2c2e',
        primary: {
          50: '#e5fcff',
          100: '#baf7ff',
          400: '#67f0ff',
          500: '#00e5ff',
          600: '#00bfd5',
          glow: 'rgba(0, 229, 255, 0.14)',
        },
        neon: {
          blue: '#00e5ff',
          purple: '#00e5ff',
          emerald: '#32d74b',
          amber: '#ff453a',
          rose: '#ff453a',
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        'glow-primary': '0 0 20px -5px rgba(0, 229, 255, 0.22)',
        'glow-cyan': '0 0 20px -5px rgba(0, 229, 255, 0.22)',
        'glow-purple': '0 0 20px -5px rgba(0, 229, 255, 0.22)',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      }
    },
  },
  plugins: [],
}
