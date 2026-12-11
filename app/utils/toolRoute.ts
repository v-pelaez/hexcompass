// Which planned tool a route path belongs to
import { STANDALONE_TOOLS, TOOLS } from '~~/core/routes/tools'
import { plannedTools, type PlannedTool } from '~/utils/plannedTools'
import { systems } from '~/utils/systems'

// Accepts any system, locale prefix, trailing slash, query and hash; undefined if it is not an available tool
export function toolForPath(path: string): PlannedTool | undefined {
  const segments = (path.split(/[?#]/)[0] ?? '').split('/').filter(Boolean)
  const lang = segments[0] === 'es' ? 'es' : 'en'
  if (lang === 'es') segments.shift()

  // Standalone tools live at `/{slug}`, profile tools at `/{systemId}/{slug}`
  const [first, second, ...rest] = segments
  if (first === undefined || rest.length > 0) return undefined
  const kind = second === undefined ? 'standalone' : 'profile'
  if (kind === 'profile' && !systems.some(system => system.id === first)) return undefined

  const definitions = kind === 'profile' ? TOOLS : STANDALONE_TOOLS
  const toolId = definitions.find(def => def.slugs[lang] === (second ?? first))?.id
  return plannedTools.find(item => item.available && item.target.kind === kind && item.target.toolId === toolId)
}
