import { describe, expect, it } from 'vitest'
import { normalize, searchOptions, splitLabel } from './search'

const options = [
  { id: 'a', label: 'Red Dragon' },
  { id: 'b', label: 'Dragón rojo' },
  { id: 'c', label: 'Goblin' },
  { id: 'd', label: 'Dragonfly' },
]

describe('normalize', () => {
  it('removes accents and lowercases', () => {
    expect(normalize('Dragón ÑANDÚ')).toBe('dragon nandu')
  })
})

describe('searchOptions', () => {
  it('ignores case and accents', () => {
    expect(searchOptions(options, 'DRAGON').matches.map(m => m.option.id)).toEqual(['b', 'd', 'a'])
    expect(searchOptions(options, 'dragón').total).toBe(3)
  })

  it('puts options starting with the query first and keeps the order', () => {
    expect(searchOptions(options, 'dra').matches.map(m => m.option.id)).toEqual(['b', 'd', 'a'])
  })

  it('an empty query returns everything', () => {
    expect(searchOptions(options, '  ').total).toBe(4)
  })

  it('trims the list but counts the total', () => {
    const result = searchOptions(options, 'o', 2)
    expect(result.matches).toHaveLength(2)
    expect(result.total).toBe(4)
  })

  it('returns nothing without matches', () => {
    expect(searchOptions(options, 'zzz')).toEqual({ matches: [], total: 0 })
  })

  it('the range falls on the original accented label', () => {
    const [match] = searchOptions(options, 'rojo').matches
    expect(splitLabel(match!.option.label, match!.range)).toEqual(['Dragón ', 'rojo', ''])
    const [accent] = searchOptions(options, 'on r').matches
    expect(splitLabel(accent!.option.label, accent!.range)).toEqual(['Drag', 'ón r', 'ojo'])
  })
})
