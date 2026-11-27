import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { z } from 'zod'
import {
  bestiarySchema,
  checkBestiaryRefs,
  checkGeneratorRefs,
  checkRecipeRefs,
  checkIdMatchesFilename,
  checkLocaleKeyParity,
  checkSystemRefs,
  checkUniqueIds,
  computeCoverage,
  flattenKeys,
  formatIssue,
  generatorSchema,
  isRecord,
  presetSchema,
  recipeSchema,
  pricingSchema,
  conditionSetSchema,
  systemProfileSchema,
  type DataDoc,
  type Issue,
} from '../core/validation/index.ts'
import { buildSchemas } from './generate-schemas.ts'

const defaultRoot = join(dirname(fileURLToPath(import.meta.url)), '..')

// Carpeta de data/ -> esquema con el que se valida
const SCHEMA_BY_DIR: Record<string, z.ZodType> = {
  systems: systemProfileSchema,
  generators: generatorSchema,
  presets: presetSchema,
  recipes: recipeSchema,
  pricing: pricingSchema,
  conditions: conditionSetSchema,
  bestiary: bestiarySchema,
}

export interface ValidateOptions {
  root?: string
  strict?: boolean
  checkSchemas?: boolean
}

export interface ValidateResult {
  errors: string[]
  warnings: string[]
  info: string[]
  exitCode: number
}

function describe(value: unknown): string {
  if (value === null) return 'null'
  if (Array.isArray(value)) return 'a list'
  if (typeof value === 'object') return 'an object'
  if (typeof value === 'string') return 'a string'
  if (typeof value === 'number') return 'a number'
  if (typeof value === 'boolean') return 'a boolean'
  return 'nothing'
}

function expectedText(expected: string): string {
  if (expected === 'array') return 'a list'
  if (expected === 'object' || expected === 'record') return 'an object'
  return `a ${expected}`
}

function valueAt(data: unknown, path: readonly PropertyKey[]): unknown {
  let current = data
  for (const key of path) {
    if (Array.isArray(current) && typeof key === 'number') current = current[key]
    else if (isRecord(current) && typeof key === 'string') current = current[key]
    else return undefined
  }
  return current
}

// Convierte una incidencia de Zod en un mensaje legible
function zodIssues(file: string, data: unknown, error: z.ZodError): Issue[] {
  return error.issues.map((issue) => {
    const path = issue.path.length === 0 ? '$' : issue.path.map(String).join('.')
    let message = issue.message
    if (issue.code === 'invalid_type') {
      const actual = valueAt(data, issue.path)
      message = actual === undefined ? 'required field is missing' : `expected ${expectedText(issue.expected)}, got ${describe(actual)}`
    } else if (issue.code === 'unrecognized_keys') {
      message = `unknown field(s): ${issue.keys.join(', ')}`
    }
    return { file, path, message }
  })
}

function collectDocTags(doc: DataDoc): string[] {
  const entries = isRecord(doc.data) && Array.isArray(doc.data.entries) ? doc.data.entries : []
  return entries.flatMap((entry) => (isRecord(entry) && Array.isArray(entry.tags) ? entry.tags.filter((tag): tag is string => typeof tag === 'string') : []))
}

function listJson(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => entry.name)
    .sort()
}

function readJson(root: string, file: string, errors: Issue[]): unknown {
  try {
    return JSON.parse(readFileSync(join(root, file), 'utf8'))
  } catch (e) {
    errors.push({ file, path: '$', message: `invalid JSON: ${e instanceof Error ? e.message : String(e)}` })
    return undefined
  }
}

export function validateData(options: ValidateOptions = {}): ValidateResult {
  const root = options.root ?? defaultRoot
  const issues: Issue[] = []
  const docsByDir: Record<string, DataDoc[]> = {}
  const allDocs: DataDoc[] = []

  // 1. Esquemas Zod por archivo
  for (const [dir, schema] of Object.entries(SCHEMA_BY_DIR)) {
    docsByDir[dir] = []
    const dirPath = join(root, 'data', dir)
    if (!existsSync(dirPath)) continue
    for (const name of listJson(dirPath)) {
      const file = `data/${dir}/${name}`
      const data = readJson(root, file, issues)
      if (data === undefined) continue
      const parsed = schema.safeParse(data)
      if (!parsed.success) issues.push(...zodIssues(file, data, parsed.error))
      // Las comprobaciones cruzadas usan el dato bruto aunque falle el esquema
      docsByDir[dir].push({ file, data })
      allDocs.push({ file, data })
    }
  }

  // Carpetas de data/ sin esquema asociado
  const dataDir = join(root, 'data')
  if (existsSync(dataDir)) {
    for (const entry of readdirSync(dataDir, { withFileTypes: true })) {
      if (entry.isDirectory() && !(entry.name in SCHEMA_BY_DIR)) {
        issues.push({ file: `data/${entry.name}`, path: '$', message: 'no schema is registered for this folder' })
      }
    }
  }

  // 2. Identificadores únicos por tipo
  const idOf = (doc: DataDoc): { file: string; id: string }[] =>
    isRecord(doc.data) && typeof doc.data.id === 'string' ? [{ file: doc.file, id: doc.data.id }] : []
  for (const docs of Object.values(docsByDir)) issues.push(...checkUniqueIds(docs.flatMap(idOf)))

  issues.push(...checkIdMatchesFilename(allDocs))

  // 3. Referencias a sistemas
  const systemIds = (docsByDir.systems ?? []).flatMap(idOf).map((entry) => entry.id)
  issues.push(...checkSystemRefs(systemIds, allDocs))
  const generatorIds = (docsByDir.generators ?? []).flatMap(idOf).map((entry) => entry.id)
  issues.push(...checkGeneratorRefs(generatorIds, docsByDir.presets ?? []))
  issues.push(...checkRecipeRefs(generatorIds, docsByDir.recipes ?? []))
  issues.push(...checkBestiaryRefs(docsByDir.systems ?? [], docsByDir.bestiary ?? []))

  // 4. Traducciones de la interfaz
  const enFile = 'i18n/locales/en.json'
  const esFile = 'i18n/locales/es.json'
  const en = readJson(root, enFile, issues)
  const es = readJson(root, esFile, issues)
  const warnings: string[] = []
  const info: string[] = []
  let belowFull = false
  if (en !== undefined && es !== undefined) {
    issues.push(...checkLocaleKeyParity(en, es, { en: enFile, es: esFile }))
    // Cada etiqueta usada en los generadores necesita su nombre en generators.tagNames.<etiqueta>
    const tags = [...new Set((docsByDir.generators ?? []).flatMap(collectDocTags))].sort()
    const tagKeys = tags.map((tag) => `generators.tagNames.${tag}`)
    const enKeys = flattenKeys(en)
    for (const [index, key] of tagKeys.entries()) {
      if ((enKeys[key] ?? '') === '') {
        issues.push({ file: enFile, path: key, message: `tag "${tags[index]}" is used in data/generators but has no English name` })
      }
    }
    for (const cov of computeCoverage(allDocs, { en, es, files: { en: enFile, es: esFile }, requiredKeys: tagKeys })) {
      info.push(`coverage ${cov.locale}: ${cov.percent.toFixed(1)}% (${cov.translated}/${cov.total})`)
      if (cov.missing.length > 0) {
        belowFull = true
        for (const item of cov.missing) warnings.push(`${item}: missing ${cov.locale} translation`)
      }
    }
  }

  // 5. Esquemas JSON generados al día
  if (options.checkSchemas) {
    for (const [name, content] of Object.entries(buildSchemas())) {
      const file = `schemas/${name}`
      const path = join(root, file)
      // Se normalizan los saltos de línea (autocrlf en Windows)
      const current = existsSync(path) ? readFileSync(path, 'utf8').replaceAll('\r\n', '\n') : undefined
      if (current !== content) {
        issues.push({ file, path: '$', message: 'generated JSON Schema is stale; run "npm run schemas"' })
      }
    }
  }

  const errors = issues.map(formatIssue)
  // En modo estricto, cualquier idioma por debajo del 100 % es un error
  if (options.strict && belowFull) {
    errors.push(...warnings.map((w) => `${w} (strict mode)`))
    warnings.length = 0
  }
  return { errors, warnings, info, exitCode: errors.length > 0 ? 1 : 0 }
}

if (import.meta.main) {
  const args = process.argv.slice(2)
  const result = validateData({ strict: args.includes('--strict'), checkSchemas: args.includes('--check-schemas') })
  for (const line of result.warnings) console.warn(`warning: ${line}`)
  for (const line of result.errors) console.error(`error: ${line}`)
  for (const line of result.info) console.log(line)
  console.log(result.exitCode === 0 ? 'data valid' : `${result.errors.length} error(s)`)
  process.exitCode = result.exitCode
}
