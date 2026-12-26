// Single source of truth for the site identity. Nothing else should hardcode these values.
export const siteConfig = {
  brandName: 'HexCompass',
  basePath: '/hexcompass/',
  siteUrl: 'https://vpelaez.com',
  repoUrl: 'https://github.com/v-pelaez/hexcompass',
  discordUrl: 'https://discord.gg/VvvW5kneNz',
  portfolioUrl: 'https://vpelaez.com',
  indexable: true,
  // Umami, self-hosted and cookieless, counting page views of the production build. The id is
  // public. A copy of the site hosted elsewhere must change or remove these
  analytics: {
    scriptUrl: 'https://stats.vpelaez.com/script.js',
    websiteId: '24c0ae78-4ec0-4c53-96f1-1959d1d7e52c',
  },
} as const
