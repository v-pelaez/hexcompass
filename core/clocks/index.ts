// Relojes de progreso: lógica pura, sin Vue ni almacenamiento
export const MIN_SEGMENTS = 2
export const MAX_SEGMENTS = 12

export interface Clock {
  id: string
  name: string
  segments: number
  filled: number
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

// Número de segmentos válido: entero entre 2 y 12 (los decimales se truncan)
export function clampSegments(segments: number): number {
  return clamp(Number.isFinite(segments) ? Math.trunc(segments) : MIN_SEGMENTS, MIN_SEGMENTS, MAX_SEGMENTS)
}

export function createClock(id: string, name: string, segments: number): Clock {
  return { id, name, segments: clampSegments(segments), filled: 0 }
}

export function renameClock(clock: Clock, name: string): Clock {
  return { ...clock, name }
}

// Pulsar el segmento n (1..segments) rellena hasta n; pulsar el último relleno lo vacía
export function clickSegment(clock: Clock, n: number): Clock {
  const target = clamp(Math.trunc(n), 1, clock.segments)
  return { ...clock, filled: clock.filled === target ? target - 1 : target }
}

// Suma o resta segmentos rellenos (botones +/-), sin salir de 0..segments
export function stepClock(clock: Clock, delta: number): Clock {
  return { ...clock, filled: clamp(clock.filled + delta, 0, clock.segments) }
}

export function resizeClock(clock: Clock, segments: number): Clock {
  const size = clampSegments(segments)
  return { ...clock, segments: size, filled: clamp(clock.filled, 0, size) }
}

export function isComplete(clock: Clock): boolean {
  return clock.filled >= clock.segments
}

export function moveClock(clocks: readonly Clock[], id: string, direction: -1 | 1): Clock[] {
  const from = clocks.findIndex(clock => clock.id === id)
  const to = from + direction
  if (from < 0 || to < 0 || to >= clocks.length) return [...clocks]
  const next = [...clocks]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved as Clock)
  return next
}

export function deleteClock(clocks: readonly Clock[], id: string): Clock[] {
  return clocks.filter(clock => clock.id !== id)
}
