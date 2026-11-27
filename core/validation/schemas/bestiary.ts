import { z } from 'zod'
import { idSchema, localizedTextSchema, schemaRefSchema } from './common.ts'
import { attributionSchema } from './system-profile.ts'

export const CREATURE_TYPES = [
  'aberration',
  'beast',
  'celestial',
  'construct',
  'dragon',
  'elemental',
  'fey',
  'fiend',
  'giant',
  'humanoid',
  'monstrosity',
  'ooze',
  'plant',
  'undead',
] as const

// Creature names need Spanish too, unlike the generic LocalizedText
const requiredNameSchema = localizedTextSchema.extend({ es: z.string().min(1) })

// Challenge rating as text: "0", "1/8", "1/4", "1/2", "1" ... "30"
const crSchema = z.string().regex(/^(?:\d+|\d+\/\d+)$/, 'cr must be a number or a fraction such as "1/4" or "2"')

// Strict objects: an unknown field (for example `xp`) is an error, not silently dropped
export const creatureSchema = z.strictObject({
  id: idSchema,
  name: requiredNameSchema,
  cr: crSchema,
  type: z.enum(CREATURE_TYPES),
})

export const bestiarySchema = z.strictObject({
  $schema: schemaRefSchema,
  id: idSchema,
  // Ids of the system profiles this bestiary serves
  systems: z.array(idSchema).min(1),
  attribution: attributionSchema,
  creatures: z.array(creatureSchema).min(1),
})

export type Creature = z.infer<typeof creatureSchema>
export type Bestiary = z.infer<typeof bestiarySchema>
