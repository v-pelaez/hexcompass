import { describe, expect, it } from 'vitest'
import { migrateStorage, type MigrationStorage } from './migrateStorage'

function memoryStorage(initial: Record<string, string>) {
  const items = new Map(Object.entries(initial))
  const storage: MigrationStorage = {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
  }
  return { storage, contents: () => Object.fromEntries(items) }
}

const fail = () => {
  throw new Error('storage unavailable')
}

describe('migrateStorage', () => {
  it('moves the state of every profile tool to the new ids', () => {
    const { storage, contents } = memoryStorage({
      'tool-state:pointBuy:dnd5e-2014': 'a',
      'tool-state:encounter:dnd5e-2024': 'b',
      'tool-state:travel:dnd5e-2014': 'c',
      'tool-state:pointBuy:agnostic': 'd',
    })
    migrateStorage(storage)
    expect(contents()).toEqual({
      'tool-state:pointBuy:5e-2014': 'a',
      'tool-state:encounter:5e-2024': 'b',
      'tool-state:travel:5e-2014': 'c',
      'tool-state:pointBuy:agnostic': 'd',
    })
  })

  it('does not overwrite state saved under the new id, and drops the old key', () => {
    const { storage, contents } = memoryStorage({ 'tool-state:encounter:dnd5e-2024': 'old', 'tool-state:encounter:5e-2024': 'new' })
    migrateStorage(storage)
    expect(contents()).toEqual({ 'tool-state:encounter:5e-2024': 'new' })
  })

  it('keeps the old key when the new one cannot be written', () => {
    const { storage, contents } = memoryStorage({ 'tool-state:travel:dnd5e-2024': 'a' })
    migrateStorage({ ...storage, setItem: fail })
    expect(contents()).toEqual({ 'tool-state:travel:dnd5e-2024': 'a' })
  })

  it('swallows errors from a storage that throws', () => {
    expect(() => migrateStorage({ getItem: fail, setItem: fail, removeItem: fail })).not.toThrow()
  })
})
