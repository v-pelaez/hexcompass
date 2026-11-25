// Clave de localStorage de la barra de idioma descartada
export const LANGUAGE_BANNER_KEY = 'language-banner-dismissed'

// Clave del estado persistido de una herramienta (por sistema si es de perfil)
export function toolStateKey(toolId: string, systemId?: string): string {
  return systemId ? `tool-state:${toolId}:${systemId}` : `tool-state:${toolId}`
}
