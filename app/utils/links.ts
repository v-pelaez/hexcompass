import { siteConfig } from '~~/site.config'

// Enlaces derivados de site.config.ts
export const contributingUrl = `${siteConfig.repoUrl}/blob/main/CONTRIBUTING.md`
export const portfolioHost = new URL(siteConfig.portfolioUrl).hostname
