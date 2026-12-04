import type { Config } from 'tailwindcss';

// Console de supervision sombre, avec jaune réservé aux actions et indicateurs clés.
export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: '#0B1220', panel: '#111B2B', panel2: '#172438', line: '#26364B', signal: '#F2B84B', danger: '#F87171', ok: '#48C78E', warn: '#F5B942', muted: '#A4B1C2' },
      fontFamily: { mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'] },
    },
  },
  plugins: [],
} satisfies Config;
