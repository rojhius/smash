/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: '#0C1429', 2: '#1B2638', 3: '#2A3850' },
        court: { DEFAULT: '#1F4FD1', soft: '#E6ECFC', dark: '#163A9C' },
        ball: { DEFAULT: '#D7F34A', soft: '#F3FBD0', dark: '#A9C51C' },
        clay: { DEFAULT: '#E8703A', soft: '#FCE9DF' },
        paper: '#F5F6F1',
        line: '#E3E5DD',
        mute: '#6B7385',
      },
      fontFamily: {
        display: ['"Archivo Variable"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Variable"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        card: '0 1px 2px rgba(14,23,38,.06), 0 4px 16px rgba(14,23,38,.05)',
        pop: '0 10px 40px rgba(14,23,38,.18)',
      },
      keyframes: {
        up: { from: { transform: 'translateY(16px)', opacity: 0 }, to: { transform: 'none', opacity: 1 } },
        fade: { from: { opacity: 0 }, to: { opacity: 1 } },
        pulseRing: { '0%': { transform: 'scale(.6)', opacity: .7 }, '100%': { transform: 'scale(2.2)', opacity: 0 } },
        flash: { '0%': { backgroundColor: '#D7F34A' }, '100%': { backgroundColor: 'transparent' } },
      },
      animation: {
        up: 'up .28s cubic-bezier(.2,.8,.2,1) both',
        fade: 'fade .2s ease-out both',
        ring: 'pulseRing 1.8s ease-out infinite',
        flash: 'flash 1.6s ease-out both',
      },
    },
  },
  plugins: [],
}
