import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bestiaryFixture } from './fixtures/bestiary.ts'
import { bestiarySchema, generatorSchema, localizedTextSchema, presetSchema, recipeSchema, systemProfileSchema } from './index.ts'

const dataDir = join(process.cwd(), 'data')

function readJson(dir: string, file: string): unknown {
  return JSON.parse(readFileSync(join(dataDir, dir, file), 'utf8'))
}

const cases = [
  ['systems', systemProfileSchema],
  ['generators', generatorSchema],
  ['presets', presetSchema],
  ['recipes', recipeSchema],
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

describe('Encounter', () => {
  const base = { id: 'x', names: { en: 'X' }, defaultDistanceUnit: 'ft' }
  const load = (file: string) => JSON.parse(JSON.stringify(readJson('systems', file))) as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  const parse = (encounter: unknown) => systemProfileSchema.safeParse({ ...base, encounter })
  const messages = (r: ReturnType<typeof parse>) => JSON.stringify(r.error?.issues)

  it('los perfiles 5e llevan tablas SRD completas', () => {
    const p14 = systemProfileSchema.parse(readJson('systems', 'dnd5e-2014.json')).encounter
    const p24 = systemProfileSchema.parse(readJson('systems', 'dnd5e-2024.json')).encounter
    expect(p14?.model).toBe('xp-thresholds-multiplier')
    expect(p24?.model).toBe('xp-budget-per-character')
    for (const e of [p14, p24]) {
      expect(Object.keys(e!.xpByCr)).toHaveLength(34)
      expect(e!.xpByCr['30']).toBe(155000)
      expect(e!.xpByCr['1/8']).toBe(25)
    }
    if (p14?.model === 'xp-thresholds-multiplier') {
      expect(Object.keys(p14.thresholdsByLevel)).toHaveLength(20)
      expect(p14.thresholdsByLevel['20']).toEqual({ easy: 2800, medium: 5700, hard: 8500, deadly: 12700 })
      expect(p14.partySizeAdjustment.smallParty.fewerThan).toBe(3)
    }
    if (p24?.model === 'xp-budget-per-character') {
      expect(Object.keys(p24.budgetByLevel)).toHaveLength(20)
      expect(p24.budgetByLevel['20']).toEqual({ low: 6400, moderate: 13200, high: 22000 })
    }
  })

  it('agnostic no tiene bloque encounter', () => {
    expect(readJson('systems', 'agnostic.json')).not.toHaveProperty('encounter')
  })

  it('un modelo desconocido informa un mensaje claro', () => {
    expect(messages(parse({ model: 'nope' }))).toContain('Unknown encounter model: \\"nope\\"')
  })

  it('falla si falta un nivel', () => {
    const enc = load('dnd5e-2014.json').encounter
    delete enc.thresholdsByLevel['7']
    expect(messages(parse(enc))).toContain('thresholdsByLevel is missing level 7')
    const enc24 = load('dnd5e-2024.json').encounter
    delete enc24.budgetByLevel['20']
    expect(messages(parse(enc24))).toContain('budgetByLevel is missing level 20')
  })

  it('falla si faltan CR en xpByCr', () => {
    const enc = load('dnd5e-2024.json').encounter
    delete enc.xpByCr['1/2']
    expect(messages(parse(enc))).toContain('xpByCr is missing CR 1/2')
  })

  it('falla si los umbrales no crecen', () => {
    const enc = load('dnd5e-2014.json').encounter
    enc.thresholdsByLevel['3'].medium = 40
    expect(messages(parse(enc))).toContain('must be greater than the previous difficulty')
    const enc2 = load('dnd5e-2014.json').encounter
    enc2.thresholdsByLevel['5'].easy = 10
    expect(messages(parse(enc2))).toContain('must increase with level')
  })

  it('falla si los rangos de multiplicador no son contiguos', () => {
    const enc = load('dnd5e-2014.json').encounter
    enc.groupMultipliers[2].minEnemies = 4
    expect(messages(parse(enc))).toContain('not contiguous')
    const open = load('dnd5e-2014.json').encounter
    open.groupMultipliers[5].maxEnemies = 20
    expect(messages(parse(open))).toContain('open-ended')
  })
})

describe('etiquetas y recetas', () => {
  const text = { en: 'x' }

  it('las entradas de generador aceptan tags opcionales', () => {
    const base = { id: 'g', category: 'tavern', names: text }
    expect(generatorSchema.safeParse({ ...base, entries: [{ text, tags: ['cheap'] }] }).success).toBe(true)
    expect(generatorSchema.safeParse({ ...base, entries: [{ text }] }).success).toBe(true)
    expect(generatorSchema.safeParse({ ...base, entries: [{ text, tags: [1] }] }).success).toBe(false)
  })

  it('una receta necesita al menos un campo con generatorId', () => {
    const recipe = { id: 'r', category: 'tavern', names: text, fields: [{ id: 'a', names: text, generatorId: 'g' }] }
    expect(recipeSchema.safeParse(recipe).success).toBe(true)
    expect(recipeSchema.safeParse({ ...recipe, fields: [] }).success).toBe(false)
    expect(recipeSchema.safeParse({ ...recipe, fields: [{ id: 'a', names: text }] }).success).toBe(false)
  })
})

describe('Travel', () => {
  const base = { id: 'x', names: { en: 'X' }, defaultDistanceUnit: 'mi' }
  const travel = () => JSON.parse(JSON.stringify(readJson('systems', 'dnd5e-2014.json'))).travel as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  const parse = (t: unknown) => systemProfileSchema.safeParse({ ...base, travel: t })

  it('acepta el bloque SRD', () => {
    expect(parse(travel()).success).toBe(true)
  })
  it('exige terrenos normal=1 y difficult=0.5', () => {
    const t = travel()
    t.terrains = t.terrains.filter((x: { id: string }) => x.id !== 'difficult')
    expect(parse(t).success).toBe(false)
    const u = travel()
    u.terrains[1].multiplier = 0.75
    expect(parse(u).success).toBe(false)
  })
  it('rechaza terrenos duplicados y ritmos incompletos', () => {
    const t = travel()
    t.terrains.push(t.terrains[0])
    expect(parse(t).success).toBe(false)
    const u = travel()
    delete u.paces.fast
    expect(parse(u).success).toBe(false)
  })
})

describe('Bestiary', () => {
  const messages = (value: unknown): string[] => {
    const result = bestiarySchema.safeParse(value)
    return result.success ? [] : result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`)
  }
  const withCreature = (patch: Record<string, unknown>) => ({
    ...bestiaryFixture,
    creatures: [{ ...bestiaryFixture.creatures[0], ...patch }],
  })

  it('accepts the fixture', () => {
    expect(bestiarySchema.safeParse(bestiaryFixture).success).toBe(true)
  })

  it('rejects a creature without a Spanish name', () => {
    const issues = messages(withCreature({ name: { en: 'Wolf' } }))
    expect(issues.some((m) => m.startsWith('creatures.0.name.es'))).toBe(true)
  })

  it('rejects an unknown type', () => {
    expect(messages(withCreature({ type: 'dinosaur' })).some((m) => m.startsWith('creatures.0.type'))).toBe(true)
  })

  it('rejects an extra field such as xp', () => {
    expect(messages(withCreature({ xp: 50 })).join(' | ')).toContain('Unrecognized key')
  })

  it('rejects a bad id and a bad cr', () => {
    expect(messages(withCreature({ id: 'Wolf Pack' })).some((m) => m.startsWith('creatures.0.id'))).toBe(true)
    expect(messages(withCreature({ cr: 'high' })).join(' | ')).toContain('cr must be')
  })
})
