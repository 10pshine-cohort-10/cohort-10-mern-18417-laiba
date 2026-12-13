import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['dist', 'coverage']),
  {
    files: ['**/*.{js,jsx}'],
    extends: [js.configs.recommended, reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    rules: {
      // Always use { } after if / else / for / while / do, even for one line
      // (same as SonarQube rule S121 in our "Notes App JavaScript" profile).
      curly: ['error', 'all'],
    },
  },
  {
    // Jest test files and test helpers
    files: ['**/*.test.{js,jsx}', 'test/**/*.{js,jsx}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.jest, ...globals.node },
    },
    rules: {
      // Fast Refresh is irrelevant for tests; helpers may export non-components.
      'react-refresh/only-export-components': 'off',
    },
  },
  {
    // CommonJS config files (babel.config.cjs, jest.config.cjs) and CJS mocks
    files: ['**/*.cjs', 'test/mocks/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: globals.node,
    },
  },
]);
