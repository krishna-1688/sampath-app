import js from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**', '**/.expo/**', 'docs/**', 'supabase/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ['**/scripts/**/*.mjs'], languageOptions: { globals: { console: 'readonly', process: 'readonly', Blob: 'readonly' } } },
  {
    files: ['**/*.config.js', '**/__tests__/**'],
    languageOptions: { globals: { module: 'readonly', require: 'readonly' } },
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
);
