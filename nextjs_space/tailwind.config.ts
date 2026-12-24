import type { Config } from 'tailwindcss';
import twColors from 'tailwindcss/colors';

// NPSprout brand scales (from the sprout logo): brand = action green, sprout = growth, yellow = spark, ink = text.
const brand = {
  50: '#ecf8f1',
  100: '#d2efdf',
  200: '#a7dfc1',
  300: '#74c99c',
  400: '#4bb27a',
  500: '#2f9a62',
  600: '#23864f',
  700: '#1c6d41',
  800: '#185636',
  900: '#15472e',
  950: '#0a2818',
};
const sprout = {
  50: '#ecf8f2',
  100: '#d3efe1',
  200: '#a9dfc5',
  300: '#78cba5',
  400: '#58bd92',
  500: '#46b486',
  600: '#36966e',
  700: '#2c7d5b',
  800: '#25634a',
  900: '#1f513d',
  950: '#0f2e22',
};
const sun = {
  50: '#fff9e6',
  100: '#fef0bf',
  200: '#fde28a',
  300: '#fbcf4d',
  400: '#f6ba1a',
  500: '#e9a70b',
  600: '#c88306',
  700: '#a05f09',
  800: '#844b0f',
  900: '#703e12',
  950: '#412005',
};

const config: Config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{js,ts,jsx,tsx,mdx}',
    './components/**/*.{js,ts,jsx,tsx,mdx}',
    './app/**/*.{js,ts,jsx,tsx,mdx}',
    './lib/**/*.{js,ts}',
  ],
  safelist: [
    // Dynamic gradient classes used in course & tool marketing data
    'from-blue-600', 'to-blue-700', 'from-emerald-600', 'to-emerald-700',
    'from-amber-700', 'to-amber-800', 'from-violet-600', 'to-violet-700',
    'from-pink-600', 'to-pink-700', 'from-cyan-600', 'to-cyan-700',
    'from-indigo-600', 'to-indigo-700',
    // Tool marketing gradients
    'from-emerald-600', 'to-teal-600', 'from-cyan-600', 'to-blue-600',
    'from-orange-500', 'to-amber-500', 'from-violet-500', 'to-fuchsia-500',
    'from-pink-500', 'to-rose-500', 'from-indigo-600', 'to-blue-600',
    'from-rose-600', 'to-pink-500',
    // Dynamic bg/text classes from marketing data
    'bg-blue-50', 'bg-emerald-50', 'bg-amber-50', 'bg-violet-50',
    'bg-pink-50', 'bg-cyan-50', 'bg-indigo-50',
    'text-blue-700', 'text-emerald-700', 'text-amber-700', 'text-violet-700',
    'text-pink-700', 'text-cyan-700', 'text-indigo-700',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-sans)', 'sans-serif'],
        serif: ['var(--font-serif)', 'Georgia', 'serif'],
        hand: ['var(--font-hand)', 'cursive'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic':
          'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        '4xl': '28px',
      },
      boxShadow: {
        soft: '0 1px 2px rgba(31,28,22,.04), 0 12px 32px -16px rgba(31,28,22,.12)',
        lift: '0 1px 2px rgba(31,28,22,.05), 0 24px 56px -24px rgba(31,28,22,.22)',
      },
      colors: {
        brand,
        sprout,
        sun,
        ink: { DEFAULT: '#2b2824', soft: '#14362a', muted: '#6b655c' },
        forest: { DEFAULT: '#14362a', 2: '#1d4636' },
        clay: { DEFAULT: '#c2714f', deep: '#a35a3b', soft: '#f6eae2', light: '#e3a887' },
        paper: '#faf8f4',
        mist: '#f2f6f2',
        line: { DEFAULT: '#e7e1d6', sage: '#dce5dc' },
        // Purple is not part of the NPSprout palette: legacy violet/purple/indigo utilities resolve to brand green.
        violet: brand,
        purple: brand,
        indigo: brand,
        // Blue is not part of the interface palette either: blue/sky/cyan resolve to brand green, slate to warm stone.
        blue: brand,
        sky: brand,
        cyan: brand,
        slate: twColors.stone,
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        chart: {
          '1': 'hsl(var(--chart-1))',
          '2': 'hsl(var(--chart-2))',
          '3': 'hsl(var(--chart-3))',
          '4': 'hsl(var(--chart-4))',
          '5': 'hsl(var(--chart-5))',
        },
      },
      keyframes: {
        'accordion-down': {
          from: {
            height: '0',
          },
          to: {
            height: 'var(--radix-accordion-content-height)',
          },
        },
        'accordion-up': {
          from: {
            height: 'var(--radix-accordion-content-height)',
          },
          to: {
            height: '0',
          },
        },
        'fade-in': {
          from: { opacity: '0', transform: 'translateY(8px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'fade-out': {
          from: { opacity: '1' },
          to: { opacity: '0' },
        },
        'rise-in': {
          from: { opacity: '0', transform: 'translateY(14px) scale(0.985)', filter: 'blur(4px)' },
          to: { opacity: '1', transform: 'none', filter: 'blur(0)' },
        },
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
      transitionDuration: {
        fast: 'var(--duration-fast)',
        normal: 'var(--duration-normal)',
        slow: 'var(--duration-slow)',
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
        'fade-in': 'fade-in 0.4s ease-out',
        'rise-in': 'rise-in 0.7s cubic-bezier(0.16, 1, 0.3, 1) both',
        'fade-out': 'fade-out 0.2s ease-out',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};
export default config;
