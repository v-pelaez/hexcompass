import { describe, expect, it } from 'vitest'
import { normalize, searchOptions, splitLabel } from './search'

const options = [
  { id: 'a', label: 'Red Dragon' },
  { id: 'b', label: 'Dragón rojo' },
  { id: 'c', label: 'Goblin' },
  { id: 'd', label: 'Dragonfly' },
]

describe('normalize', () => {
  it('quita acentos y pasa a minúsculas', () => {
    expect(normalize('Dragón ÑANDÚ')).toBe('dragon nandu')
  })
})

describe('searchOptions', () => {
  it('ignora mayúsculas y acentos', () => {
    expect(searchOptions(options, 'DRAGON').matches.map(m => m.option.id)).toEqual(['b', 'd', 'a'])
    expect(searchOptions(options, 'dragón').total).toBe(3)
  })

  it('pone primero los que empiezan por la consulta y conserva el orden', () => {
    expect(searchOptions(options, 'dra').matches.map(m => m.option.id)).toEqual(['b', 'd', 'a'])
  })

  it('una consulta vacía devuelve todo', () => {
    expect(searchOptions(options, '  ').total).toBe(4)
  })

  it('recorta la lista pero cuenta el total', () => {
    const result = searchOptions(options, 'o', 2)
    expect(result.matches).toHaveLength(2)
    expect(result.total).toBe(4)
  })

  it('sin coincidencias devuelve vacío', () => {
    expect(searchOptions(options, 'zzz')).toEqual({ matches: [], total: 0 })
  })

  it('el rango cae sobre la etiqueta original con acentos', () => {
    const [match] = searchOptions(options, 'rojo').matches
    expect(splitLabel(match!.option.label, match!.range)).toEqual(['Dragón ', 'rojo', ''])
    const [accent] = searchOptions(options, 'on r').matches
    expect(splitLabel(accent!.option.label, accent!.range)).toEqual(['Drag', 'ón r', 'ojo'])
  })
})
