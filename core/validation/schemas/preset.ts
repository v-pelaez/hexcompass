import { z } from 'zod'
import { idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'

// A preset groups a system and the generators enabled with it
export const presetSchema = z.object({
  $schema: schemaRefSchema,
  id: idSchema,
  names: localizedTextSchema,
  description: localizedTextSchema.optional(),
  systemId: idSchema,
  generatorIds: z.array(idSchema),
})

export type Preset = z.infer<typeof presetSchema>
