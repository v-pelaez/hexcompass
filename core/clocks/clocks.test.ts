import { describe, expect, it } from 'vitest'
import {
  clampSegments, clickSegment, createClock, deleteClock, isComplete, moveClock, renameClock, resizeClock, setNote, setTone, stepAll, stepClock,
  CLOCK_TONES, MAX_NOTE_LENGTH,
} from './index.ts'

const clock = (segments = 6, filled = 0) => ({ ...createClock('a', 'Doom', segments), filled })

describe('segment limits', () => {
  it('clamps to 2-12', () => {
    expect(clampSegments(1)).toBe(2)
    expect(clampSegments(2)).toBe(2)
    expect(clampSegments(12)).toBe(12)
    expect(clampSegments(13)).toBe(12)
    expect(clampSegments(Number.NaN)).toBe(2)
    expect(createClock('x', 'n', 99).segments).toBe(12)
  })
})

describe('tone and note', () => {
  it('defaults to neutral with an empty note', () => {
    expect(createClock('x', 'n', 4)).toMatchObject({ tone: 'neutral', note: '' })
    expect(CLOCK_TONES).toEqual(['neutral', 'threat', 'project'])
  })
  it('accepts options and truncates a long note', () => {
    expect(createClock('x', 'n', 4, { tone: 'threat', note: 'Raid' })).toMatchObject({ tone: 'threat', note: 'Raid' })
    expect(createClock('x', 'n', 4, { note: 'a'.repeat(200) }).note).toHaveLength(MAX_NOTE_LENGTH)
  })
  it('sets tone and note without mutating', () => {
    const original = clock()
    expect(setTone(original, 'project')).toEqual({ ...original, tone: 'project' })
    expect(setNote(original, 'Flood')).toEqual({ ...original, note: 'Flood' })
    expect(setNote(original, 'a'.repeat(200)).note).toBe('a'.repeat(120))
    expect(original).toMatchObject({ tone: 'neutral', note: '' })
  })
})

describe('clickSegment', () => {
  it('fills up to the clicked segment', () => {
    expect(clickSegment(clock(6, 1), 4).filled).toBe(4)
    expect(clickSegment(clock(6, 4), 2).filled).toBe(2)
  })
  it('empties when clicking the last filled one', () => {
    expect(clickSegment(clock(6, 3), 3).filled).toBe(2)
    expect(clickSegment(clock(6, 1), 1).filled).toBe(0)
  })
  it('ignores out-of-range segments by clamping', () => {
    expect(clickSegment(clock(6, 0), 9).filled).toBe(6)
  })
})

describe('stepClock', () => {
  it('stays within 0..segments', () => {
    expect(stepClock(clock(4, 3), 1).filled).toBe(4)
    expect(stepClock(clock(4, 4), 1).filled).toBe(4)
    expect(stepClock(clock(4, 0), -1).filled).toBe(0)
  })
})

describe('resizeClock', () => {
  it('clamps filled when shrinking', () => {
    expect(resizeClock(clock(8, 7), 4)).toMatchObject({ segments: 4, filled: 4 })
  })
  it('keeps filled when growing and clamps size', () => {
    expect(resizeClock(clock(4, 3), 8)).toMatchObject({ segments: 8, filled: 3 })
    expect(resizeClock(clock(4, 3), 40).segments).toBe(12)
    expect(resizeClock(clock(4, 3), 0).segments).toBe(2)
  })
})

describe('list operations', () => {
  const list = [createClock('a', 'A', 4), createClock('b', 'B', 4), createClock('c', 'C', 4)]
  it('reorders and ignores edges', () => {
    expect(moveClock(list, 1, 0).map(c => c.id)).toEqual(['b', 'a', 'c'])
    expect(moveClock(list, 1, 2).map(c => c.id)).toEqual(['a', 'c', 'b'])
    expect(moveClock(list, 0, 2).map(c => c.id)).toEqual(['b', 'c', 'a'])
    expect(moveClock(list, 2, 0).map(c => c.id)).toEqual(['c', 'a', 'b'])
  })
  it('ignores out-of-range or equal positions and does not mutate', () => {
    expect(moveClock(list, 0, -1).map(c => c.id)).toEqual(['a', 'b', 'c'])
    expect(moveClock(list, 2, 3).map(c => c.id)).toEqual(['a', 'b', 'c'])
    expect(moveClock(list, 1, 1).map(c => c.id)).toEqual(['a', 'b', 'c'])
    expect(moveClock(list, 5, 0).map(c => c.id)).toEqual(['a', 'b', 'c'])
    expect(list.map(c => c.id)).toEqual(['a', 'b', 'c'])
  })
  it('steps every clock and leaves full or empty ones alone', () => {
    const mixed = [clock(4, 0), clock(4, 2), clock(4, 4)]
    expect(stepAll(mixed, 1).map(c => c.filled)).toEqual([1, 3, 4])
    expect(stepAll(mixed, -1).map(c => c.filled)).toEqual([0, 1, 3])
    expect(stepAll([], 1)).toEqual([])
    expect(mixed.map(c => c.filled)).toEqual([0, 2, 4])
  })
  it('deletes and renames', () => {
    expect(deleteClock(list, 'b').map(c => c.id)).toEqual(['a', 'c'])
    expect(renameClock(list[0]!, 'X').name).toBe('X')
  })
  it('detects completion', () => {
    expect(isComplete(clock(4, 4))).toBe(true)
    expect(isComplete(clock(4, 3))).toBe(false)
  })
})
