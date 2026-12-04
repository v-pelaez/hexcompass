import { describe, expect, it } from 'vitest'
import type { Generator } from '../validation/schemas/generator.ts'
import type { Recipe } from '../validation/schemas/recipe.ts'
import { collectTags, formatResult, pickWeighted, refreshResult, rollGenerator, rollRecipe } from './index.ts'

// LCG determinista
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
  it('sigue los pesos con RNG con semilla', () => {
    const rng = seeded(7)
    const counts: Record<string, number> = {}
    for (let i = 0; i < 4000; i++) {
      const text = pickWeighted(names.entries, rng)!.text.en
      counts[text] = (counts[text] ?? 0) + 1
    }
    // Pesos 9 : 1 : 1 sobre 11
    expect(counts.Flagon! / 4000).toBeGreaterThan(0.76)
    expect(counts.Flagon! / 4000).toBeLessThan(0.88)
    expect(counts.Dagger).toBeGreaterThan(200)
  })

  it('el filtro de etiquetas excluye lo que no coincide', () => {
    const rng = seeded(3)
    for (let i = 0; i < 200; i++) expect(pickWeighted(names.entries, rng, { tags: ['seedy'] })!.text.en).toBe('Dagger')
    expect(pickWeighted(names.entries, rng, { tags: ['nope'] })).toBeUndefined()
  })

  it('devuelve undefined con lista vacía y acepta rng = 0.999…', () => {
    expect(pickWeighted([], () => 0.5)).toBeUndefined()
    expect(pickWeighted(names.entries, () => 0.999999)!.text.en).toBe('Plain')
  })
})

describe('rollRecipe', () => {
  it('conserva los campos bloqueados y cambia los demás', () => {
    const rng = seeded(11)
    let result = rollRecipe(recipe, [names, owners], {}, rng)
    for (let i = 0; i < 30; i++) {
      const next = rollRecipe(recipe, [names, owners], { locked: ['name'], previous: result }, rng)
      expect(next.fields[0]!.text).toEqual(result.fields[0]!.text)
      expect(next.fields[1]!.text.en).not.toBe(result.fields[1]!.text.en)
      result = next
    }
  })

  it('aplica el filtro de etiquetas y cae a la lista completa si no deja nada', () => {
    const rng = seeded(5)
    const seedy = rollRecipe(recipe, [names, owners], { tags: ['seedy'] }, rng)
    expect(seedy.fields[0]!.text.en).toBe('Dagger')
    // owners no tiene etiquetas: se tira sin filtro
    expect(seedy.fields).toHaveLength(2)
  })

  it('omite campos sin generador', () => {
    expect(rollRecipe(recipe, [names], {}, seeded(1)).fields.map(f => f.id)).toEqual(['name'])
  })
})

describe('rollGenerator, collectTags y formatResult', () => {
  it('tira una lista suelta', () => {
    const result = rollGenerator(names, seeded(2), ['cozy'])!
    expect(result.recipeId).toBe('generator:names')
    expect(result.fields[0]!.text.en).toBe('Flagon')
  })

  it('reúne etiquetas ordenadas', () => {
    expect(collectTags([names, owners])).toEqual(['cozy', 'seedy'])
  })

  it('da texto plano en el idioma actual con respaldo en inglés', () => {
    const result = rollRecipe(recipe, [names, owners], { tags: ['cozy'] }, () => 0)
    expect(formatResult(result, 'en')).toBe('Tavern\nName: Flagon\nOwner: Ana')
    expect(formatResult(result, 'es')).toBe('Taberna\nNombre: Jarra\nDueño: Ana')
  })
})

describe('refreshResult', () => {
  const recipe: Recipe = { id: 'r', names: { en: 'R', es: 'Rr' }, category: 'tavern', fields: [{ id: 'name', names: { en: 'Name', es: 'Nombre' }, generatorId: 'names' }] }

  it('rellena es en un resultado guardado cuando los datos ya lo tienen', () => {
    const stale = { recipeId: 'r', title: { en: 'R' }, fields: [{ id: 'name', name: { en: 'Name' }, text: { en: 'Flagon' } }] }
    const fresh = refreshResult(stale, [recipe], [names])
    expect(formatResult(fresh, 'es')).toBe('Rr\nNombre: Jarra')
  })

  it('resuelve una lista suelta y deja igual lo que ya no existe', () => {
    const single = { recipeId: 'generator:names', title: { en: 'Names' }, fields: [{ id: 'names', name: { en: 'Names' }, text: { en: 'Flagon' } }] }
    expect(formatResult(refreshResult(single, [recipe], [names]), 'es')).toBe('Nombres\nNombres: Jarra')
    const gone = { recipeId: 'old', title: { en: 'Old' }, fields: [] }
    expect(refreshResult(gone, [recipe], [names])).toBe(gone)
  })
})
