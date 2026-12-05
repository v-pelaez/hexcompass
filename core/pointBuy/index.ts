import type { PointBuyRules as PointBuySchema } from '../validation/index.ts'

// The `cost-table` member of the schema's point buy type
export type PointBuyRules = Extract<PointBuySchema, { model: 'cost-table' }>
export type Scores = Record<string, number>

// Exhaustiveness guard: a new model is a type error until it is handled
function assertNever(value: never): never {
  throw new Error(`Unhandled model: ${JSON.stringify(value)}`)
}

// Cumulative cost of a score according to the cost table
function costOf(rules: PointBuyRules, score: number): number {
  switch (rules.model) {
    case 'cost-table': {
      const cost = rules.costTable[String(score)]
      if (cost === undefined) throw new RangeError(`No cost for score ${score}`)
      return cost
    }
    default:
      return assertNever(rules.model)
  }
}

// Score of an attribute; if missing, it starts at the minimum
function scoreOf(rules: PointBuyRules, scores: Scores, key: string): number {
  return scores[key] ?? rules.minScore
}

export function initialScores(rules: PointBuyRules): Scores {
  return Object.fromEntries(rules.attributeKeys.map((key) => [key, rules.minScore]))
}

export function getSpent(rules: PointBuyRules, scores: Scores): number {
  return rules.attributeKeys.reduce((total, key) => total + costOf(rules, scoreOf(rules, scores, key)), 0)
}

export function getRemaining(rules: PointBuyRules, scores: Scores): number {
  return rules.budget - getSpent(rules, scores)
}

export function canIncrease(rules: PointBuyRules, scores: Scores, key: string): boolean {
  if (!rules.attributeKeys.includes(key)) return false
  const current = scoreOf(rules, scores, key)
  const next = current + 1
  if (next > rules.maxScore) return false
  return costOf(rules, next) - costOf(rules, current) <= getRemaining(rules, scores)
}

export function canDecrease(rules: PointBuyRules, scores: Scores, key: string): boolean {
  if (!rules.attributeKeys.includes(key)) return false
  return scoreOf(rules, scores, key) > rules.minScore
}

export function getModifier(rules: PointBuyRules, score: number): number {
  const modifier = rules.modifier
  switch (modifier.model) {
    case 'd20-standard':
      return Math.floor((score - 10) / 2)
    case 'table': {
      const value = modifier.table[String(score)]
      if (value === undefined) throw new RangeError(`No modifier for score ${score}`)
      return value
    }
    default:
      return assertNever(modifier)
  }
}
