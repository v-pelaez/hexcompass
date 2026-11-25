// Primitivas escritas a mano; todo lo demás se deriva de los esquemas Zod (core/validation)

export const SUPPORTED_LOCALES = ['en', 'es'] as const
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

export const DISTANCE_UNITS = ['mi', 'km', 'ft', 'm'] as const
export type DistanceUnit = (typeof DISTANCE_UNITS)[number]

export const GENERATOR_CATEGORIES = ['name', 'npc', 'place', 'loot', 'tavern', 'hook', 'other'] as const
export type GeneratorCategory = (typeof GENERATOR_CATEGORIES)[number]

// Inglés obligatorio; el resto de idiomas es opcional
export type LocalizedText = { en: string } & Partial<Record<Exclude<SupportedLocale, 'en'>, string>>
