import type { Generator, Recipe } from '~~/core/validation'

// Listas y recetas leídas de data/ en tiempo de compilación: un archivo nuevo se incluye solo
const generatorModules = import.meta.glob<Generator>('~~/data/generators/*.json', { eager: true, import: 'default' })
const recipeModules = import.meta.glob<Recipe>('~~/data/recipes/*.json', { eager: true, import: 'default' })

export const generators: Generator[] = Object.values(generatorModules).sort((a, b) => a.id.localeCompare(b.id))
export const recipes: Recipe[] = Object.values(recipeModules).sort((a, b) => a.id.localeCompare(b.id))
