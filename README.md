# HexCompass

Free, static and bilingual (English/Spanish) tools for tabletop RPG game masters: generators, calculators and system profiles, driven by open data files that anyone can contribute to.

**Live demo:** [https://vpelaez.com/hexcompass/](https://vpelaez.com/hexcompass/)

## Stack

- [Nuxt 4](https://nuxt.com) (static generation) with Vue 3 and TypeScript
- Tailwind CSS 4
- `@nuxtjs/i18n` and `@nuxtjs/color-mode`
- Zod for data validation, Vitest for tests, ESLint

## Getting started

Requires the Node version in `.nvmrc`.

```bash
npm install
npm run dev
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run lint` | ESLint |
| `npm run typecheck` | Type checking |
| `npm test` | Unit tests |
| `npm run check` | Lint, typecheck and tests |
| `npm run validate` | Validates `data/` against the schemas |
| `npm run validate -- --strict` | Also requires complete translations |
| `npm run validate -- --check-schemas` | Checks that `schemas/` is up to date |
| `npm run schemas` | Regenerates the JSON schemas |
| `npm run generate` | Builds the static site |
| `npm run preview` | Previews the generated site |

## Analytics

Production builds load a self-hosted, cookieless [Umami](https://umami.is) script that counts page views; development and tests do not load it. It also receives two custom events, only when the script is there:

- `tool-use`, with the tool id (such as `diceRoller`): the first time the visitor acts in a tool, once per tool and page load. Opening a page, restored data, default values and timers do not count, nor do help buttons, pinning or links.
- `discord-click`: every click on a link to the Discord invite.

No event carries anything the visitor typed or any value from a tool. The script is added once the first navigation, including the language redirect, is over, so a redirected visit counts once. It only sends visits when the page is served from the host of `siteUrl`. If you host your own copy, change or remove `analytics` in `site.config.ts` (and, to remove it, `app/analytics/` and its `$production` entry in `nuxt.config.ts`).

## Source and mirror

The repository is developed on a private Forgejo (a self-hosted Git server). The copy on GitHub is only a mirror: it is overwritten from there, GitHub Actions is turned off and nothing is built or deployed from it.

## Published image

Every push to `main` that passes the checks publishes the generated site as an image in the private registry of that Forgejo (see [.forgejo/README.md](.forgejo/README.md)). It is built `FROM scratch` and only holds the site under `/site/` (including `version.json` with the commit it was built from); it has no command and is meant to be unpacked, not run. The workflow checks that it has no symlinks, `.env*` files or git metadata before pushing it.

## Deployment

No workflow runs commands on the server: the only access CI has is an SFTP upload of files to a drop-off. To deploy a commit, the owner creates a signed deploy tag (`deploy-hexcompass-*`) on a commit of `main`, naming the image by its digest. A workflow copies the tag and that image to a drop-off on the server, which checks the signature before using them.

## Contributing

Most contributions are JSON files in `data/`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Code under the MIT License, see [LICENSE](LICENSE). Project data under CC-BY-4.0 and SRD attributions, see [NOTICE](NOTICE). This project is not affiliated with Wizards of the Coast.

## Roadmap

The home page lists every tool in one compact grid, ordered by category, that can be filtered by audience and by category.

Built so far, all available in English and Spanish:

- Point buy calculator (per system profile)
- Encounter difficulty calculator (per system profile)
- Travel supplies calculator (per system profile)
- Price calculator (prices adjusted by conditions)
- Table generators
- Dice roller
- Initiative and conditions tracker
- Progress clocks
- Scale converter

The site is open to search engines (`siteConfig.indexable` is `true`). Its sitemap is at [/hexcompass/sitemap.xml](https://vpelaez.com/hexcompass/sitemap.xml); since search engines only read `robots.txt` at the root of a domain, the `robots.txt` of `vpelaez.com` is the one that has to announce it.
