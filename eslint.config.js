import js from '@eslint/js'

const globals = names => Object.fromEntries(names.map(name => [name, 'readonly']))
const SHARED = ['Blob', 'URL', 'clearInterval', 'console', 'crypto', 'fetch', 'setInterval', 'setTimeout']

export default [
  { ignores: ['local/', 'vendor/'] },
  js.configs.recommended,
  {
    files: ['site/**/*.js'],
    languageOptions: { globals: globals([...SHARED, 'AbortController', 'Image', 'Option', 'ResizeObserver', 'URLSearchParams', 'document', 'localStorage', 'location', 'navigator', 'requestAnimationFrame', 'sessionStorage', 'window']) },
  },
  {
    files: ['site/customize/**/*.js'],
    rules: { 'no-restricted-imports': ['error', { patterns: ['**/moderation/**'] }] },
  },
  {
    files: ['site/moderation/**/*.js'],
    rules: { 'no-restricted-imports': ['error', { patterns: ['**/customize/**'] }] },
  },
  {
    files: ['scripts/**/*.js', 'tests/**/*.js', '*.js'],
    languageOptions: { globals: globals([...SHARED, 'AbortSignal', 'Buffer', 'process', 'clearTimeout']) },
  },
]
