import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { validateData } from './validate-data.ts'

// Cada test trabaja sobre una copia del repo real (data, locales y schemas)
let root = ''

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'validate-'))
  for (const dir of ['data', 'i18n/locales', 'schemas']) cpSync(join(process.cwd(), dir), join(root, dir), { recursive: true })
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

function edit(file: string, change: (json: Record<string, unknown>) => void): void {
  const path = join(root, file)
  const json = JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>
  change(json)
  writeFileSync(path, JSON.stringify(json, null, 2))
}

describe('validateData', () => {
  it('los datos reales son válidos', () => {
    const result = validateData({ root, strict: true, checkSchemas: true })
    expect(result.errors).toEqual([])
    expect(result.exitCode).toBe(0)
  })

  it('falla con un archivo de precios inválido', () => {
    edit('data/pricing/standard.json', (j) => {
      ;((j.groups as Record<string, unknown>[])[0] as Record<string, unknown>).default = "nowhere"
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/pricing/standard.json › groups.0.default: default "nowhere" is not one of the group options')
  })

  it('falla con un campo obligatorio ausente', () => {
    edit('data/presets/classic-fantasy.json', (j) => delete j.systemId)
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/presets/classic-fantasy.json › systemId: required field is missing')
  })

  it('falla con un tipo incorrecto', () => {
    edit('data/systems/dnd5e-2014.json', (j) => {
      ;(j.pointBuy as Record<string, unknown>).costTable = [1, 2]
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/systems/dnd5e-2014.json › pointBuy.costTable: expected an object, got a list')
  })

  it('falla con un id repetido', () => {
    edit('data/systems/agnostic.json', (j) => {
      j.id = 'dnd5e-2014'
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors.some((e) => e.startsWith('data/systems/dnd5e-2014.json › id: duplicate id "dnd5e-2014"'))).toBe(true)
  })

  it('falla con un sistema desconocido', () => {
    edit('data/presets/classic-fantasy.json', (j) => {
      j.systemId = 'no-such-system'
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/presets/classic-fantasy.json › systemId: unknown system "no-such-system"')
  })

  it('reporta claves de en y es que no coinciden', () => {
    edit('i18n/locales/es.json', (j) => {
      delete (j.nav as Record<string, unknown>).home
      ;(j.nav as Record<string, unknown>).extra = 'Extra'
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('i18n/locales/es.json › nav.home: key exists in en.json but is missing here')
    expect(result.errors).toContain('i18n/locales/en.json › nav.extra: key exists in es.json but is missing here')
  })

  describe('cobertura de traducciones', () => {
    beforeEach(() => {
      edit('data/generators/tavern-names.json', (j) => {
        const entries = j.entries as { text: Record<string, string> }[]
        delete entries[0]!.text.es
      })
    })

    it('el español ausente es un aviso con cobertura por idioma', () => {
      const result = validateData({ root })
      expect(result.exitCode).toBe(0)
      expect(result.warnings).toContain('data/generators/tavern-names.json › entries.0.text: missing es translation')
      expect(result.info.some((l) => l.startsWith('coverage en: 100.0%'))).toBe(true)
      expect(result.info.some((l) => l.startsWith('coverage es:') && !l.includes('100.0%'))).toBe(true)
    })

    it('--strict convierte el aviso en error', () => {
      const result = validateData({ root, strict: true })
      expect(result.exitCode).toBe(1)
      expect(result.warnings).toEqual([])
      expect(result.errors.some((e) => e.includes('entries.0.text: missing es translation'))).toBe(true)
    })
  })

  describe('nombres de etiquetas', () => {
    const tag = 'brand-new'
    beforeEach(() => {
      edit('data/generators/tavern-names.json', (j) => {
        const entries = j.entries as { tags?: string[] }[]
        entries[0]!.tags = [tag]
      })
    })

    it('una etiqueta sin nombre en inglés es un error', () => {
      const result = validateData({ root })
      expect(result.exitCode).toBe(1)
      expect(result.errors.some((e) => e.startsWith(`i18n/locales/en.json › generators.tagNames.${tag}:`))).toBe(true)
    })

    it('con nombre en inglés pero sin español avisa y cuenta en la cobertura', () => {
      const withEnglish = (j: Record<string, unknown>) => {
        ;((j.generators as Record<string, unknown>).tagNames as Record<string, string>)[tag] = 'Brand new'
      }
      edit('i18n/locales/en.json', withEnglish)
      const result = validateData({ root })
      expect(result.errors.some((e) => e.includes('generators.tagNames.brand-new'))).toBe(true) // paridad en/es
      expect(result.warnings).toContain(`i18n/locales/es.json › generators.tagNames.${tag}: missing es translation`)
      expect(result.info.some((l) => l.startsWith('coverage es:') && !l.includes('100.0%'))).toBe(true)
    })
  })

  it('--check-schemas detecta schemas desactualizados', () => {
    writeFileSync(join(root, 'schemas/preset.schema.json'), '{}\n')
    expect(validateData({ root }).exitCode).toBe(0)
    const result = validateData({ root, checkSchemas: true })
    expect(result.exitCode).toBe(1)
    expect(result.errors.some((e) => e.startsWith('schemas/preset.schema.json › $: generated JSON Schema is stale'))).toBe(true)
  })
})
