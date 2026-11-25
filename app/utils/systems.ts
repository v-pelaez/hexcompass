// Perfiles de sistema leídos de data/systems en tiempo de compilación
export interface SystemSummary {
  id: string
  names: { en: string, es?: string }
  attribution?: { source: string, license: string, url: string, text: { en: string, es?: string } }
}

const modules = import.meta.glob<SystemSummary>('~~/data/systems/*.json', { eager: true, import: 'default' })

export const systems: SystemSummary[] = Object.values(modules).sort((a, b) => a.id.localeCompare(b.id))
