import { describe, expect, it } from 'vitest'
import type { Generator } from '../validation/schemas/generator.ts'
import type { Recipe } from '../validation/schemas/recipe.ts'
import { collectTags, formatResult, pickWeighted, refreshResult, rollGenerator, rollRecipe } from './index.ts'

// Deterministic LCG
function seeded(seed: number) {
  let state = seed
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296
    return state / 4294967296
  }
}

const names: Generator = {
  id: 'names',
  category: 'tavern',
  names: { en: 'Names', es: 'Nombres' },
  entries: [
    { text: { en: 'Flagon', es: 'Jarra' }, weight: 9, tags: ['cozy'] },
    { text: { en: 'Dagger' }, weight: 1, tags: ['seedy'] },
    { text: { en: 'Plain' } },
  ],
}
const owners: Generator = {
  id: 'owners',
  category: 'tavern',
  names: { en: 'Owners' },
  entries: [{ text: { en: 'Ana' } }, { text: { en: 'Bo' } }, { text: { en: 'Cy' } }, { text: { en: 'Di' } }],
}
const recipe: Recipe = {
  id: 'tavern',
  category: 'tavern',
  names: { en: 'Tavern', es: 'Taberna' },
  fields: [
    { id: 'name', names: { en: 'Name', es: 'Nombre' }, generatorId: 'names' },
    { id: 'owner', names: { en: 'Owner', es: 'Dueño' }, generatorId: 'owners' },
  ],
}

describe('pickWeighted', () => {
  it('follows the weights with a seeded RNG', () => {
    const rng = seeded(7)
    const counts: Record<string, number> = {}
    for (let i = 0; i < 4000; i++) {
      const text = pickWeighted(names.entries, rng)!.text.en
      counts[text] = (counts[text] ?? 0) + 1
    }
    // Weights 9 : 1 : 1 out of 11
    expect(counts.Flagon! / 4000).toBeGreaterThan(0.76)
    expect(counts.Flagon! / 4000).toBeLessThan(0.88)
    expect(counts.Dagger).toBeGreaterThan(200)
  })

  it('the tag filter excludes what does not match', () => {
    const rng = seeded(3)
    for (let i = 0; i < 200; i++) expect(pickWeighted(names.entries, rng, { tags: ['seedy'] })!.text.en).toBe('Dagger')
    expect(pickWeighted(names.entries, rng, { tags: ['nope'] })).toBeUndefined()
  })

  it('returns undefined for an empty list and accepts rng = 0.999…', () => {
    expect(pickWeighted([], () => 0.5)).toBeUndefined()
    expect(pickWeighted(names.entries, () => 0.999999)!.text.en).toBe('Plain')
  })
})

describe('rollRecipe', () => {
  it('keeps locked fields and changes the others', () => {
    const rng = seeded(11)
    let result = rollRecipe(recipe, [names, owners], {}, rng)
    for (let i = 0; i < 30; i++) {
      const next = rollRecipe(recipe, [names, owners], { locked: ['name'], previous: result }, rng)
      expect(next.fields[0]!.text).toEqual(result.fields[0]!.text)
      expect(next.fields[1]!.text.en).not.toBe(result.fields[1]!.text.en)
      result = next
    }
  })

  it('applies the tag filter and falls back to the full list if nothing is left', () => {
    const rng = seeded(5)
    const seedy = rollRecipe(recipe, [names, owners], { tags: ['seedy'] }, rng)
    expect(seedy.fields[0]!.text.en).toBe('Dagger')
    // owners has no tags: rolled without a filter
    expect(seedy.fields).toHaveLength(2)
  })

  it('skips fields without a generator', () => {
    expect(rollRecipe(recipe, [names], {}, seeded(1)).fields.map(f => f.id)).toEqual(['name'])
  })
})

describe('rollGenerator, collectTags y formatResult', () => {
  it('rolls a single list', () => {
    const result = rollGenerator(names, seeded(2), ['cozy'])!
    expect(result.recipeId).toBe('generator:names')
    expect(result.fields[0]!.text.en).toBe('Flagon')
  })

  it('collects sorted tags', () => {
    expect(collectTags([names, owners])).toEqual(['cozy', 'seedy'])
  })

  it('produces plain text in the current language with English fallback', () => {
    const result = rollRecipe(recipe, [names, owners], { tags: ['cozy'] }, () => 0)
    expect(formatResult(result, 'en')).toBe('Tavern\nName: Flagon\nOwner: Ana')
    expect(formatResult(result, 'es')).toBe('Taberna\nNombre: Jarra\nDueño: Ana')
  })
})

describe('refreshResult', () => {
  const recipe: Recipe = { id: 'r', names: { en: 'R', es: 'Rr' }, category: 'tavern', fields: [{ id: 'name', names: { en: 'Name', es: 'Nombre' }, generatorId: 'names' }] }

  it('fills es in a saved result once the data has it', () => {
    const stale = { recipeId: 'r', title: { en: 'R' }, fields: [{ id: 'name', name: { en: 'Name' }, text: { en: 'Flagon' } }] }
    const fresh = refreshResult(stale, [recipe], [names])
    expect(formatResult(fresh, 'es')).toBe('Rr\nNombre: Jarra')
  })

  it('resolves a single list and leaves what no longer exists as is', () => {
    const single = { recipeId: 'generator:names', title: { en: 'Names' }, fields: [{ id: 'names', name: { en: 'Names' }, text: { en: 'Flagon' } }] }
    expect(formatResult(refreshResult(single, [recipe], [names]), 'es')).toBe('Nombres\nNombres: Jarra')
    const gone = { recipeId: 'old', title: { en: 'Old' }, fields: [] }
    expect(refreshResult(gone, [recipe], [names])).toBe(gone)
  })
})
