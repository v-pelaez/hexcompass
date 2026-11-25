import { z } from 'zod'
import { idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'

export const conditionSchema = z.object({
  id: idSchema,
  names: localizedTextSchema,
  description: localizedTextSchema.optional(),
})

// Conjunto de condiciones de un sistema (p. ej. las del SRD 5.1)
export const conditionSetSchema = z.object({
  $schema: schemaRefSchema,
  id: idSchema,
  names: localizedTextSchema,
  conditions: z.array(conditionSchema).min(1),
})

export type Condition = z.infer<typeof conditionSchema>
export type ConditionSet = z.infer<typeof conditionSetSchema>
