import { describe, expect, it } from 'vitest'
import { bestiaryFixture } from './fixtures/bestiary.ts'
import { checkBestiaryRefs, checkGeneratorRefs, checkIdMatchesFilename, checkRecipeRefs, checkSystemRefs, checkUniqueIds, formatIssue } from './checks.ts'

describe('checkIdMatchesFilename', () => {
  it('acepta un id igual al nombre del archivo', () => {
    expect(checkIdMatchesFilename([{ file: 'data/systems/agnostic.json', data: { id: 'agnostic' } }])).toEqual([])
  })

  it('señala un id distinto del nombre del archivo', () => {
    const issues = checkIdMatchesFilename([{ file: 'data/systems/agnostic.json', data: { id: 'other' } }])
    expect(issues.map(formatIssue)).toEqual(['data/systems/agnostic.json › id: id "other" must match the file name "agnostic"'])
  })

  it('ignora documentos sin id de texto', () => {
    expect(checkIdMatchesFilename([{ file: 'data/x/a.json', data: {} }, { file: 'data/x/b.json', data: [] }])).toEqual([])
  })
})

describe('checkGeneratorRefs', () => {
  const preset = { file: 'data/presets/p.json', data: { id: 'p', generatorIds: ['tavern-names', 'ghost'] } }

  it('señala los generadores que no existen', () => {
    const issues = checkGeneratorRefs(['tavern-names'], [preset])
    expect(issues.map(formatIssue)).toEqual(['data/presets/p.json › generatorIds[1]: unknown generator "ghost"'])
  })

  it('no devuelve nada si todos existen', () => {
    expect(checkGeneratorRefs(['tavern-names', 'ghost'], [preset])).toEqual([])
  })
})

describe('checkRecipeRefs', () => {
  const recipe = {
    file: 'data/recipes/r.json',
    data: { id: 'r', fields: [{ id: 'a', generatorId: 'tavern-names' }, { id: 'b', generatorId: 'ghost' }] },
  }

  it('señala los generadores de campo que no existen', () => {
    expect(checkRecipeRefs(['tavern-names'], [recipe]).map(formatIssue)).toEqual([
      'data/recipes/r.json › fields.1.generatorId: unknown generator "ghost"',
    ])
  })

  it('no devuelve nada si todos existen', () => {
    expect(checkRecipeRefs(['tavern-names', 'ghost'], [recipe])).toEqual([])
  })

  it('los ids de receta repetidos se detectan con checkUniqueIds', () => {
    const issues = checkUniqueIds([{ file: 'data/recipes/a.json', id: 'r' }, { file: 'data/recipes/b.json', id: 'r' }])
    expect(issues.map(formatIssue)).toEqual(['data/recipes/b.json › id: duplicate id "r" (already used in data/recipes/a.json)'])
  })
})

describe('checkBestiaryRefs', () => {
  const profile = (id: string, encounter?: unknown) => ({ file: `data/systems/${id}.json`, data: { id, encounter } })
  const profiles = [
    profile('dnd5e-2014', { xpByCr: { '1/4': 50, '2': 450 } }),
    profile('agnostic'),
  ]
  const bestiary = (patch: Record<string, unknown>) => [{ file: 'data/bestiary/fixture-bestiary.json', data: { ...bestiaryFixture, ...patch } }]
  const run = (patch: Record<string, unknown> = {}) => checkBestiaryRefs(profiles, bestiary(patch)).map(formatIssue)

  it('accepts the fixture', () => {
    expect(run()).toEqual([])
  })

  it('reports a duplicate creature id', () => {
    const creatures = [...bestiaryFixture.creatures, bestiaryFixture.creatures[0]]
    expect(run({ creatures })).toEqual(['data/bestiary/fixture-bestiary.json › creatures[3].id: duplicate creature id "wolf"'])
  })

  it('reports a creature id shared by two files that serve the same system', () => {
    const other = { file: 'data/bestiary/other-bestiary.json', data: { ...bestiaryFixture, id: 'other-bestiary' } }
    const issues = checkBestiaryRefs(profiles, [...bestiary({}), other]).map(formatIssue)
    expect(issues).toHaveLength(bestiaryFixture.creatures.length)
    expect(issues[0]).toContain('is also used in data/bestiary/fixture-bestiary.json for system "dnd5e-2014"')
  })

  it('reports a system without an encounter block', () => {
    expect(run({ systems: ['agnostic'] })).toEqual(['data/bestiary/fixture-bestiary.json › systems[0]: system "agnostic" has no encounter block'])
  })

  it('leaves unknown systems to checkSystemRefs', () => {
    expect(run({ systems: ['dnd5e-2014', 'ghost'] })).toEqual([])
    const doc = bestiary({ systems: ['ghost'] })
    expect(checkSystemRefs(['dnd5e-2014'], doc).map(formatIssue)).toEqual(['data/bestiary/fixture-bestiary.json › systems.0: unknown system "ghost"'])
  })

  it('reports a CR missing from xpByCr', () => {
    const creatures = [{ id: 'dragon', name: { en: 'Dragon', es: 'Dragón' }, cr: '17', type: 'dragon' }]
    expect(run({ creatures })).toEqual(['data/bestiary/fixture-bestiary.json › creatures[0].cr: CR "17" is not in xpByCr of system "dnd5e-2014"'])
  })
})
