import { describe, expect, it } from 'vitest'
import {
  addCombatant, addCondition, applyDamage, applyHeal, emptyEncounter, nextTurn, removeCombatant, removeCondition, sortOrder,
  type Combatant, type Encounter,
} from './index.ts'

const make = (id: string, initiative: number, extra: Partial<Combatant> = {}): Combatant =>
  ({ id, name: id, initiative, kind: 'npc', conditions: [], ...extra })

const build = (...combatants: Combatant[]): Encounter => combatants.reduce(addCombatant, emptyEncounter())
const ids = (list: readonly Combatant[]) => list.map(item => item.id)

describe('sortOrder', () => {
  it('orders by initiative descending', () => {
    expect(ids(sortOrder([make('a', 5), make('b', 20), make('c', 12)]))).toEqual(['b', 'c', 'a'])
  })
  it('keeps insertion order on ties', () => {
    expect(ids(sortOrder([make('a', 10), make('b', 15), make('c', 10), make('d', 15)]))).toEqual(['b', 'd', 'a', 'c'])
  })
  it('does not mutate the input', () => {
    const input = [make('a', 1), make('b', 2)]
    sortOrder(input)
    expect(ids(input)).toEqual(['a', 'b'])
  })
})

describe('nextTurn', () => {
  it('starts on the first combatant in round 1', () => {
    const next = nextTurn(build(make('a', 5), make('b', 20)))
    expect(next.activeId).toBe('b')
    expect(next.round).toBe(1)
  })
  it('advances and increments the round after the last', () => {
    let state = build(make('a', 5), make('b', 20))
    state = nextTurn(nextTurn(state))
    expect(state.activeId).toBe('a')
    expect(state.round).toBe(1)
    state = nextTurn(state)
    expect(state.activeId).toBe('b')
    expect(state.round).toBe(2)
  })
  it('does nothing without combatants', () => {
    expect(nextTurn(emptyEncounter())).toEqual(emptyEncounter())
  })
  it('counts down conditions at the start of the combatant turn and drops expired ones', () => {
    let state = build(
      make('a', 20, { conditions: [{ ref: 'poisoned', custom: false, rounds: 2 }, { ref: 'prone', custom: false }] }),
      make('b', 10, { conditions: [{ ref: 'blessed', custom: true, rounds: 1 }] }),
    )
    state = nextTurn(state) // a starts: poisoned 2 -> 1
    expect(state.combatants[0]!.conditions).toEqual([{ ref: 'poisoned', custom: false, rounds: 1 }, { ref: 'prone', custom: false }])
    expect(state.combatants[1]!.conditions[0]!.rounds).toBe(1)
    state = nextTurn(state) // b starts: blessed 1 -> expires
    expect(state.combatants[1]!.conditions).toEqual([])
    state = nextTurn(state) // a again: poisoned expires, prone stays
    expect(state.combatants[0]!.conditions).toEqual([{ ref: 'prone', custom: false }])
  })
})

describe('removeCombatant', () => {
  it('moves the turn on when the active combatant is removed', () => {
    let state = nextTurn(build(make('a', 20), make('b', 10), make('c', 5)))
    state = removeCombatant(state, 'a')
    expect(state.activeId).toBe('b')
    expect(ids(state.combatants)).toEqual(['b', 'c'])
  })
  it('wraps to the next round when the last active combatant is removed', () => {
    let state = nextTurn(nextTurn(build(make('a', 20), make('b', 10))))
    state = removeCombatant(state, 'b')
    expect(state.activeId).toBe('a')
    expect(state.round).toBe(2)
  })
  it('clears the active turn when the encounter empties', () => {
    const state = removeCombatant(nextTurn(build(make('a', 1))), 'a')
    expect(state.activeId).toBeNull()
  })
})

describe('hit points', () => {
  it('clamps damage at 0 and healing at max', () => {
    const c = make('a', 1, { hp: 10, maxHp: 20 })
    expect(applyDamage(c, 50).hp).toBe(0)
    expect(applyHeal(c, 50).hp).toBe(20)
    expect(applyDamage(c, 3).hp).toBe(7)
    expect(applyHeal(c, 3).hp).toBe(13)
  })
  it('heals without a cap when maxHp is unset and ignores combatants without hp', () => {
    expect(applyHeal(make('a', 1, { hp: 5 }), 5).hp).toBe(10)
    expect(applyDamage(make('a', 1), 5).hp).toBeUndefined()
  })
})

describe('conditions', () => {
  it('adds, replaces and removes', () => {
    let c = addCondition(make('a', 1), { ref: 'prone', custom: false })
    c = addCondition(c, { ref: 'prone', custom: false, rounds: 3 })
    expect(c.conditions).toEqual([{ ref: 'prone', custom: false, rounds: 3 }])
    c = removeCondition(c, 'prone', false)
    expect(c.conditions).toEqual([])
  })
})
