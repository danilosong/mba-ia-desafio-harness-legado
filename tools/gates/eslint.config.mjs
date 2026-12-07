import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import unused from 'eslint-plugin-unused-imports'
export default tseslint.config(
  { ignores: ['**/node_modules/**', '**/dist/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  { files: ['**/*.ts', '**/*.tsx'], plugins: { 'unused-imports': unused },
    languageOptions: { globals: { console: 'readonly', process: 'readonly', globalThis: 'readonly', global: 'readonly', __dirname: 'readonly', Buffer: 'readonly', setTimeout: 'readonly', clearTimeout: 'readonly' } },
    linterOptions: { noInlineConfig: true, reportUnusedDisableDirectives: 'error' },
    rules: { 'no-unused-vars': 'off', '@typescript-eslint/no-unused-vars': 'off', 'unused-imports/no-unused-imports': 'error', 'unused-imports/no-unused-vars': ['error', { vars: 'all', varsIgnorePattern: '^_', args: 'all', argsIgnorePattern: '^_', caughtErrors: 'all' }], '@typescript-eslint/no-explicit-any': 'error' } }
)
