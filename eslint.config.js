import js                from '@eslint/js'
import reactPlugin        from 'eslint-plugin-react'
import reactHooksPlugin   from 'eslint-plugin-react-hooks'
import globals            from 'globals'

/** @type {import("eslint").Linter.Config[]} */
export default [
  js.configs.recommended,

  {
    files:    ['**/*.{js,jsx}'],
    plugins: {
      react:        reactPlugin,
      'react-hooks': reactHooksPlugin,
    },
    languageOptions: {
      ecmaVersion:  'latest',
      sourceType:   'module',
      // ⚠️  No "jsx" key here — Vite handles JSX transform, ESLint just needs globals
      globals: {
        ...globals.browser,
        ...globals.es2020,
      },
      parserOptions: {
        ecmaFeatures: { jsx: true },   // ← correct ESLint key (not top-level "jsx")
      },
    },
    settings: {
      react: { version: 'detect' },
    },
    rules: {
      ...reactPlugin.configs.recommended.rules,
      ...reactHooksPlugin.configs.recommended.rules,
      'react/react-in-jsx-scope': 'off',   // not needed with automatic JSX runtime
      'react/prop-types':         'off',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
    },
  },

  // Ignore generated files
  {
    ignores: ['dist/**', 'node_modules/**'],
  },
]
