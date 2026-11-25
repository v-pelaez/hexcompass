import { z } from 'zod'
import { distanceUnitSchema, idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'

const scoreKeySchema = z.string().regex(/^\d+$/)

export const attributionSchema = z.object({
  source: z.string().min(1),
  license: z.string().min(1),
  url: z.url().optional(),
  text: localizedTextSchema,
})

const costTablePointBuySchema = z
  .object({
    model: z.literal('cost-table'),
    budget: z.number().int().positive(),
    minScore: z.number().int(),
    maxScore: z.number().int(),
    attributeKeys: z.array(z.string().min(1)).min(1),
    costTable: z.record(scoreKeySchema, z.number().int().min(0)),
    modifier: z.discriminatedUnion('model', [
      z.object({ model: z.literal('d20-standard') }),
      z.object({ model: z.literal('table'), table: z.record(scoreKeySchema, z.number().int()) }),
    ]),
  })
  .superRefine((value, ctx) => {
    if (value.minScore > value.maxScore) {
      ctx.addIssue({ code: 'custom', path: ['maxScore'], message: 'maxScore must be >= minScore' })
      return
    }
    // La tabla de costes debe cubrir todo el rango de puntuaciones
    for (let score = value.minScore; score <= value.maxScore; score++) {
      if (!(String(score) in value.costTable)) {
        ctx.addIssue({ code: 'custom', path: ['costTable'], message: `costTable is missing score ${score}` })
      }
    }
  })

// Unión discriminada por `model`; un solo miembro por ahora
export const pointBuySchema = z.discriminatedUnion('model', [costTablePointBuySchema])

// Aún sin miembros: cualquier objeto falla con un error de modelo desconocido
export const encounterSchema = z.never({
  error: (issue) => `Unknown encounter model: ${JSON.stringify((issue.input as { model?: unknown } | null)?.model)}`,
})
export const travelSchema = z.never({
  error: (issue) => `Unknown travel model: ${JSON.stringify((issue.input as { model?: unknown } | null)?.model)}`,
})

export const systemProfileSchema = z.object({
  $schema: schemaRefSchema,
  id: idSchema,
  names: localizedTextSchema,
  defaultDistanceUnit: distanceUnitSchema,
  attribution: attributionSchema.optional(),
  pointBuy: pointBuySchema.optional(),
  encounter: encounterSchema.optional(),
  travel: travelSchema.optional(),
})

export type Attribution = z.infer<typeof attributionSchema>
export type PointBuyRules = z.infer<typeof pointBuySchema>
export type SystemProfile = z.infer<typeof systemProfileSchema>
