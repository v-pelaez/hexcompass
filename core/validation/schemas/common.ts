import { z } from 'zod'
import { DISTANCE_UNITS, GENERATOR_CATEGORIES, type LocalizedText } from '../../../types/index.ts'

export const distanceUnitSchema = z.enum(DISTANCE_UNITS)
export const generatorCategorySchema = z.enum(GENERATOR_CATEGORIES)

export const localizedTextSchema = z.object({
  en: z.string().min(1),
  es: z.string().min(1).optional(),
}) satisfies z.ZodType<LocalizedText>

// Ruta relativa al esquema JSON que declara cada archivo de datos
export const schemaRefSchema = z.string().optional()

// Identificador estable en minúsculas con guiones
export const idSchema = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
