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
    // core/ es lógica pura: sin framework ni APIs del navegador
    files: ['core/**/*.{ts,js,mjs}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['vue', 'vue/*', 'nuxt', 'nuxt/*', '#app', '#app/*', '#imports', '~/app/**', '@/app/**'], message: 'core/ debe ser independiente de Vue y Nuxt.' },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        { name: 'window', message: 'core/ no puede usar APIs del navegador.' },
        { name: 'document', message: 'core/ no puede usar APIs del navegador.' },
        { name: 'localStorage', message: 'core/ no puede usar APIs del navegador.' },
      ],
    },
  },
  {
    // Ningún texto visible puede estar escrito a mano en las plantillas
    files: ['app/**/*.vue'],
    plugins: { '@intlify/vue-i18n': intlify },
    rules: {
      '@intlify/vue-i18n/no-raw-text': ['error', { ignorePattern: '^[-#:()&+×·→/| ]+$' }],
    },
  },
)
