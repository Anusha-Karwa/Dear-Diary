import type { Config } from 'tailwindcss';

/**
 * The planner's design tokens. Every pastel lives here so components can use
 * `bg-blush`, `text-ink`, `font-hand`, etc. and stay consistent.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        blush: { DEFAULT: '#FADADD', deep: '#F2A7B0' },
        lavender: { DEFAULT: '#E6E6FA', deep: '#B9B3EA' },
        mint: { DEFAULT: '#D5F5E3', deep: '#8FD9B0' },
        butter: { DEFAULT: '#FFF5BA', deep: '#F5DD6B' },
        baby: { DEFAULT: '#D6EAF8', deep: '#94C4EA' },
        peach: { DEFAULT: '#FFE5D0', deep: '#F9B98A' },
        paper: { DEFAULT: '#FFFDF7', line: '#EFE6D6', shade: '#F7F1E5' },
        ink: { DEFAULT: '#5B4B5A', soft: '#8C7A8B', faint: '#BFB2BE' },
      },
      fontFamily: {
        // Headings: handwritten
        hand: ['Caveat', 'Gaegu', 'cursive'],
        gaegu: ['Gaegu', 'Caveat', 'cursive'],
        // UI text: round and friendly
        ui: ['Nunito', 'Fredoka', 'system-ui', 'sans-serif'],
        round: ['Fredoka', 'Nunito', 'system-ui', 'sans-serif'],
        // Sticky notes
        sticky: ['"Patrick Hand"', 'Caveat', 'cursive'],
      },
      boxShadow: {
        paper: '0 1px 2px rgba(91,75,90,0.06), 0 6px 18px -6px rgba(91,75,90,0.18)',
        lift: '0 2px 4px rgba(91,75,90,0.08), 0 14px 28px -10px rgba(91,75,90,0.28)',
        note: '2px 3px 0 rgba(91,75,90,0.08), 0 8px 14px -8px rgba(91,75,90,0.25)',
      },
      borderRadius: { blob: '28px 22px 30px 20px / 22px 30px 20px 28px' },
    },
  },
  plugins: [],
} satisfies Config;
