import { z } from 'zod'
import type { RollResult } from '~~/core/dice'

export const HISTORY_LIMIT = 20

const termSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('dice'),
    sign: z.union([z.literal(1), z.literal(-1)]),
    count: z.number().int().positive(),
    sides: z.number().int().positive(),
    keep: z.object({ mode: z.enum(['h', 'l']), count: z.number().int().positive() }).optional(),
  }),
  z.object({ kind: z.literal('constant'), sign: z.union([z.literal(1), z.literal(-1)]), value: z.number().int().nonnegative() }),
])

const entrySchema = z.object({
  notation: z.string(),
  total: z.number().int(),
  terms: z.array(z.object({
    term: termSchema,
    dice: z.array(z.object({ value: z.number().int(), kept: z.boolean() })),
    subtotal: z.number().int(),
  })),
})

export const diceStateSchema = z.object({ history: z.array(entrySchema).max(HISTORY_LIMIT) })

export type DiceState = z.infer<typeof diceStateSchema>
export type HistoryEntry = DiceState['history'][number] & RollResult

export const defaultDiceState = (): DiceState => ({ history: [] })
