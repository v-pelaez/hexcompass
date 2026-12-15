// Progress clocks: pure logic, without Vue or storage
export const MIN_SEGMENTS = 2
export const MAX_SEGMENTS = 12
export const MAX_NOTE_LENGTH = 120

// What the clock tracks, so the UI can tell dangers from the party's own efforts
export type ClockTone = 'neutral' | 'threat' | 'project'
export const CLOCK_TONES = ['neutral', 'threat', 'project'] as const satisfies readonly ClockTone[]

export interface Clock {
  id: string
  name: string
  segments: number
  filled: number
  tone: ClockTone
  // Optional consequence of the clock completing; empty when there is none
  note: string
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

// Valid number of segments: integer between 2 and 12 (decimals are truncated)
export function clampSegments(segments: number): number {
  return clamp(Number.isFinite(segments) ? Math.trunc(segments) : MIN_SEGMENTS, MIN_SEGMENTS, MAX_SEGMENTS)
}

export function truncateNote(note: string): string {
  return note.slice(0, MAX_NOTE_LENGTH)
}

export function createClock(id: string, name: string, segments: number, options: { tone?: ClockTone, note?: string } = {}): Clock {
  const { tone = 'neutral', note = '' } = options
  return { id, name, segments: clampSegments(segments), filled: 0, tone, note: truncateNote(note) }
}

export function renameClock(clock: Clock, name: string): Clock {
  return { ...clock, name }
}

export function setTone(clock: Clock, tone: ClockTone): Clock {
  return { ...clock, tone }
}

export function setNote(clock: Clock, note: string): Clock {
  return { ...clock, note: truncateNote(note) }
}

// Clicking segment n (1..segments) fills up to n; clicking the last filled one empties it
export function clickSegment(clock: Clock, n: number): Clock {
  const target = clamp(Math.trunc(n), 1, clock.segments)
  return { ...clock, filled: clock.filled === target ? target - 1 : target }
}

// Adds or removes filled segments (+/- buttons), staying within 0..segments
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

// Adds to or subtracts from every clock (advance/rewind all); full or empty ones do not change
export function stepAll(clocks: readonly Clock[], delta: number): Clock[] {
  return clocks.map(clock => stepClock(clock, delta))
}

// Moves the clock at position `from` to `to` (0-based indexes); out of range changes nothing
export function moveClock(clocks: readonly Clock[], from: number, to: number): Clock[] {
  const last = clocks.length - 1
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 || from > last || to < 0 || to > last || from === to) return [...clocks]
  const next = [...clocks]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved as Clock)
  return next
}

export function deleteClock(clocks: readonly Clock[], id: string): Clock[] {
  return clocks.filter(clock => clock.id !== id)
}
