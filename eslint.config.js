import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['dist', 'dev-dist', 'test-results', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
  {
    // Coaching rules and food maths stay pure: no database, no UI.
    files: ['src/coach/**/*.ts', 'src/food/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['react*', 'dexie*', '**/ui/*', '**/screens/*', '**/db/db', '**/db/actions', '**/db/foodActions'] }],
    },
  },
);
