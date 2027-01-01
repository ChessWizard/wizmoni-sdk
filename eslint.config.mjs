import js from '@eslint/js';
import typescript from 'typescript-eslint';

const browser = ['window', 'document', 'console', 'setTimeout', 'clearTimeout', 'fetch', 'URL', 'location', 'localStorage', 'innerWidth', 'innerHeight', 'matchMedia', 'addEventListener', 'requestAnimationFrame', 'EventSource', 'FormData', 'TextDecoderStream'];
const node = ['process', 'console', 'URL', 'fetch', 'Buffer', 'setTimeout', 'clearTimeout', 'Response', 'Request', 'Headers', 'TextDecoder', 'AbortController', 'performance', 'MessageChannel'];
const globals = (names) => Object.fromEntries(names.map((name) => [name, 'readonly']));

export default typescript.config(
  { ignores: ['dist/**', 'dist-site/**', 'coverage/**', 'node_modules/**', 'src/core/api/types.ts', 'examples/**/dist/**', 'examples/**/.next/**'] },
  js.configs.recommended,
  { files: ['**/*.{ts,tsx,mts}'], extends: [...typescript.configs.recommendedTypeChecked], languageOptions: { parserOptions: { project: './tsconfig.json', tsconfigRootDir: import.meta.dirname } } },
  {
    files: ['**/*.{ts,tsx,mts}'],
    rules: {
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      '@typescript-eslint/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],
      '@typescript-eslint/no-namespace': ['error', { allowDeclarations: true }],
      '@typescript-eslint/prefer-promise-reject-errors': 'off',
      '@typescript-eslint/require-await': 'off',
      'no-undef': 'off',
    },
  },
  { files: ['src/**'], rules: { 'no-restricted-globals': ['error', 'event', 'name', 'open', 'close', 'status', 'length'], eqeqeq: 'error' } },
  { files: ['**/*.{js,mjs,cjs}'], languageOptions: { globals: globals(node) } },
  { files: ['examples/**/*.{js,mjs}', 'scripts/pictures.mjs', 'src/features/bots/faces/**/*.js'], languageOptions: { globals: globals([...browser, ...node]) } },
);
