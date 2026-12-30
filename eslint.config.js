import js from '@eslint/js'

const globals = names => Object.fromEntries(names.map(name => [name, 'readonly']))
const SHARED = ['Blob', 'URL', 'console', 'fetch', 'setTimeout']

export default [
  { ignores: ['local/', 'vendor/'] },
  js.configs.recommended,
  {
    files: ['site/**/*.js'],
    languageOptions: { globals: globals([...SHARED, 'Image', 'Option', 'ResizeObserver', 'document', 'localStorage', 'navigator']) },
  },
  {
    files: ['scripts/**/*.js', 'tests/**/*.js', '*.js'],
    languageOptions: { globals: globals([...SHARED, 'AbortSignal', 'Buffer', 'process', 'clearTimeout']) },
  },
]
