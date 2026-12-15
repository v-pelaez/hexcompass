import { z } from 'zod'

export const LIBRARY_LIMITS = {
  creatures: 200,
  parties: 20,
  characters: 100,
  noteLength: 200,
  nameLength: 60,
  crLength: 8,
  maxXp: 10_000_000,
  tags: 10,
  tagLength: 30,
  partyCharacters: 12,
  classNameLength: 40,
  minLevel: 1,
  maxLevel: 30,
} as const

export const CREATURE_MODES = ['cr', 'xp'] as const

const idSchema = z.string().min(1)
// Trimmed first, so a name or tag made only of spaces counts as empty
const nameSchema = z.string().trim().min(1).max(LIBRARY_LIMITS.nameLength)

// List with bounded length whose items cannot share an id
function uniqueIdList<T extends z.ZodType<{ id: string }>>(item: T, max: number, min = 0) {
  return z.array(item).min(min).max(max).superRefine((items, context) => {
    const seen = new Set<string>()
    items.forEach(({ id }, index) => {
      if (seen.has(id)) context.addIssue({ code: 'custom', message: `Duplicate id "${id}"`, path: [index, 'id'] })
      seen.add(id)
    })
  })
}

// `mode` says which value counts; the other one may be kept, so switching modes does not lose it
export const libraryCreatureSchema = z.object({
  id: idSchema,
  name: nameSchema,
  mode: z.enum(CREATURE_MODES),
  cr: z.string().min(1).max(LIBRARY_LIMITS.crLength).optional(),
  xp: z.number().min(0).max(LIBRARY_LIMITS.maxXp).optional(),
  tags: z.array(z.string().trim().min(1).max(LIBRARY_LIMITS.tagLength)).max(LIBRARY_LIMITS.tags),
}).superRefine((creature, context) => {
  if (creature[creature.mode] === undefined) {
    context.addIssue({ code: 'custom', message: `${creature.mode} is required when mode is "${creature.mode}"`, path: [creature.mode] })
  }
})

export const libraryCharacterSchema = z.object({
  id: idSchema,
  name: z.string().max(LIBRARY_LIMITS.nameLength).optional(),
  className: z.string().max(LIBRARY_LIMITS.classNameLength).optional(),
  level: z.number().int().min(LIBRARY_LIMITS.minLevel).max(LIBRARY_LIMITS.maxLevel),
})

// A character saved on its own, not tied to any party
export const savedCharacterSchema = z.object({
  id: idSchema,
  name: nameSchema,
  level: libraryCharacterSchema.shape.level,
  note: z.string().trim().max(LIBRARY_LIMITS.noteLength).optional(),
})

export const libraryPartySchema = z.object({
  id: idSchema,
  name: nameSchema,
  characters: uniqueIdList(libraryCharacterSchema, LIBRARY_LIMITS.partyCharacters, 1),
})

export const librarySchema = z.object({
  creatures: uniqueIdList(libraryCreatureSchema, LIBRARY_LIMITS.creatures),
  parties: uniqueIdList(libraryPartySchema, LIBRARY_LIMITS.parties),
  // Libraries saved before characters existed have no list: they load with an empty one
  characters: uniqueIdList(savedCharacterSchema, LIBRARY_LIMITS.characters).default([]),
})

export type CreatureMode = (typeof CREATURE_MODES)[number]
export type LibraryCreature = z.infer<typeof libraryCreatureSchema>
export type LibraryCharacter = z.infer<typeof libraryCharacterSchema>
export type SavedCharacter = z.infer<typeof savedCharacterSchema>
export type LibraryParty = z.infer<typeof libraryPartySchema>
export type Library = z.infer<typeof librarySchema>
