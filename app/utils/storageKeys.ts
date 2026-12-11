// localStorage key of the dismissed language banner
export const LANGUAGE_BANNER_KEY = 'language-banner-dismissed'

// Key of a tool's persisted state (per system if profile-based)
export function toolStateKey(toolId: string, systemId?: string): string {
  return systemId ? `tool-state:${toolId}:${systemId}` : `tool-state:${toolId}`
}

// Key of the encounter library of a system
export function encounterLibraryKey(systemId: string): string {
  return `library:encounter:${systemId}`
}

// localStorage key of the pinned tools
export const PINNED_TOOLS_KEY = 'pinned-tools'
