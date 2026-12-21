import js from '@eslint/js'
import react from 'eslint-plugin-react'
import globals from 'globals'
import ts from 'typescript-eslint'

export default [
  { ignores: ['src/res/bootstrap/**', 'src/res/fonts/**'] },
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    languageOptions: {
      globals: { ...globals.browser, ...globals.jest },
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: { react },
    rules: {
      ...js.configs.recommended.rules,
      'react/jsx-uses-vars': 'error',
      'react/jsx-uses-react': 'error',
      'react/jsx-no-undef': 'error',
      'react/jsx-key': 'error',
      'no-unused-vars': ['error', { args: 'after-used', caughtErrors: 'none' }],
    },
  },
  ...ts.configs.recommended.map(config => ({ ...config, files: ['src/**/*.{ts,tsx}'] })),
  { files: ['src/**/*.test.js', 'src/testMocks/*.js'], languageOptions: { globals: globals.node } },
]
