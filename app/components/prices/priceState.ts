import { z } from 'zod'
import pricingData from '~~/data/pricing/standard.json'
import type { PricingFile, PricingGroup } from '~~/core/validation/schemas/pricing'
import type { PricingSelection } from '~~/core/pricing'

export const pricingFile = pricingData as PricingFile

export const STEPS = ['0.01', '0.1', '0.5', '1', '5', '10'] as const

// Los campos numéricos se guardan como texto para poder mostrar el error mientras se escribe
export const priceStateSchema = z.object({
  name: z.string(),
  base: z.string(),
  currency: z.string(),
  sellRatio: z.string(),
  step: z.string(),
  selection: z.record(z.string(), z.union([z.string(), z.boolean()])),
})

export type PriceState = z.infer<typeof priceStateSchema>

export const defaultPriceState = (): PriceState => ({ name: '', base: '100', currency: 'gp', sellRatio: '0.5', step: '0.01', selection: {} })

// Parsea un número decimal; undefined si no es un número válido
export function parseNumber(text: string): number | undefined {
  const trimmed = text.trim().replace(',', '.')
  if (!/^\d*\.?\d+$|^\d+\.$/.test(trimmed)) return undefined
  return Number(trimmed)
}

// Descarta grupos y opciones que ya no existen (p. ej. tras importar un estado antiguo)
export function cleanSelection(selection: PricingSelection, groups: readonly PricingGroup[]): PricingSelection {
  const out: PricingSelection = {}
  for (const group of groups) {
    const chosen = selection[group.id]
    if (group.kind === 'toggle') {
      if (typeof chosen === 'boolean') out[group.id] = chosen
    } else if (typeof chosen === 'string' && group.options.some(option => option.id === chosen)) {
      out[group.id] = chosen
    }
  }
  return out
}
