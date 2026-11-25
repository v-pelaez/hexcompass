import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { generatorSchema, localizedTextSchema, presetSchema, systemProfileSchema } from './index.ts'

const dataDir = join(process.cwd(), 'data')

function readJson(dir: string, file: string): unknown {
  return JSON.parse(readFileSync(join(dataDir, dir, file), 'utf8'))
}

const cases = [
  ['systems', systemProfileSchema],
  ['generators', generatorSchema],
  ['presets', presetSchema],
] as const

describe('archivos de datos semilla', () => {
  for (const [dir, schema] of cases) {
    for (const file of readdirSync(join(dataDir, dir)).filter((f) => f.endsWith('.json'))) {
      it(`${dir}/${file} es válido y declara $schema`, () => {
        const json = readJson(dir, file) as { $schema?: string }
        expect(json.$schema).toMatch(/^\.\.\/\.\.\/schemas\/.+\.schema\.json$/)
        expect(schema.safeParse(json).success).toBe(true)
      })
    }
  }

  it('los perfiles 5e llevan point buy y atribución SRD', () => {
    for (const [file, srd] of [['dnd5e-2014.json', '5.1'], ['dnd5e-2024.json', '5.2']] as const) {
      const profile = systemProfileSchema.parse(readJson('systems', file))
      expect(profile.pointBuy?.budget).toBe(27)
      expect(profile.pointBuy?.modifier.model).toBe('d20-standard')
      expect(profile.attribution?.license).toBe('CC-BY-4.0')
      expect(profile.attribution?.source).toContain(srd)
    }
  })
})

describe('SystemProfile', () => {
  const base = { id: 'x', names: { en: 'X' }, defaultDistanceUnit: 'mi' }

  it('es válido sin bloques de herramienta', () => {
    expect(systemProfileSchema.safeParse(base).success).toBe(true)
  })

  it.each(['pointBuy', 'encounter', 'travel'])('falla con un model desconocido en %s', (block) => {
    const result = systemProfileSchema.safeParse({ ...base, [block]: { model: 'nope' } })
    expect(result.success).toBe(false)
  })

  it('encounter y travel informan modelo desconocido', () => {
    const result = systemProfileSchema.safeParse({ ...base, encounter: { model: 'nope' } })
    expect(JSON.stringify(result.error?.issues)).toContain('Unknown encounter model')
  })
})

describe('LocalizedText', () => {
  it('falla sin en', () => {
    expect(localizedTextSchema.safeParse({ es: 'hola' }).success).toBe(false)
  })
  it('pasa sin es', () => {
    expect(localizedTextSchema.safeParse({ en: 'hello' }).success).toBe(true)
  })
})
