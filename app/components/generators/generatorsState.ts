import { z } from 'zod'
import { GENERATOR_CATEGORIES } from '~~/types'

const textSchema = z.object({ en: z.string(), es: z.string().optional() })
const resultSchema = z.object({
  recipeId: z.string(),
  title: textSchema,
  fields: z.array(z.object({ id: z.string(), name: textSchema, text: textSchema })),
})

export const generatorsStateSchema = z.object({
  // Pestaña activa; los guardados antiguos no la tienen y abren en la receta
  mode: z.enum(['recipe', 'list']).default('recipe'),
  // '' = todas las categorías
  category: z.union([z.literal(''), z.enum(GENERATOR_CATEGORIES)]),
  recipeId: z.string(),
  generatorId: z.string(),
  tags: z.array(z.string()),
  locked: z.array(z.string()),
  result: resultSchema.nullable(),
  single: resultSchema.nullable(),
})

export type GeneratorsState = z.infer<typeof generatorsStateSchema>

export const defaultGeneratorsState = (): GeneratorsState => ({
  mode: 'recipe',
  category: '',
  recipeId: '',
  generatorId: '',
  tags: [],
  locked: [],
  result: null,
  single: null,
})
