import { z } from 'zod'

const count = z.number().int().min(0).max(99)

export const encounterStateSchema = z.object({
  party: z.array(z.object({ level: z.number().int().min(1).max(30), count })).max(20),
  enemies: z.array(z.object({
    mode: z.enum(['cr', 'xp']),
    cr: z.string().max(8),
    xp: z.number().min(0).max(10_000_000),
    count,
  })).max(40),
})

export type EncounterState = z.infer<typeof encounterStateSchema>
export type EnemyRow = EncounterState['enemies'][number]

export function defaultEncounterState(): EncounterState {
  return { party: [{ level: 1, count: 4 }], enemies: [] }
}

export function newEnemy(): EnemyRow {
  return { mode: 'cr', cr: '1', xp: 100, count: 1 }
}
