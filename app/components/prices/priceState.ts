import { z } from 'zod'
import pricingData from '~~/data/pricing/standard.json'
import type { PricingFile, PricingGroup } from '~~/core/validation/schemas/pricing'
import type { PricingSelection } from '~~/core/pricing'

export const pricingFile = pricingData as PricingFile

// Máximo de modificadores propios; el esquema y la interfaz comparten el límite
export const MAX_CUSTOM = 30

export const STEPS = ['0.01', '0.1', '0.5', '1', '5', '10'] as const

// Los campos numéricos se guardan como texto para poder mostrar el error mientras se escribe
export const priceStateSchema = z.object({
  name: z.string(),
  base: z.string(),
  currency: z.string(),
  sellRatio: z.string(),
  step: z.string(),
  selection: z.record(z.string(), z.union([z.string(), z.boolean()])),
  // Modificadores propios del usuario; los guardados antiguos no los tienen
  custom: z.array(z.object({
    id: z.number().int().nonnegative(),
    name: z.string(),
    buy: z.string(),
    sell: z.string(),
  })).max(MAX_CUSTOM).default([]),
  nextCustomId: z.number().int().nonnegative().default(0),
})

export type PriceState = z.infer<typeof priceStateSchema>

export const defaultPriceState = (): PriceState => ({ name: '', base: '100', currency: 'gp', sellRatio: '0.5', step: '0.01', selection: {}, custom: [], nextCustomId: 0 })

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

// Un multiplicador propio es válido si es un número mayor que cero
export function parseMultiplier(text: string): number | undefined {
  const value = parseNumber(text)
  return value !== undefined && value > 0 ? value : undefined
}

// Convierte los modificadores propios válidos en grupos de tipo interruptor ya activados,
// así el motor de precios los trata igual que los del archivo de datos
export function customGroups(custom: PriceState['custom'], groupName: PricingGroup['names']): { groups: PricingGroup[], selection: PricingSelection } {
  const groups: PricingGroup[] = []
  const selection: PricingSelection = {}
  for (const item of custom) {
    const buy = parseMultiplier(item.buy)
    const sell = parseMultiplier(item.sell)
    if (buy === undefined || sell === undefined) continue
    const id = `custom-${item.id}`
    const label = item.name.trim() || id
    groups.push({
      id,
      names: groupName,
      kind: 'toggle',
      options: [{ id, names: { en: label, es: label }, buyMultiplier: buy, sellMultiplier: sell }],
    })
    selection[id] = true
  }
  return { groups, selection }
}
