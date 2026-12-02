/** Romero Tracker Wallets — tokens de diseño enlazados a variables CSS (claro/oscuro) */
const c = (v) => `rgb(var(--${v}) / <alpha-value>)`
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      screens: { '3xl': '2200px' },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"Geist Mono Variable"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        bg: c('bg'), sidebar: c('sidebar'), surface: c('surface'), raised: c('raised'),
        line: c('line'), 'line-strong': c('line-strong'),
        fg: c('fg'), muted: c('muted'), faint: c('faint'),
        primary: c('primary'), 'primary-fg': c('primary-fg'), navy: c('navy'),
        violet: c('violet'), teal: c('teal'),
        in: c('in'), out: c('out'), internal: c('internal'), swap: c('swap'), pending: c('pending'), neutral: c('neutral'),
      },
      borderRadius: { '2xl': '20px', xl: '16px', lg: '12px', md: '8px', sm: '6px' },
      boxShadow: {
        card: '0 1px 0 0 rgb(var(--shadow) / 0.04), 0 1px 2px 0 rgb(var(--shadow) / 0.06)',
        pop: '0 12px 32px -8px rgb(var(--shadow) / 0.35), 0 0 0 1px rgb(var(--line) / 1)',
      },
      keyframes: {
        'fade-in': { from: { opacity: 0 }, to: { opacity: 1 } },
        'slide-in-right': { from: { transform: 'translateX(24px)', opacity: 0 }, to: { transform: 'translateX(0)', opacity: 1 } },
        'pop-in': { from: { transform: 'translateY(6px) scale(.98)', opacity: 0 }, to: { transform: 'translateY(0) scale(1)', opacity: 1 } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        pulse2: { '0%,100%': { opacity: 1 }, '50%': { opacity: .35 } },
      },
      animation: {
        'fade-in': 'fade-in .18s ease-out', 'slide-in-right': 'slide-in-right .22s cubic-bezier(.2,.8,.2,1)',
        'pop-in': 'pop-in .18s cubic-bezier(.2,.8,.2,1)', shimmer: 'shimmer 1.4s infinite', pulse2: 'pulse2 1.6s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
