// Node 24+ loads the .ts tokens file directly (types are stripped).
const { colors, radii, fonts, fontSizes } = require('../../packages/shared/src/tokens.ts');

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors,
      borderRadius: Object.fromEntries(Object.entries(radii).map(([k, v]) => [k, `${v}px`])),
      fontFamily: { title: [fonts.title], body: [fonts.body] },
      fontSize: Object.fromEntries(Object.entries(fontSizes).map(([k, v]) => [k, `${v}px`])),
      minHeight: { tap: '44px' },
    },
  },
};
