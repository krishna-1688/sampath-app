import type { Config } from 'tailwindcss';

// Colours, radii and type come from packages/shared/src/tokens.ts in M1.1.
export default { content: ['./index.html', './src/**/*.{ts,tsx}'], theme: { extend: {} } } satisfies Config;
