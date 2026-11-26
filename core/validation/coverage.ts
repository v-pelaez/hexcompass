import { flattenKeys, isRecord, type DataDoc } from './checks.ts'

export const LOCALES = ['en', 'es'] as const
export type CoverageLocale = (typeof LOCALES)[number]

export interface LocaleCoverage {
  locale: CoverageLocale
  total: number
  translated: number
  percent: number
  // Elementos sin traducir, como `<archivo> › <ruta>`
  missing: string[]
}

// Un LocalizedText es un objeto con `en` de texto y como mucho la clave `es`
function isLocalizedText(value: Record<string, unknown>): boolean {
  return typeof value.en === 'string' && Object.keys(value).every((key) => key === 'en' || key === 'es')
}

function collectLocalized(value: unknown, path: string, out: { path: string; text: Record<string, unknown> }[]): void {
  if (Array.isArray(value)) {
    value.forEach((item, index) => collectLocalized(item, path === '' ? String(index) : `${path}.${index}`, out))
  } else if (isRecord(value)) {
    if (isLocalizedText(value)) {
      out.push({ path, text: value })
      return
    }
    for (const [key, child] of Object.entries(value)) collectLocalized(child, path === '' ? key : `${path}.${key}`, out)
  }
}

export interface UiLocales {
  en: unknown
  es: unknown
  files?: { en: string; es: string }
  // Claves de UI que deben existir aunque ningún idioma las tenga todavía (p. ej. nombres de etiquetas)
  requiredKeys?: readonly string[]
}

// Cobertura por idioma sobre todos los LocalizedText de los datos y sobre las claves de UI
export function computeCoverage(docs: DataDoc[], ui: UiLocales): LocaleCoverage[] {
  const files = ui.files ?? { en: 'i18n/locales/en.json', es: 'i18n/locales/es.json' }
  const uiTexts: Record<CoverageLocale, Record<string, string>> = {
    en: flattenKeys(ui.en),
    es: flattenKeys(ui.es),
  }
  // La lista de claves de referencia es la unión de ambos idiomas
  const uiKeys = [...new Set([...Object.keys(uiTexts.en), ...Object.keys(uiTexts.es), ...(ui.requiredKeys ?? [])])]

  return LOCALES.map((locale) => {
    let total = 0
    const missing: string[] = []
    for (const doc of docs) {
      const found: { path: string; text: Record<string, unknown> }[] = []
      collectLocalized(doc.data, '', found)
      for (const { path, text } of found) {
        total++
        const value = text[locale]
        if (typeof value !== 'string' || value === '') missing.push(`${doc.file} › ${path}`)
      }
    }
    for (const key of uiKeys) {
      total++
      if ((uiTexts[locale][key] ?? '') === '') missing.push(`${files[locale]} › ${key}`)
    }
    const translated = total - missing.length
    return { locale, total, translated, percent: total === 0 ? 100 : (translated / total) * 100, missing }
  })
}
