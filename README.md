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

## Published image

Every push to `main` that passes the checks publishes the generated site as an image, `ghcr.io/v-pelaez/hexcompass-site:sha-<full commit sha>`. It is built `FROM scratch` and only holds the site under `/site/` (including `version.json` with the commit it was built from); it has no command and is meant to be unpacked, not run. The workflow checks that it has no symlinks, `.env*` files or git metadata before pushing it.

Tags can be moved, so use the digest. The image comes with a build provenance attestation stored in the registry, which names the repository and the commit:

```bash
gh attestation verify oci://ghcr.io/v-pelaez/hexcompass-site@<digest> --repo v-pelaez/hexcompass
```

A package published for the first time is private; the repository owner makes it public in the package settings on GitHub.

## Deployment

CI publishes the image and nothing else: no workflow connects to the server or holds credentials for it. To deploy a commit, the owner creates a signed deploy tag (`deploy-hexcompass-*`) on a commit of `main`. The server fetches the tag, checks its signature, verifies the attestation of the image built from that commit and copies the site from it. The procedure is in the app deploy runbook of `v-pelaez/vps-infra` (`docs/runbooks/app-deploy.md`, section 9).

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
