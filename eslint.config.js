// @ts-check
import js from '@eslint/js';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import prettier from 'eslint-config-prettier/flat';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import { importX } from 'eslint-plugin-import-x';
import jsxA11y from 'eslint-plugin-jsx-a11y-x';
import noUnsanitized from 'eslint-plugin-no-unsanitized';
import playwright from 'eslint-plugin-playwright';
import promise from 'eslint-plugin-promise';
import reactHooks from 'eslint-plugin-react-hooks';
import { configs as regexpConfigs } from 'eslint-plugin-regexp';
import { configs as sonarjsConfigs } from 'eslint-plugin-sonarjs';
import unicorn from 'eslint-plugin-unicorn';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import { configs as tseslintConfigs } from 'typescript-eslint';

export default defineConfig(
  globalIgnores([
    'dist/',
    'coverage/',
    'test-results/',
    'playwright-report/',
    'blob-report/',
    '.lighthouseci/',
    '.stryker-tmp/',
    'reports/',
  ]),

  js.configs.recommended,
  tseslintConfigs.strictTypeChecked,
  tseslintConfigs.stylisticTypeChecked,
  unicorn.configs.recommended,
  sonarjsConfigs.recommended,
  importX.flatConfigs.recommended,
  importX.flatConfigs.typescript,
  promise.configs['flat/recommended'],
  regexpConfigs['flat/recommended'],
  comments.recommended,
  noUnsanitized.configs.recommended,

  {
    name: 'project/base',
    linterOptions: {
      reportUnusedDisableDirectives: 'error',
      reportUnusedInlineConfigs: 'error',
    },
    languageOptions: {
      parserOptions: {
        projectService: {
          allowDefaultProject: ['*.js'],
        },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    settings: {
      'import-x/resolver-next': [createTypeScriptImportResolver({ alwaysTryTypes: true })],
    },
    rules: {
      // Correctness
      eqeqeq: ['error', 'always'],
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-param-reassign': 'error',
      'prefer-const': 'error',
      curly: ['error', 'all'],

      // TypeScript
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/consistent-type-exports': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/prefer-readonly': 'error',
      '@typescript-eslint/strict-boolean-expressions': [
        'error',
        { allowNullableBoolean: true, allowString: false, allowNumber: false },
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],

      // Imports
      'import-x/no-cycle': 'error',
      'import-x/no-self-import': 'error',
      'import-x/no-useless-path-segments': 'error',
      'import-x/no-default-export': 'error',
      'import-x/first': 'error',
      'import-x/newline-after-import': 'error',
      'import-x/no-duplicates': 'error',
      'import-x/no-unresolved': ['error', { ignore: ['^bun:'] }],

      // Unicorn: keep names readable and allow the null DOM APIs return
      'unicorn/no-null': 'off',
      'unicorn/name-replacements': [
        'error',
        { allowList: { props: true, Props: true, ref: true, Ref: true, env: true } },
      ],
      // Standard JSDoc formatting: one-line type comments and leading asterisks.
      'unicorn/single-line-block-comment-style': 'off',
      'unicorn/no-asterisk-prefix-in-documentation-comments': 'off',
      // Early-return guard clauses read better than ternaries.
      'unicorn/prefer-ternary': 'off',
      'unicorn/filename-case': ['error', { cases: { kebabCase: true, pascalCase: true } }],
    },
  },

  {
    name: 'project/layers',
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/*.test.{ts,tsx}'],
    rules: {
      // Dependencies point inward: ui → application → domain. See docs/architecture.md.
      'import-x/no-restricted-paths': [
        'error',
        {
          zones: [
            {
              target: './src/domain',
              from: [
                './src/application',
                './src/infrastructure',
                './src/ui',
                './src/offline',
                './src/sw',
                './src/bootstrap.tsx',
              ],
              message: 'The game rules must not depend on anything outside src/domain.',
            },
            {
              target: './src/application',
              from: ['./src/infrastructure', './src/ui', './src/sw', './src/bootstrap.tsx'],
              message: 'The application layer talks to the outside world through ports only.',
            },
            {
              target: './src/infrastructure',
              from: ['./src/ui', './src/sw', './src/bootstrap.tsx'],
              message: 'Adapters must not depend on the UI.',
            },
            {
              target: './src/ui',
              from: ['./src/infrastructure', './src/sw', './src/bootstrap.tsx'],
              message: 'The UI gets browser adapters through the Services context.',
            },
            {
              target: './src/offline',
              from: [
                './src/domain',
                './src/application',
                './src/infrastructure',
                './src/ui',
                './src/bootstrap.tsx',
              ],
              message: 'Caching rules stand alone so the service worker stays small.',
            },
          ],
        },
      ],
    },
  },

  {
    name: 'project/browser',
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
  },

  {
    name: 'project/ui',
    files: ['src/**/*.tsx'],
    ...jsxA11y.configs.strict,
  },
  {
    name: 'project/hooks',
    files: ['src/**/*.tsx'],
    ...reactHooks.configs.flat['recommended-latest'],
  },

  {
    name: 'project/tests',
    files: ['src/**/*.test.{ts,tsx}', 'test/**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
      'sonarjs/no-duplicate-string': 'off',
      'unicorn/no-useless-undefined': 'off',
      // Fakes mirror browser APIs such as navigator.vibrate, whose names we don't choose.
      'unicorn/consistent-boolean-name': 'off',
      // describe → test → callback → expect nests calls by design.
      'unicorn/max-nested-calls': 'off',
    },
  },

  {
    name: 'project/e2e',
    files: ['e2e/**/*.ts'],
    ...playwright.configs['flat/recommended'],
  },
  {
    name: 'project/e2e-rules',
    files: ['e2e/**/*.ts'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
    rules: {
      // Code passed to page.evaluate runs in the browser, where these globals exist.
      'unicorn/isolated-functions': ['error', { overrideGlobals: globals.browser }],
      'unicorn/no-optional-chaining-on-undeclared-variable': 'off',
      'playwright/expect-expect': [
        'error',
        { assertFunctionNames: ['expectNoViolations', 'expectNoViolationsWhileTicking'] },
      ],
      'playwright/no-skipped-test': ['error', { allowConditional: true }],
    },
  },

  {
    // Declarations of imported files describe a default export; they can't name it.
    name: 'project/declarations',
    files: ['**/*.d.ts'],
    rules: {
      'import-x/no-default-export': 'off',
    },
  },

  {
    name: 'project/node',
    files: ['scripts/**/*.ts', '*.config.{js,ts}', 'eslint.config.js'],
    languageOptions: { globals: { ...globals.node, Bun: 'readonly' } },
    rules: {
      'no-console': 'off',
      'import-x/no-default-export': 'off',
    },
  },

  {
    name: 'project/js',
    files: ['**/*.js'],
    extends: [tseslintConfigs.disableTypeChecked],
  },

  prettier,
);
