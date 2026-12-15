import { siteConfig } from '~~/site.config'
import type { IconName } from './icons'

// Links derived from site.config.ts
export const contributingUrl = `${siteConfig.repoUrl}/blob/main/CONTRIBUTING.md`
export const portfolioHost = new URL(siteConfig.portfolioUrl).hostname

// For every link that leaves the site: bind with v-bind
export const externalLinkAttrs = { target: '_blank', rel: 'noopener noreferrer' } as const

// Icon links of the header. Phones have no room for them there, so the Tools
// drawer lists them instead
export const headerLinks: { href: string, labelKey: string, icon: IconName }[] = [
  { href: siteConfig.repoUrl, labelKey: 'nav.starOnGithub', icon: 'github' },
  { href: siteConfig.discordUrl, labelKey: 'nav.discordFeedback', icon: 'discord' },
]
