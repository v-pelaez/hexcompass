import { z } from 'zod'
import { idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'

// Un preset agrupa un sistema y los generadores que se activan con él
export const presetSchema = z.object({
  $schema: schemaRefSchema,
  id: idSchema,
  names: localizedTextSchema,
  description: localizedTextSchema.optional(),
  systemId: idSchema,
  generatorIds: z.array(idSchema),
})

export type Preset = z.infer<typeof presetSchema>
