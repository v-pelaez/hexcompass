import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { bestiarySchema, conditionSetSchema, generatorSchema, presetSchema, pricingSchema, recipeSchema, systemProfileSchema } from '../core/validation/schemas/index.ts'

// Genera schemas/*.schema.json a partir de los esquemas Zod
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'schemas')

const targets = {
  'system-profile': systemProfileSchema,
  generator: generatorSchema,
  preset: presetSchema,
  recipe: recipeSchema,
  pricing: pricingSchema,
  condition: conditionSetSchema,
  bestiary: bestiarySchema,
} as const

// Devuelve el contenido de cada archivo (nombre -> texto) sin escribir nada
export function buildSchemas(): Record<string, string> {
  const files: Record<string, string> = {}
  for (const [name, schema] of Object.entries(targets)) {
    files[`${name}.schema.json`] = `${JSON.stringify(z.toJSONSchema(schema, { io: 'input' }), null, 2)}\n`
  }
  return files
}

// Solo escribe al ejecutarse directamente, no al importarse desde validate-data
if (import.meta.main) {
  mkdirSync(outDir, { recursive: true })
  for (const [file, content] of Object.entries(buildSchemas())) {
    writeFileSync(join(outDir, file), content)
    console.log(`schemas/${file}`)
  }
}
