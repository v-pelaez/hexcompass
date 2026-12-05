import { z } from 'zod'
import { DISTANCE_UNITS, GENERATOR_CATEGORIES, type LocalizedText } from '../../../types/index.ts'

export const distanceUnitSchema = z.enum(DISTANCE_UNITS)
export const generatorCategorySchema = z.enum(GENERATOR_CATEGORIES)

export const localizedTextSchema = z.object({
  en: z.string().min(1),
  es: z.string().min(1).optional(),
}) satisfies z.ZodType<LocalizedText>

// Relative path to the JSON schema that each data file declares
export const schemaRefSchema = z.string().optional()

// Stable lowercase identifier with hyphens
export const idSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
