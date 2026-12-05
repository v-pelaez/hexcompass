import { describe, expect, it } from 'vitest'
import { evaluateEncounter, type EncounterRules } from '~~/core/encounter'
import profile2014 from '~~/data/systems/5e-2014.json'
import {
  addCreature, addCustom, decrement, defaultEncounterState, encounterStateSchema, increment,
  type EncounterState,
} from './encounterState'

const rules = profile2014.encounter as EncounterRules
const goblin = { id: 'goblin', label: 'Goblin', cr: '1/4' }

describe('encounterState', () => {
  it('parses a legacy state and evaluates the same difficulty', () => {
    const legacy = { party: [{ level: 3, count: 4 }], enemies: [{ mode: 'cr', cr: '2', xp: 100, count: 3 }, { mode: 'xp', cr: '1', xp: 250, count: 2 }] }
    const parsed = encounterStateSchema.parse(legacy)
    expect(parsed).toEqual(legacy)
    const groups = (s: EncounterState) => s.enemies.map(r => r.mode === 'xp' ? { xp: r.xp, count: r.count } : { cr: r.cr, count: r.count })
    expect(evaluateEncounter(rules, parsed.party, groups(parsed)))
      .toEqual(evaluateEncounter(rules, legacy.party, groups(legacy as EncounterState)))
  })

  it('turns saved rows that only have a creature id into plain CR rows', () => {
    const saved = { party: [{ level: 3, count: 4 }], enemies: [{ creatureId: 'goblin', mode: 'cr', cr: '1/4', xp: 0, count: 6 }, { name: 'Ogre', mode: 'cr', cr: '2', xp: 0, count: 1 }] }
    const parsed = encounterStateSchema.parse(saved)
    expect(parsed.enemies).toStrictEqual([{ mode: 'cr', cr: '1/4', xp: 0, count: 6 }, { name: 'Ogre', mode: 'cr', cr: '2', xp: 0, count: 1 }])
  })

  it('keeps picked rows through export/import', () => {
    const state = addCreature(defaultEncounterState(), goblin)
    expect(encounterStateSchema.parse(JSON.parse(JSON.stringify(state)))).toEqual(state)
  })

  it('adding the same creature twice gives one row with count 2', () => {
    const state = addCreature(addCreature(defaultEncounterState(), goblin), goblin)
    expect(state.enemies).toHaveLength(1)
    expect(state.enemies[0]).toMatchObject({ creatureId: 'goblin', name: 'Goblin', mode: 'cr', cr: '1/4', count: 2 })
  })

  it('does not mutate the input state', () => {
    const base = defaultEncounterState()
    addCreature(base, goblin)
    expect(base.enemies).toEqual([])
  })

  it('decrement at count 1 removes the row, otherwise lowers it', () => {
    let state = addCreature(addCreature(defaultEncounterState(), goblin), goblin)
    state = decrement(state, 0)
    expect(state.enemies[0]!.count).toBe(1)
    expect(decrement(state, 0).enemies).toEqual([])
  })

  it('increment respects the schema max', () => {
    let state = addCreature(defaultEncounterState(), goblin)
    state = { ...state, enemies: [{ ...state.enemies[0]!, count: 99 }] }
    expect(increment(state, 0).enemies[0]!.count).toBe(99)
    expect(encounterStateSchema.safeParse(increment(state, 0)).success).toBe(true)
  })

  it('ignores out-of-range indexes', () => {
    const state = addCreature(defaultEncounterState(), goblin)
    expect(increment(state, 5)).toBe(state)
    expect(decrement(state, -1)).toBe(state)
  })

  it('custom rows keep their name through export/import', () => {
    const state = addCustom(defaultEncounterState(), { name: 'Homebrew Ogre', mode: 'xp', xp: 450 })
    const imported = encounterStateSchema.parse(JSON.parse(JSON.stringify(state)))
    expect(imported.enemies[0]).toMatchObject({ name: 'Homebrew Ogre', mode: 'xp', xp: 450, count: 1 })
    expect(imported.enemies[0]!.creatureId).toBeUndefined()
  })

  it('custom names are trimmed and capped at 60 characters', () => {
    const state = addCustom(defaultEncounterState(), { name: `  ${'x'.repeat(80)}`, mode: 'cr', cr: '2' })
    expect(state.enemies[0]!.name).toHaveLength(60)
    expect(encounterStateSchema.safeParse(state).success).toBe(true)
  })
})
