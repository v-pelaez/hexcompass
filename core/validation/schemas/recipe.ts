import { z } from 'zod'
import { generatorCategorySchema, idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'

// A recipe field is filled by rolling on a generator
export const recipeFieldSchema = z.object({
  id: idSchema,
  names: localizedTextSchema,
  generatorId: idSchema,
})

// A recipe produces a multi-field result (e.g. name + owner + specialty)
export const recipeSchema = z.object({
  $schema: schemaRefSchema,
  id: idSchema,
  names: localizedTextSchema,
  category: generatorCategorySchema,
  fields: z.array(recipeFieldSchema).min(1),
})

export type RecipeField = z.infer<typeof recipeFieldSchema>
export type Recipe = z.infer<typeof recipeSchema>
