import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Messages = { [key: string]: string | Messages }

// Flattens the message tree into dotted keys
function flatKeys(messages: Messages, prefix = ''): string[] {
  return Object.entries(messages).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : flatKeys(value, `${prefix}${key}.`),
  )
}

function load(file: string): Messages {
  return JSON.parse(readFileSync(new URL(`./locales/${file}`, import.meta.url), 'utf8')) as Messages
}

describe('locales', () => {
  it('en.json and es.json have the same keys', () => {
    expect(flatKeys(load('es.json')).sort()).toEqual(flatKeys(load('en.json')).sort())
  })
})

// Walks a folder and returns the .vue and .ts files that are not tests
function sourceFiles(dir: URL): URL[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const child = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir)
    if (entry.isDirectory()) return sourceFiles(child)
    return /\.(vue|ts)$/.test(entry.name) && !entry.name.endsWith('.test.ts') ? [child] : []
  })
}

describe('translation keys used in the code', () => {
  // Prevents a misplaced key from showing raw on screen (e.g. "converter.value")
  it('every literal t(\'...\') key exists in en.json and es.json', () => {
    const available = [new Set(flatKeys(load('en.json'))), new Set(flatKeys(load('es.json')))]
    const missing: string[] = []
    for (const file of sourceFiles(new URL('../app/', import.meta.url))) {
      const code = readFileSync(file, 'utf8')
      for (const match of code.matchAll(/\bt\(\s*'([a-zA-Z][\w.]*\.[\w.]+)'/g)) {
        const key = match[1]!
        if (available.some(keys => !keys.has(key))) missing.push(`${file.pathname.split('/app/')[1]}: ${key}`)
      }
    }
    expect(missing).toEqual([])
  })

  it('the scale converter has all its dynamic keys', () => {
    for (const messages of [load('en.json'), load('es.json')]) {
      const keys = new Set(flatKeys(messages))
      for (const unit of ['ft', 'm', 'km', 'mi']) expect(keys.has(`converter.units.${unit}`)).toBe(true)
      for (const preset of ['ft5', 'm15', 'mi6', 'mi1', 'custom']) expect(keys.has(`converter.presets.${preset}`)).toBe(true)
    }
  })
})
