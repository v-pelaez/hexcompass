// Hand-written primitives; everything else is derived from the Zod schemas (core/validation)

export const SUPPORTED_LOCALES = ['en', 'es'] as const
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number]

export const DISTANCE_UNITS = ['mi', 'km', 'ft', 'm'] as const
export type DistanceUnit = (typeof DISTANCE_UNITS)[number]

export const GENERATOR_CATEGORIES = ['name', 'npc', 'place', 'loot', 'tavern', 'hook', 'other'] as const
export type GeneratorCategory = (typeof GENERATOR_CATEGORIES)[number]

// English required; other languages are optional
export type LocalizedText = { en: string } & Partial<Record<Exclude<SupportedLocale, 'en'>, string>>
