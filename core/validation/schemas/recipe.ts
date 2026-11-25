import { z } from 'zod'
import { generatorCategorySchema, idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'

// Un campo de receta se rellena tirando en un generador
export const recipeFieldSchema = z.object({
  id: idSchema,
  names: localizedTextSchema,
  generatorId: idSchema,
})

// Una receta produce un resultado de varios campos (p. ej. nombre + dueño + especialidad)
export const recipeSchema = z.object({
  $schema: schemaRefSchema,
  id: idSchema,
  names: localizedTextSchema,
  category: generatorCategorySchema,
  fields: z.array(recipeFieldSchema).min(1),
})

export type RecipeField = z.infer<typeof recipeFieldSchema>
export type Recipe = z.infer<typeof recipeSchema>
