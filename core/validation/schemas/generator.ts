import { z } from 'zod'
import { generatorCategorySchema, idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'

export const generatorEntrySchema = z.object({
  text: localizedTextSchema,
  weight: z.number().positive().optional(),
})

export const generatorSchema = z.object({
  $schema: schemaRefSchema,
  id: idSchema,
  category: generatorCategorySchema,
  names: localizedTextSchema,
  entries: z.array(generatorEntrySchema).min(1),
})

export type GeneratorEntry = z.infer<typeof generatorEntrySchema>
export type Generator = z.infer<typeof generatorSchema>
