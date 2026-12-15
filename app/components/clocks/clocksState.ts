import { z } from 'zod'
import { CLOCK_TONES, MAX_SEGMENTS, MIN_SEGMENTS, truncateNote, type Clock } from '~~/core/clocks'

export const PRESETS = [4, 6, 8] as const

// Imported clocks are normalized: filled never exceeds segments and long notes are cut.
// tone and note have defaults so clocks saved before they existed still load.
export const clockSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  segments: z.number().int().min(MIN_SEGMENTS).max(MAX_SEGMENTS),
  filled: z.number().int().min(0),
  tone: z.enum(CLOCK_TONES).default('neutral'),
  note: z.string().default(''),
}).transform((clock): Clock => ({ ...clock, filled: Math.min(clock.filled, clock.segments), note: truncateNote(clock.note) }))

export const clocksStateSchema = z.object({ clocks: z.array(clockSchema) })

export type ClocksState = z.infer<typeof clocksStateSchema>

export const defaultClocksState = (): ClocksState => ({ clocks: [] })

export function newClockId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

// Path of one clock segment (circular sector) between two angles, in degrees from 12 o'clock
export function segmentPath(index: number, segments: number, radius = 46, center = 50): string {
  const gap = segments > 1 ? 2 : 0
  const size = 360 / segments
  const point = (angle: number) => {
    const rad = ((angle - 90) * Math.PI) / 180
    return `${(center + radius * Math.cos(rad)).toFixed(2)} ${(center + radius * Math.sin(rad)).toFixed(2)}`
  }
  const start = index * size + gap / 2
  const end = (index + 1) * size - gap / 2
  const large = end - start > 180 ? 1 : 0
  return `M ${center} ${center} L ${point(start)} A ${radius} ${radius} 0 ${large} 1 ${point(end)} Z`
}
