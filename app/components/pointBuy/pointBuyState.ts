import { z } from 'zod'
import { pointBuySchema } from '~~/core/validation'
import { initialScores, type PointBuyRules, type Scores } from '~~/core/pointBuy'

// El perfil agnóstico es el modo de reglas propias: se edita y persiste el borrador de reglas
export const CUSTOM_SYSTEM_ID = 'agnostic'
// Máximo de puntuaciones distintas entre mínimo y máximo (evita tablas enormes)
export const MAX_RANGE = 60

// Borrador editable: todo texto para no perder lo que se está escribiendo
const draftSchema = z.object({
  budget: z.string(),
  minScore: z.string(),
  maxScore: z.string(),
  attributeKeys: z.array(z.string()),
  costTable: z.record(z.string(), z.string()),
  modifierModel: z.enum(['d20-standard', 'table']),
  modifierTable: z.record(z.string(), z.string()),
})

export const pointBuyStateSchema = z.object({
  scores: z.record(z.string(), z.number().int()),
  // Solo en modo propio
  rules: draftSchema.optional(),
})

export type RulesDraft = z.infer<typeof draftSchema>
export type PointBuyState = z.infer<typeof pointBuyStateSchema>
export type RulesField = 'budget' | 'minScore' | 'maxScore' | 'attributeKeys' | 'costTable' | 'modifier'
export type RulesErrors = Partial<Record<RulesField, true>>

const FIELDS: readonly RulesField[] = ['budget', 'minScore', 'maxScore', 'attributeKeys', 'costTable', 'modifier']

interface ProfileFile { id: string, pointBuy?: unknown }
const modules = import.meta.glob<ProfileFile>('~~/data/systems/*.json', { eager: true, import: 'default' })

// Perfiles con bloque pointBuy leídos de data/systems
export const pointBuyProfiles: { id: string, rules: PointBuyRules }[] = Object.values(modules)
  .filter((file) => file.pointBuy !== undefined)
  .map((file) => ({ id: file.id, rules: pointBuySchema.parse(file.pointBuy) }))
  .sort((a, b) => a.id.localeCompare(b.id))

export function rulesToDraft(rules: PointBuyRules): RulesDraft {
  const text = (table: Record<string, number>) => Object.fromEntries(Object.entries(table).map(([k, v]) => [k, String(v)]))
  return {
    budget: String(rules.budget),
    minScore: String(rules.minScore),
    maxScore: String(rules.maxScore),
    attributeKeys: [...rules.attributeKeys],
    costTable: text(rules.costTable),
    modifierModel: rules.modifier.model,
    modifierTable: rules.modifier.model === 'table' ? text(rules.modifier.table) : {},
  }
}

export function defaultState(rules: PointBuyRules, custom: boolean): PointBuyState {
  return { scores: initialScores(rules), ...(custom ? { rules: rulesToDraft(rules) } : {}) }
}

const num = (text: string): number => (text.trim() === '' ? Number.NaN : Number(text))

// Puntuaciones del rango del borrador; vacío si el rango no es válido
export function draftRange(draft: RulesDraft): number[] {
  const min = num(draft.minScore)
  const max = num(draft.maxScore)
  if (!Number.isInteger(min) || !Number.isInteger(max) || min > max || max - min > MAX_RANGE) return []
  return Array.from({ length: max - min + 1 }, (_, i) => min + i)
}

// Valida el borrador con el esquema de datos; devuelve las reglas o los campos con error
export function validateDraft(draft: RulesDraft): { rules?: PointBuyRules, errors: RulesErrors } {
  const errors: RulesErrors = {}
  const range = draftRange(draft)
  const min = num(draft.minScore)
  const max = num(draft.maxScore)
  if (Number.isInteger(min) && Number.isInteger(max) && min <= max && range.length === 0) errors.maxScore = true
  const pick = (table: Record<string, string>) => Object.fromEntries(range.map((s) => [String(s), num(table[String(s)] ?? '')]))
  const candidate = {
    model: 'cost-table',
    budget: num(draft.budget),
    minScore: min,
    maxScore: max,
    attributeKeys: draft.attributeKeys,
    costTable: pick(draft.costTable),
    modifier: draft.modifierModel === 'table' ? { model: 'table', table: pick(draft.modifierTable) } : { model: 'd20-standard' },
  }
  const parsed = pointBuySchema.safeParse(candidate)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0]) as RulesField
      errors[FIELDS.includes(field) ? field : 'costTable'] = true
    }
  }
  if (new Set(draft.attributeKeys).size !== draft.attributeKeys.length) errors.attributeKeys = true
  if (Object.keys(errors).length > 0 || !parsed.success) return { errors }
  return { rules: parsed.data, errors }
}

// Puntuaciones ajustadas al rango de las reglas (por si cambian los límites)
export function clampScores(rules: PointBuyRules, scores: Scores): Scores {
  return Object.fromEntries(rules.attributeKeys.map((key) => [
    key,
    Math.min(rules.maxScore, Math.max(rules.minScore, scores[key] ?? rules.minScore)),
  ]))
}
