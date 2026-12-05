import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { validateData } from './validate-data.ts'

// Each test works on a copy of the real repo (data, locales and schemas)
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
  it('the real data is valid', () => {
    const result = validateData({ root, strict: true, checkSchemas: true })
    expect(result.errors).toEqual([])
    expect(result.exitCode).toBe(0)
  })

  it('fails with an invalid pricing file', () => {
    edit('data/pricing/standard.json', (j) => {
      ;((j.groups as Record<string, unknown>[])[0] as Record<string, unknown>).default = "nowhere"
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/pricing/standard.json › groups.0.default: default "nowhere" is not one of the group options')
  })

  it('fails with a missing required field', () => {
    edit('data/presets/classic-fantasy.json', (j) => delete j.systemId)
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/presets/classic-fantasy.json › systemId: required field is missing')
  })

  it('fails with a wrong type', () => {
    edit('data/systems/5e-2014.json', (j) => {
      ;(j.pointBuy as Record<string, unknown>).costTable = [1, 2]
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/systems/5e-2014.json › pointBuy.costTable: expected an object, got a list')
  })

  it('fails with a system profile without attribution', () => {
    edit('data/systems/agnostic.json', (j) => delete j.attribution)
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/systems/agnostic.json › attribution: required field is missing')
  })

  it('names the file and the field missing from a third-party attribution', () => {
    edit('data/systems/5e-2014.json', (j) => delete (j.attribution as Record<string, unknown>).url)
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/systems/5e-2014.json › attribution.url: attribution.url is required when attribution.source is not "HexCompass"')
  })

  it('fails with a repeated id', () => {
    edit('data/systems/agnostic.json', (j) => {
      j.id = '5e-2014'
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors.some((e) => e.startsWith('data/systems/agnostic.json › id: duplicate id "5e-2014"'))).toBe(true)
  })

  it('fails with an unknown system', () => {
    edit('data/presets/classic-fantasy.json', (j) => {
      j.systemId = 'no-such-system'
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('data/presets/classic-fantasy.json › systemId: unknown system "no-such-system"')
  })

  it('reports en and es keys that do not match', () => {
    edit('i18n/locales/es.json', (j) => {
      delete (j.nav as Record<string, unknown>).home
      ;(j.nav as Record<string, unknown>).extra = 'Extra'
    })
    const result = validateData({ root })
    expect(result.exitCode).toBe(1)
    expect(result.errors).toContain('i18n/locales/es.json › nav.home: key exists in en.json but is missing here')
    expect(result.errors).toContain('i18n/locales/en.json › nav.extra: key exists in es.json but is missing here')
  })

  describe('translation coverage', () => {
    beforeEach(() => {
      edit('data/generators/tavern-names.json', (j) => {
        const entries = j.entries as { text: Record<string, string> }[]
        delete entries[0]!.text.es
      })
    })

    it('missing Spanish is a warning with coverage per language', () => {
      const result = validateData({ root })
      expect(result.exitCode).toBe(0)
      expect(result.warnings).toContain('data/generators/tavern-names.json › entries.0.text: missing es translation')
      expect(result.info.some((l) => l.startsWith('coverage en: 100.0%'))).toBe(true)
      expect(result.info.some((l) => l.startsWith('coverage es:') && !l.includes('100.0%'))).toBe(true)
    })

    it('--strict turns the warning into an error', () => {
      const result = validateData({ root, strict: true })
      expect(result.exitCode).toBe(1)
      expect(result.warnings).toEqual([])
      expect(result.errors.some((e) => e.includes('entries.0.text: missing es translation'))).toBe(true)
    })
  })

  describe('tag names', () => {
    const tag = 'brand-new'
    beforeEach(() => {
      edit('data/generators/tavern-names.json', (j) => {
        const entries = j.entries as { tags?: string[] }[]
        entries[0]!.tags = [tag]
      })
    })

    it('a tag without an English name is an error', () => {
      const result = validateData({ root })
      expect(result.exitCode).toBe(1)
      expect(result.errors.some((e) => e.startsWith(`i18n/locales/en.json › generators.tagNames.${tag}:`))).toBe(true)
    })

    it('with an English name but no Spanish one it warns and counts in coverage', () => {
      const withEnglish = (j: Record<string, unknown>) => {
        ;((j.generators as Record<string, unknown>).tagNames as Record<string, string>)[tag] = 'Brand new'
      }
      edit('i18n/locales/en.json', withEnglish)
      const result = validateData({ root })
      expect(result.errors.some((e) => e.includes('generators.tagNames.brand-new'))).toBe(true) // en/es parity
      expect(result.warnings).toContain(`i18n/locales/es.json › generators.tagNames.${tag}: missing es translation`)
      expect(result.info.some((l) => l.startsWith('coverage es:') && !l.includes('100.0%'))).toBe(true)
    })
  })

  it('--check-schemas detects stale schemas', () => {
    writeFileSync(join(root, 'schemas/preset.schema.json'), '{}\n')
    expect(validateData({ root }).exitCode).toBe(0)
    const result = validateData({ root, checkSchemas: true })
    expect(result.exitCode).toBe(1)
    expect(result.errors.some((e) => e.startsWith('schemas/preset.schema.json › $: generated JSON Schema is stale'))).toBe(true)
  })
})
