import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { generatorSchema, localizedTextSchema, presetSchema, recipeSchema, systemProfileSchema } from './index.ts'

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

const attribution = { source: 'HexCompass', license: 'CC-BY-4.0' }

describe('seed data files', () => {
  for (const [dir, schema] of cases) {
    for (const file of readdirSync(join(dataDir, dir)).filter((f) => f.endsWith('.json'))) {
      it(`${dir}/${file} is valid and declares $schema`, () => {
        const json = readJson(dir, file) as { $schema?: string }
        expect(json.$schema).toMatch(/^\.\.\/\.\.\/schemas\/.+\.schema\.json$/)
        expect(schema.safeParse(json).success).toBe(true)
      })
    }
  }

  it('the 5e profiles carry point buy and SRD attribution', () => {
    for (const [file, srd] of [['5e-2014.json', '5.1'], ['5e-2024.json', '5.2']] as const) {
      const profile = systemProfileSchema.parse(readJson('systems', file))
      expect(profile.pointBuy?.budget).toBe(27)
      expect(profile.pointBuy?.modifier.model).toBe('d20-standard')
      expect(profile.attribution?.license).toBe('CC-BY-4.0')
      expect(profile.attribution?.source).toContain(srd)
    }
  })
})

describe('SystemProfile', () => {
  const base = { id: 'x', names: { en: 'X' }, defaultDistanceUnit: 'mi', attribution }

  it('is valid without tool blocks', () => {
    expect(systemProfileSchema.safeParse(base).success).toBe(true)
  })

  it.each(['pointBuy', 'encounter', 'travel'])('fails with an unknown model in %s', (block) => {
    const result = systemProfileSchema.safeParse({ ...base, [block]: { model: 'nope' } })
    expect(result.success).toBe(false)
  })

  it('encounter and travel report an unknown model', () => {
    const result = systemProfileSchema.safeParse({ ...base, encounter: { model: 'nope' } })
    expect(JSON.stringify(result.error?.issues)).toContain('Unknown encounter model')
  })
})

describe('Attribution', () => {
  const base = { id: 'x', names: { en: 'X' }, defaultDistanceUnit: 'mi' }
  const thirdParty = { source: 'Some SRD', license: 'ORC', url: 'https://example.com', text: { en: 'Notice', es: 'Aviso' } }
  const paths = (value: unknown) =>
    systemProfileSchema.safeParse({ ...base, attribution: value }).error?.issues.map((i) => i.path.join('.')) ?? []

  it('is required on every profile', () => {
    const result = systemProfileSchema.safeParse(base)
    expect(result.error?.issues.map((i) => i.path.join('.'))).toEqual(['attribution'])
  })

  it('agnostic uses the project form, without url or text', () => {
    expect(systemProfileSchema.parse(readJson('systems', 'agnostic.json')).attribution).toEqual(attribution)
  })

  it('accepts a complete third-party attribution', () => {
    expect(paths(thirdParty)).toEqual([])
  })

  it('requires url and en/es text from third-party sources', () => {
    const { url, text, ...bare } = thirdParty
    expect(paths(bare)).toEqual(['attribution.url', 'attribution.text.en', 'attribution.text.es'])
    expect(paths({ ...bare, text })).toEqual(['attribution.url'])
    expect(paths({ ...bare, url, text: { en: text.en } })).toEqual(['attribution.text.es'])
    expect(paths({ ...bare, url, text: { es: text.es } })).toContain('attribution.text.en')
  })
})

describe('LocalizedText', () => {
  it('fails without en', () => {
    expect(localizedTextSchema.safeParse({ es: 'hola' }).success).toBe(false)
  })
  it('passes without es', () => {
    expect(localizedTextSchema.safeParse({ en: 'hello' }).success).toBe(true)
  })
})

describe('Encounter', () => {
  const base = { id: 'x', names: { en: 'X' }, defaultDistanceUnit: 'ft', attribution }
  const load = (file: string) => JSON.parse(JSON.stringify(readJson('systems', file))) as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  const parse = (encounter: unknown) => systemProfileSchema.safeParse({ ...base, encounter })
  const messages = (r: ReturnType<typeof parse>) => JSON.stringify(r.error?.issues)

  it('the 5e profiles carry complete SRD tables', () => {
    const p14 = systemProfileSchema.parse(readJson('systems', '5e-2014.json')).encounter
    const p24 = systemProfileSchema.parse(readJson('systems', '5e-2024.json')).encounter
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

  it('agnostic has no encounter block', () => {
    expect(readJson('systems', 'agnostic.json')).not.toHaveProperty('encounter')
  })

  it('an unknown model reports a clear message', () => {
    expect(messages(parse({ model: 'nope' }))).toContain('Unknown encounter model: \\"nope\\"')
  })

  it('fails if a level is missing', () => {
    const enc = load('5e-2014.json').encounter
    delete enc.thresholdsByLevel['7']
    expect(messages(parse(enc))).toContain('thresholdsByLevel is missing level 7')
    const enc24 = load('5e-2024.json').encounter
    delete enc24.budgetByLevel['20']
    expect(messages(parse(enc24))).toContain('budgetByLevel is missing level 20')
  })

  it('fails if CRs are missing from xpByCr', () => {
    const enc = load('5e-2024.json').encounter
    delete enc.xpByCr['1/2']
    expect(messages(parse(enc))).toContain('xpByCr is missing CR 1/2')
  })

  it('fails if thresholds do not increase', () => {
    const enc = load('5e-2014.json').encounter
    enc.thresholdsByLevel['3'].medium = 40
    expect(messages(parse(enc))).toContain('must be greater than the previous difficulty')
    const enc2 = load('5e-2014.json').encounter
    enc2.thresholdsByLevel['5'].easy = 10
    expect(messages(parse(enc2))).toContain('must increase with level')
  })

  it('fails if multiplier ranges are not contiguous', () => {
    const enc = load('5e-2014.json').encounter
    enc.groupMultipliers[2].minEnemies = 4
    expect(messages(parse(enc))).toContain('not contiguous')
    const open = load('5e-2014.json').encounter
    open.groupMultipliers[5].maxEnemies = 20
    expect(messages(parse(open))).toContain('open-ended')
  })
})

describe('tags and recipes', () => {
  const text = { en: 'x' }

  it('generator entries accept optional tags', () => {
    const base = { id: 'g', category: 'tavern', names: text }
    expect(generatorSchema.safeParse({ ...base, entries: [{ text, tags: ['cheap'] }] }).success).toBe(true)
    expect(generatorSchema.safeParse({ ...base, entries: [{ text }] }).success).toBe(true)
    expect(generatorSchema.safeParse({ ...base, entries: [{ text, tags: [1] }] }).success).toBe(false)
  })

  it('a recipe needs at least one field with generatorId', () => {
    const recipe = { id: 'r', category: 'tavern', names: text, fields: [{ id: 'a', names: text, generatorId: 'g' }] }
    expect(recipeSchema.safeParse(recipe).success).toBe(true)
    expect(recipeSchema.safeParse({ ...recipe, fields: [] }).success).toBe(false)
    expect(recipeSchema.safeParse({ ...recipe, fields: [{ id: 'a', names: text }] }).success).toBe(false)
  })
})

describe('Travel', () => {
  const base = { id: 'x', names: { en: 'X' }, defaultDistanceUnit: 'mi', attribution }
  const travel = () => JSON.parse(JSON.stringify(readJson('systems', '5e-2014.json'))).travel as Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
  const parse = (t: unknown) => systemProfileSchema.safeParse({ ...base, travel: t })

  it('accepts the SRD block', () => {
    expect(parse(travel()).success).toBe(true)
  })
  it('requires terrains normal=1 and difficult=0.5', () => {
    const t = travel()
    t.terrains = t.terrains.filter((x: { id: string }) => x.id !== 'difficult')
    expect(parse(t).success).toBe(false)
    const u = travel()
    u.terrains[1].multiplier = 0.75
    expect(parse(u).success).toBe(false)
  })
  it('rejects duplicate terrains and incomplete paces', () => {
    const t = travel()
    t.terrains.push(t.terrains[0])
    expect(parse(t).success).toBe(false)
    const u = travel()
    delete u.paces.fast
    expect(parse(u).success).toBe(false)
  })
})
