import type { Config } from 'tailwindcss';
import { colors, radii, fonts, fontSizes } from '../../packages/shared/src/tokens';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: { ...colors },
      borderRadius: Object.fromEntries(Object.entries(radii).map(([k, v]) => [k, `${v}px`])),
      fontFamily: { title: [fonts.title], body: [fonts.body] },
      fontSize: Object.fromEntries(Object.entries(fontSizes).map(([k, v]) => [k, `${v}px`])),
      minHeight: { tap: '44px' },
      minWidth: { tap: '44px' },
    },
  },
} satisfies Config;
