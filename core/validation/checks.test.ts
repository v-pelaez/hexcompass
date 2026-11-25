import { describe, expect, it } from 'vitest'
import { checkGeneratorRefs, checkIdMatchesFilename, checkRecipeRefs, checkUniqueIds, formatIssue } from './checks.ts'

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
