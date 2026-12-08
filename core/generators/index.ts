// Table generators: weighted rolls, recipes with lockable fields and plain text. Without Vue or storage
import type { Generator, GeneratorEntry } from '../validation/schemas/generator.ts'
import type { Recipe } from '../validation/schemas/recipe.ts'

// Number in [0, 1), injectable for deterministic tests
export type Rng = () => number

export type Text = { en: string, es?: string }

export interface FieldResult {
  id: string
  name: Text
  text: Text
}

export interface RecipeResult {
  // `generator:<id>` when a single list is rolled
  recipeId: string
  title: Text
  fields: FieldResult[]
}

export interface EntryFilter {
  // An entry passes if it has at least one of these tags; empty = no filter
  tags?: readonly string[]
}

export interface RollOptions {
  // Ids of the fields that keep their value
  locked?: readonly string[]
  previous?: RecipeResult
  tags?: readonly string[]
}

export const localize = (text: Text, locale: string): string =>
  (locale === 'en' ? undefined : (text as Record<string, string | undefined>)[locale]) ?? text.en

export function matchesTags(entry: GeneratorEntry, tags?: readonly string[]): boolean {
  if (!tags?.length) return true
  return entry.tags?.some(tag => tags.includes(tag)) ?? false
}

// Picks an entry by weight (1 by default); undefined if the filter leaves none
export function pickWeighted(entries: readonly GeneratorEntry[], rng: Rng, filter?: EntryFilter): GeneratorEntry | undefined {
  const pool = entries.filter(entry => matchesTags(entry, filter?.tags))
  const total = pool.reduce((sum, entry) => sum + (entry.weight ?? 1), 0)
  if (!pool.length) return undefined
  let cursor = rng() * total
  for (const entry of pool) {
    cursor -= entry.weight ?? 1
    if (cursor < 0) return entry
  }
  return pool[pool.length - 1]
}

// Distinct tags of a list of generators, sorted
export function collectTags(generators: readonly Generator[]): string[] {
  return [...new Set(generators.flatMap(generator => generator.entries.flatMap(entry => entry.tags ?? [])))].sort()
}

// Rolls a field avoiding a repeat of the previous value if there is an alternative; if the filter empties the list, tags are ignored
function pickField(generator: Generator, rng: Rng, tags: readonly string[] | undefined, previous: Text | undefined): GeneratorEntry | undefined {
  let entries = generator.entries.filter(entry => matchesTags(entry, tags))
  if (!entries.length) entries = generator.entries
  const different = previous ? entries.filter(entry => entry.text.en !== previous.en) : entries
  return pickWeighted(different.length ? different : entries, rng)
}

export function rollGenerator(generator: Generator, rng: Rng, tags?: readonly string[], previous?: Text): RecipeResult | undefined {
  const entry = pickField(generator, rng, tags, previous)
  if (!entry) return undefined
  return {
    recipeId: `generator:${generator.id}`,
    title: generator.names,
    fields: [{ id: generator.id, name: generator.names, text: entry.text }],
  }
}

// Rolls the recipe, keeping the locked fields of the previous result and re-rolling the rest
export function rollRecipe(recipe: Recipe, generators: readonly Generator[], options: RollOptions, rng: Rng): RecipeResult {
  const previous = options.previous?.recipeId === recipe.id ? options.previous : undefined
  const fields: FieldResult[] = []
  for (const field of recipe.fields) {
    const before = previous?.fields.find(item => item.id === field.id)
    if (before && options.locked?.includes(field.id)) {
      fields.push({ ...before, name: field.names })
      continue
    }
    const generator = generators.find(item => item.id === field.generatorId)
    const entry = generator && pickField(generator, rng, options.tags, before?.text)
    if (entry) fields.push({ id: field.id, name: field.names, text: entry.text })
  }
  return { recipeId: recipe.id, title: recipe.names, fields }
}

// A saved result is a snapshot of the data at the time of rolling: if a text had no `es` then,
// it would stay in English forever. It is resolved again against the current data by id and English text;
// whatever no longer exists in the data is left as is
export function refreshResult(result: RecipeResult, recipes: readonly Recipe[], generators: readonly Generator[]): RecipeResult {
  const entryText = (generator: Generator | undefined, text: Text): Text =>
    generator?.entries.find(entry => entry.text.en === text.en)?.text ?? text
  if (result.recipeId.startsWith('generator:')) {
    const generator = generators.find(item => `generator:${item.id}` === result.recipeId)
    if (!generator) return result
    return {
      ...result,
      title: generator.names,
      fields: result.fields.map(field => ({ ...field, name: generator.names, text: entryText(generator, field.text) })),
    }
  }
  const recipe = recipes.find(item => item.id === result.recipeId)
  if (!recipe) return result
  return {
    ...result,
    title: recipe.names,
    fields: result.fields.map((field) => {
      const def = recipe.fields.find(item => item.id === field.id)
      return def ? { ...field, name: def.names, text: entryText(generators.find(item => item.id === def.generatorId), field.text) } : field
    }),
  }
}

// Plain text in the current language: title and one "Field: value" line per field
export function formatResult(result: RecipeResult, locale: string): string {
  const lines = result.fields.map(field => `${localize(field.name, locale)}: ${localize(field.text, locale)}`)
  return [localize(result.title, locale), ...lines].join('\n')
}
