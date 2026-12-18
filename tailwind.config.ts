import type { Config } from 'tailwindcss';

// Values live in src/tokens.css; this only gives them Tailwind names. They are
// plain var() references, so opacity modifiers (bg-ink/30) do not work here:
// add a named token instead.
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: 'var(--font-body)',
        display: 'var(--font-display)',
      },
      fontSize: {
        xs: ['var(--text-xs)', '1.35'],
        sm: ['var(--text-sm)', '1.45'],
        lg: ['var(--text-lg)', '1.35'],
        xl: ['var(--text-xl)', '1.2'],
        '2xl': ['var(--text-2xl)', '1.1'],
        '3xl': ['var(--text-3xl)', '1.05'],
      },
      colors: {
        paper: { DEFAULT: 'var(--color-paper)', 2: 'var(--color-paper-2)', 3: 'var(--color-paper-3)' },
        surface: 'var(--color-surface)',
        ink: { DEFAULT: 'var(--color-ink)', 2: 'var(--color-ink-2)' },
        muted: 'var(--color-muted)',
        rule: 'var(--color-rule)',
        edge: 'var(--color-edge)',
        scrim: 'var(--color-scrim)',
        accent: {
          DEFAULT: 'var(--color-accent)',
          deep: 'var(--color-accent-deep)',
          soft: 'var(--color-accent-soft)',
          ink: 'var(--color-accent-ink)',
        },
        info: { DEFAULT: 'var(--color-info)', soft: 'var(--color-info-soft)' },
        danger: { DEFAULT: 'var(--color-error)', soft: 'var(--color-error-soft)' },
      },
      borderRadius: { card: 'var(--radius-card)', input: 'var(--radius-input)', pill: 'var(--radius-pill)' },
      boxShadow: { overlay: 'var(--shadow-overlay)' },
      zIndex: {
        sticky: 'var(--z-sticky)',
        nav: 'var(--z-sticky-nav)',
        modal: 'var(--z-modal)',
        toast: 'var(--z-toast)',
      },
    },
  },
  plugins: [],
} satisfies Config;
