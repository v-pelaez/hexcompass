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

// Key of the open or closed state of a tool's "How it works" card
export function howItWorksKey(toolId: string): string {
  return `how-it-works:${toolId}`
}

// localStorage key of the pinned tools
export const PINNED_TOOLS_KEY = 'pinned-tools'

// localStorage key of the site-wide guide (inline hints) switch
export const GUIDE_KEY = 'guide'
