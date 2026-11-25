import { z } from 'zod'
import conditionsData from '~~/data/conditions/srd-5e.json'
import type { ConditionSet } from '~~/core/validation/schemas/condition'
import { emptyEncounter, type Encounter } from '~~/core/initiative'

export const conditionSet = conditionsData as ConditionSet

const appliedConditionSchema = z.object({
  ref: z.string().min(1),
  custom: z.boolean(),
  rounds: z.number().int().positive().optional(),
})

const combatantSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  initiative: z.number(),
  hp: z.number().optional(),
  maxHp: z.number().optional(),
  kind: z.enum(['pc', 'npc']),
  conditions: z.array(appliedConditionSchema),
})

export const initiativeStateSchema = z.object({
  combatants: z.array(combatantSchema),
  round: z.number().int().min(1),
  activeId: z.string().nullable(),
  // Contador para generar identificadores únicos de combatiente
  nextId: z.number().int().min(1),
})

export type InitiativeState = Encounter & { nextId: number }

export const defaultInitiativeState = (): InitiativeState => ({ ...emptyEncounter(), nextId: 1 })

// Número entero a partir de texto; undefined si está vacío o no es un número
export function parseInteger(text: string | number | null | undefined): number | undefined {
  if (text === null || text === undefined) return undefined
  const trimmed = String(text).trim()
  return /^-?\d+$/.test(trimmed) ? Number(trimmed) : undefined
}
