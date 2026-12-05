import { describe, expect, it } from 'vitest'
import { checkGeneratorRefs, checkIdMatchesFilename, checkRecipeRefs, checkUniqueIds, formatIssue } from './checks.ts'

describe('checkIdMatchesFilename', () => {
  it('accepts an id equal to the file name', () => {
    expect(checkIdMatchesFilename([{ file: 'data/systems/agnostic.json', data: { id: 'agnostic' } }])).toEqual([])
  })

  it('flags an id different from the file name', () => {
    const issues = checkIdMatchesFilename([{ file: 'data/systems/agnostic.json', data: { id: 'other' } }])
    expect(issues.map(formatIssue)).toEqual(['data/systems/agnostic.json › id: id "other" must match the file name "agnostic"'])
  })

  it('ignores documents without a text id', () => {
    expect(checkIdMatchesFilename([{ file: 'data/x/a.json', data: {} }, { file: 'data/x/b.json', data: [] }])).toEqual([])
  })
})

describe('checkGeneratorRefs', () => {
  const preset = { file: 'data/presets/p.json', data: { id: 'p', generatorIds: ['tavern-names', 'ghost'] } }

  it('flags generators that do not exist', () => {
    const issues = checkGeneratorRefs(['tavern-names'], [preset])
    expect(issues.map(formatIssue)).toEqual(['data/presets/p.json › generatorIds[1]: unknown generator "ghost"'])
  })

  it('returns nothing if they all exist', () => {
    expect(checkGeneratorRefs(['tavern-names', 'ghost'], [preset])).toEqual([])
  })
})

describe('checkRecipeRefs', () => {
  const recipe = {
    file: 'data/recipes/r.json',
    data: { id: 'r', fields: [{ id: 'a', generatorId: 'tavern-names' }, { id: 'b', generatorId: 'ghost' }] },
  }

  it('flags field generators that do not exist', () => {
    expect(checkRecipeRefs(['tavern-names'], [recipe]).map(formatIssue)).toEqual([
      'data/recipes/r.json › fields.1.generatorId: unknown generator "ghost"',
    ])
  })

  it('returns nothing if they all exist', () => {
    expect(checkRecipeRefs(['tavern-names', 'ghost'], [recipe])).toEqual([])
  })

  it('repeated recipe ids are detected by checkUniqueIds', () => {
    const issues = checkUniqueIds([{ file: 'data/recipes/a.json', id: 'r' }, { file: 'data/recipes/b.json', id: 'r' }])
    expect(issues.map(formatIssue)).toEqual(['data/recipes/b.json › id: duplicate id "r" (already used in data/recipes/a.json)'])
  })
})
