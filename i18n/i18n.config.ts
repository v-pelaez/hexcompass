// Configuración de vue-i18n; los mensajes se cargan de forma perezosa desde i18n/locales
export default defineI18nConfig(() => ({
  legacy: false,
  fallbackLocale: 'en',
}))
