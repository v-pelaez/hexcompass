// @ts-check
import intlify from '@intlify/eslint-plugin-vue-i18n'
import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt(
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // core/ is pure logic: no framework and no browser APIs
    files: ['core/**/*.{ts,js,mjs}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['vue', 'vue/*', 'nuxt', 'nuxt/*', '#app', '#app/*', '#imports', '~/app/**', '@/app/**'], message: 'core/ must be independent of Vue and Nuxt.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'core/ cannot use browser APIs.' },
        { name: 'document', message: 'core/ cannot use browser APIs.' },
        { name: 'localStorage', message: 'core/ cannot use browser APIs.' },
      ],
    },
  },
  {
    // No visible text may be hardcoded in templates
    files: ['app/**/*.vue'],
    plugins: { '@intlify/vue-i18n': intlify },
    rules: {
      '@intlify/vue-i18n/no-raw-text': ['error', { ignorePattern: '^[-#:()&+×·→/| ]+$' }],
    },
  },
)
