import type { Config } from 'tailwindcss';

// Palette de la console de supervision Ambotaka.
export default {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ink: '#1B2430', panel: '#FFFFFF', panel2: '#F4F6F9', line: '#E3E8EF', signal: '#2878F0', danger: '#B82E35', ok: '#0B7551', warn: '#D99A32', muted: '#526477' },
      fontFamily: { mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'] },
    },
  },
  plugins: [],
} satisfies Config;
