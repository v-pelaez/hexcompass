import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { bestiarySchema } from '../core/validation/schemas/bestiary.ts'

const read = (file: string): unknown => JSON.parse(readFileSync(join(process.cwd(), file), 'utf8'))
const bestiary = bestiarySchema.parse(read('data/bestiary/srd-5-1.json'))
const profile = read('data/systems/dnd5e-2014.json') as { attribution: unknown }
const byId = new Map(bestiary.creatures.map((c) => [c.id, c]))

describe('SRD 5.1 bestiary', () => {
  it('serves dnd5e-2014 with the profile attribution', () => {
    expect(bestiary.systems).toEqual(['dnd5e-2014'])
    expect(bestiary.attribution).toEqual(profile.attribution)
  })

  it('has every creature once (total count)', () => {
    expect(bestiary.creatures).toHaveLength(321)
    expect(byId.size).toBe(321)
  })

  it('is sorted by id', () => {
    const ids = bestiary.creatures.map((c) => c.id)
    expect(ids).toEqual([...ids].sort())
  })

  it.each([
    ['goblin', 'Goblin', 'Goblin', '1/4', 'humanoid'],
    ['adult-red-dragon', 'Adult Red Dragon', 'Dragón rojo adulto', '17', 'dragon'],
    ['lich', 'Lich', 'Lich', '21', 'undead'],
    ['tarrasque', 'Tarrasque', 'Tarrasca', '30', 'monstrosity'],
    ['swarm-of-bats', 'Swarm of Bats', 'Enjambre de murciélagos', '1/4', 'beast'],
  ])('has %s with name, cr and type', (id, en, es, cr, type) => {
    expect(byId.get(id)).toEqual({ id, name: { en, es }, cr, type })
  })
})

const bestiary52 = bestiarySchema.parse(read('data/bestiary/srd-5-2.json'))
const profile52 = read('data/systems/dnd5e-2024.json') as { attribution: unknown }
const byId52 = new Map(bestiary52.creatures.map((c) => [c.id, c]))

describe('SRD 5.2 bestiary', () => {
  it('serves dnd5e-2024 with the profile attribution', () => {
    expect(bestiary52.systems).toEqual(['dnd5e-2024'])
    expect(bestiary52.attribution).toEqual(profile52.attribution)
  })

  it('has every creature once (total count)', () => {
    expect(bestiary52.creatures).toHaveLength(329)
    expect(byId52.size).toBe(329)
  })

  it('is sorted by id', () => {
    const ids = bestiary52.creatures.map((c) => c.id)
    expect(ids).toEqual([...ids].sort())
  })

  it.each([
    ['goblin-warrior', 'Goblin Warrior', 'Goblin guerrero', '1/4', 'fey'],
    ['adult-red-dragon', 'Adult Red Dragon', 'Dragón rojo adulto', '17', 'dragon'],
    ['werewolf', 'Werewolf', 'Hombre lobo', '3', 'monstrosity'],
    ['tarrasque', 'Tarrasque', 'Tarrasca', '30', 'monstrosity'],
    ['swarm-of-piranhas', 'Swarm of Piranhas', 'Enjambre de pirañas', '1', 'beast'],
  ])('has %s with name, cr and type', (id, en, es, cr, type) => {
    expect(byId52.get(id)).toEqual({ id, name: { en, es }, cr, type })
  })

  it('uses the same es name as SRD 5.1 for shared creatures', () => {
    const shared = bestiary.creatures.filter((c) => byId52.has(c.id))
    expect(shared.length).toBeGreaterThan(200)
    for (const c of shared) expect(byId52.get(c.id)?.name.es, c.id).toBe(c.name.es)
  })
})
