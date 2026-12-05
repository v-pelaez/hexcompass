import type { PricingGroup } from '../validation/schemas/pricing.ts'

export interface QuoteInput {
  base: number
  sellRatio?: number
  step?: number
}

// groupId -> option id (single) or true/false (toggle); if missing, single groups use their default option
export type PricingSelection = Record<string, string | boolean>

export interface BreakdownEntry {
  groupId: string
  optionId: string
  buyMultiplier: number
  sellMultiplier: number
}

export interface Quote {
  buy: number
  sell: number
  breakdown: BreakdownEntry[]
}

function roundToStep(value: number, step: number): number {
  const decimals = Math.max(0, Math.ceil(-Math.log10(step)) + 2)
  return Number((Math.round(value / step) * step).toFixed(decimals))
}

export function quote(input: QuoteInput, groups: readonly PricingGroup[], selection: PricingSelection = {}): Quote {
  const { base, sellRatio = 0.5, step = 0.01 } = input
  if (!Number.isFinite(base) || base < 0) throw new RangeError(`base must be a non-negative finite number, got ${String(base)}`)
  if (!Number.isFinite(sellRatio) || sellRatio <= 0) throw new RangeError(`sellRatio must be a positive finite number, got ${String(sellRatio)}`)
  if (!Number.isFinite(step) || step <= 0) throw new RangeError(`step must be a positive finite number, got ${String(step)}`)

  const known = new Set(groups.map((group) => group.id))
  for (const key of Object.keys(selection)) if (!known.has(key)) throw new RangeError(`Unknown pricing group: ${key}`)

  const breakdown: BreakdownEntry[] = []
  for (const group of groups) {
    const chosen = selection[group.id]
    let optionId: string | undefined
    if (group.kind === 'toggle') {
      if (chosen !== undefined && typeof chosen !== 'boolean') throw new RangeError(`Group ${group.id} is a toggle: use true or false`)
      if (chosen === true) optionId = group.options[0]?.id
    } else {
      if (typeof chosen === 'boolean') throw new RangeError(`Group ${group.id} is a single choice: use an option id`)
      optionId = chosen ?? group.default
    }
    if (optionId === undefined) continue
    const option = group.options.find((candidate) => candidate.id === optionId)
    if (!option) throw new RangeError(`Unknown option "${optionId}" in group ${group.id}`)
    breakdown.push({ groupId: group.id, optionId, buyMultiplier: option.buyMultiplier, sellMultiplier: option.sellMultiplier })
  }

  const buyProduct = breakdown.reduce((acc, entry) => acc * entry.buyMultiplier, 1)
  const sellProduct = breakdown.reduce((acc, entry) => acc * entry.sellMultiplier, 1)
  return {
    buy: roundToStep(base * buyProduct, step),
    sell: roundToStep(base * sellRatio * sellProduct, step),
    breakdown,
  }
}
