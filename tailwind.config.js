/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070d1b',
          900: '#0b1426',
          850: '#0f1b33',
          800: '#13233f',
          700: '#1b2f52',
          600: '#243b66',
          500: '#2f4d82',
          400: '#4a6ba8',
          300: '#7a9bd0',
          200: '#a8c0e6',
          100: '#d3e0f5',
          50: '#eef4fc',
        },
        accent: {
          DEFAULT: '#38bdf8',
          sky: '#0ea5e9',
          teal: '#14b8a6',
          amber: '#f59e0b',
          rose: '#f43f5e',
          green: '#22c55e',
        },
      },
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(2,6,23,0.4), 0 8px 24px -12px rgba(2,6,23,0.6)',
        glow: '0 0 0 1px rgba(56,189,248,0.18), 0 8px 30px -10px rgba(56,189,248,0.35)',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: 0, transform: 'translateY(6px)' }, '100%': { opacity: 1, transform: 'translateY(0)' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        fadeIn: 'fadeIn .4s ease-out both',
      },
    },
  },
  plugins: [],
};
