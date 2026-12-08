import { flattenKeys, isRecord, type DataDoc } from './checks.ts'

export const LOCALES = ['en', 'es'] as const
export type CoverageLocale = (typeof LOCALES)[number]

export interface LocaleCoverage {
  locale: CoverageLocale
  total: number
  translated: number
  percent: number
  // Untranslated items, as `<file> › <path>`
  missing: string[]
}

// A LocalizedText is an object with a text `en` and at most the `es` key besides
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
  // UI keys that must exist even if no language has them yet (e.g. tag names)
  requiredKeys?: readonly string[]
}

// Coverage per language over every LocalizedText in the data and over the UI keys
export function computeCoverage(docs: DataDoc[], ui: UiLocales): LocaleCoverage[] {
  const files = ui.files ?? { en: 'i18n/locales/en.json', es: 'i18n/locales/es.json' }
  const uiTexts: Record<CoverageLocale, Record<string, string>> = {
    en: flattenKeys(ui.en),
    es: flattenKeys(ui.es),
  }
  // The reference key list is the union of both languages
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
