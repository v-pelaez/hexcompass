import { z } from 'zod'
import { distanceUnitSchema, idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'

const scoreKeySchema = z.string().regex(/^\d+$/)

// `source` of the profiles written by this project; any other source is third-party material
export const PROJECT_ATTRIBUTION_SOURCE = 'HexCompass'

export const attributionSchema = z
  .object({
    source: z.string().min(1),
    license: z.string().min(1),
    url: z.url().optional(),
    text: localizedTextSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (value.source === PROJECT_ATTRIBUTION_SOURCE) return
    // Third-party material needs a link and the notice in both languages.
    // The validator prefixes each message with the file name and this path.
    const required = { url: value.url, 'text.en': value.text?.en, 'text.es': value.text?.es }
    for (const [field, found] of Object.entries(required)) {
      if (found !== undefined) continue
      ctx.addIssue({
        code: 'custom',
        path: field.split('.'),
        message: `attribution.${field} is required when attribution.source is not "${PROJECT_ATTRIBUTION_SOURCE}"`,
      })
    }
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
    // The cost table must cover the whole score range
    for (let score = value.minScore; score <= value.maxScore; score++) {
      if (!(String(score) in value.costTable)) {
        ctx.addIssue({ code: 'custom', path: ['costTable'], message: `costTable is missing score ${score}` })
      }
    }
  })

// Union discriminated by `model`; only one member for now
export const pointBuySchema = z.discriminatedUnion('model', [costTablePointBuySchema])

const LEVELS = Array.from({ length: 20 }, (_, i) => String(i + 1))
const CR_KEYS = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))]

const difficultySchema = z.object({ id: idSchema, label: localizedTextSchema })
const xpAmountSchema = z.number().int().min(0)

const xpByCrSchema = z.record(z.string(), xpAmountSchema).superRefine((value, ctx) => {
  for (const cr of CR_KEYS) {
    if (!(cr in value)) ctx.addIssue({ code: 'custom', message: `xpByCr is missing CR ${cr}` })
  }
  for (const key of Object.keys(value)) {
    if (!CR_KEYS.includes(key)) ctx.addIssue({ code: 'custom', message: `xpByCr has unknown CR ${key}` })
  }
})

// Checks levels 1-20, consistent difficulty ids and increasing values
function checkLevelTable(
  field: string,
  table: Record<string, Record<string, number>>,
  difficultyIds: string[],
  ctx: z.RefinementCtx,
): void {
  for (const level of LEVELS) {
    const row = table[level]
    if (!row) {
      ctx.addIssue({ code: 'custom', path: [field], message: `${field} is missing level ${level}` })
      continue
    }
    let previous = -Infinity
    for (const id of difficultyIds) {
      const amount = row[id]
      if (amount === undefined) {
        ctx.addIssue({ code: 'custom', path: [field, level], message: `${field} level ${level} is missing difficulty "${id}"` })
        continue
      }
      if (amount <= previous) {
        ctx.addIssue({ code: 'custom', path: [field, level, id], message: `${field} level ${level}: "${id}" must be greater than the previous difficulty` })
      }
      previous = amount
    }
    for (const id of Object.keys(row)) {
      if (!difficultyIds.includes(id)) {
        ctx.addIssue({ code: 'custom', path: [field, level, id], message: `${field} level ${level} has unknown difficulty "${id}"` })
      }
    }
  }
  for (const level of Object.keys(table)) {
    if (!LEVELS.includes(level)) {
      ctx.addIssue({ code: 'custom', path: [field, level], message: `${field} has unknown level ${level}` })
    }
  }
  // Each difficulty must increase with level
  for (const id of difficultyIds) {
    for (let i = 1; i < LEVELS.length; i++) {
      const prev = table[LEVELS[i - 1]!]?.[id]
      const cur = table[LEVELS[i]!]?.[id]
      if (prev !== undefined && cur !== undefined && cur <= prev) {
        ctx.addIssue({ code: 'custom', path: [field, LEVELS[i]!, id], message: `${field} "${id}" must increase with level (level ${LEVELS[i]})` })
      }
    }
  }
}

const levelTableSchema = z.record(z.string(), z.record(z.string(), xpAmountSchema))

const xpThresholdsMultiplierSchema = z
  .object({
    model: z.literal('xp-thresholds-multiplier'),
    difficulties: z.array(difficultySchema).min(1),
    thresholdsByLevel: levelTableSchema,
    groupMultipliers: z
      .array(
        z.object({
          minEnemies: z.number().int().min(1),
          maxEnemies: z.number().int().min(1).optional(),
          multiplier: z.number().positive(),
        }),
      )
      .min(1),
    // Multiplier ladder and party size adjustment (SRD)
    multiplierLadder: z.array(z.number().positive()).min(2),
    partySizeAdjustment: z.object({
      smallParty: z.object({ fewerThan: z.number().int().min(1), steps: z.number().int() }),
      largeParty: z.object({ atLeast: z.number().int().min(1), steps: z.number().int() }),
    }),
    xpByCr: xpByCrSchema,
  })
  .superRefine((value, ctx) => {
    checkLevelTable('thresholdsByLevel', value.thresholdsByLevel, value.difficulties.map((d) => d.id), ctx)
    const ranges = [...value.groupMultipliers].sort((a, b) => a.minEnemies - b.minEnemies)
    ranges.forEach((range, i) => {
      const last = i === ranges.length - 1
      if (range.maxEnemies !== undefined && range.maxEnemies < range.minEnemies) {
        ctx.addIssue({ code: 'custom', path: ['groupMultipliers'], message: `groupMultipliers range starting at ${range.minEnemies} has maxEnemies < minEnemies` })
      }
      if (i === 0 && range.minEnemies !== 1) {
        ctx.addIssue({ code: 'custom', path: ['groupMultipliers'], message: 'groupMultipliers must start at 1 enemy' })
      }
      if (last && range.maxEnemies !== undefined) {
        ctx.addIssue({ code: 'custom', path: ['groupMultipliers'], message: 'the last groupMultipliers range must be open-ended (no maxEnemies)' })
      }
      const next = ranges[i + 1]
      if (next && (range.maxEnemies === undefined || next.minEnemies !== range.maxEnemies + 1)) {
        ctx.addIssue({ code: 'custom', path: ['groupMultipliers'], message: `groupMultipliers ranges are not contiguous after ${range.maxEnemies ?? range.minEnemies}` })
      }
    })
    const ladder = value.multiplierLadder
    if (ladder.some((m, i) => i > 0 && m <= ladder[i - 1]!)) {
      ctx.addIssue({ code: 'custom', path: ['multiplierLadder'], message: 'multiplierLadder must be strictly increasing' })
    }
    for (const range of value.groupMultipliers) {
      if (!ladder.includes(range.multiplier)) {
        ctx.addIssue({ code: 'custom', path: ['groupMultipliers'], message: `multiplier ${range.multiplier} is not in multiplierLadder` })
      }
    }
  })

const xpBudgetPerCharacterSchema = z
  .object({
    model: z.literal('xp-budget-per-character'),
    difficulties: z.array(difficultySchema).min(1),
    budgetByLevel: levelTableSchema,
    xpByCr: xpByCrSchema,
  })
  .superRefine((value, ctx) => {
    checkLevelTable('budgetByLevel', value.budgetByLevel, value.difficulties.map((d) => d.id), ctx)
  })

// Union discriminated by `model`
export const encounterSchema = z.discriminatedUnion('model', [xpThresholdsMultiplierSchema, xpBudgetPerCharacterSchema], {
  error: (issue) =>
    issue.code === 'invalid_union'
      ? `Unknown encounter model: ${JSON.stringify((issue.input as { model?: unknown } | null)?.model)}`
      : undefined,
})
const paceSchema = z.object({
  // Distance per day in `unit`, with `hoursPerDay` hours of marching
  perDay: z.number().positive(),
  perHour: z.number().positive().optional(),
})

const paceFields = z.object({ slow: paceSchema, normal: paceSchema, fast: paceSchema })

const terrainSchema = z.object({
  id: idSchema,
  name: localizedTextSchema,
  // Speed multiplier: 1 = normal, 0.5 = twice as long
  multiplier: z.number().positive(),
})

const pacePerDaySchema = z
  .object({
    model: z.literal('pace-per-day'),
    unit: distanceUnitSchema,
    paces: paceFields,
    hoursPerDay: z.number().positive().max(24),
    terrains: z.array(terrainSchema).min(2),
    rationsPerCharacterPerDay: z.number().min(0),
    waterPerCharacterPerDay: z.number().min(0).optional(),
  })
  .superRefine((value, ctx) => {
    const seen = new Set<string>()
    for (const terrain of value.terrains) {
      if (seen.has(terrain.id)) {
        ctx.addIssue({ code: 'custom', path: ['terrains'], message: `duplicate terrain id "${terrain.id}"` })
      }
      seen.add(terrain.id)
    }
    const required = { normal: 1, difficult: 0.5 }
    for (const [id, multiplier] of Object.entries(required)) {
      const found = value.terrains.find((t) => t.id === id)
      if (!found) ctx.addIssue({ code: 'custom', path: ['terrains'], message: `terrains must include "${id}"` })
      else if (found.multiplier !== multiplier) {
        ctx.addIssue({ code: 'custom', path: ['terrains'], message: `terrain "${id}" must have multiplier ${multiplier}` })
      }
    }
  })

// Union discriminated by `model`
export const travelSchema = z.discriminatedUnion('model', [pacePerDaySchema], {
  error: (issue) =>
    issue.code === 'invalid_union'
      ? `Unknown travel model: ${JSON.stringify((issue.input as { model?: unknown } | null)?.model)}`
      : undefined,
})

export const systemProfileSchema = z.object({
  $schema: schemaRefSchema,
  id: idSchema,
  names: localizedTextSchema,
  defaultDistanceUnit: distanceUnitSchema,
  attribution: attributionSchema,
  pointBuy: pointBuySchema.optional(),
  encounter: encounterSchema.optional(),
  travel: travelSchema.optional(),
})

export type Attribution = z.infer<typeof attributionSchema>
export type EncounterRules = z.infer<typeof encounterSchema>
export type TravelRules = z.infer<typeof travelSchema>
export type PointBuyRules = z.infer<typeof pointBuySchema>
export type SystemProfile = z.infer<typeof systemProfileSchema>
