# HexCompass

Free, static and bilingual (English/Spanish) tools for tabletop RPG game masters: generators, calculators and system profiles, driven by open data files that anyone can contribute to.

**Live demo:** [https://vpelaez.com/hexcompass/](https://vpelaez.com/hexcompass/)

![Demo of HexCompass: from the home page, the encounter difficulty calculator for D&D 5e (2024) is opened and goblins are added with the creature search, raising the result from below the lowest difficulty to Low and then High](.github/media/demo.gif)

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

## Contributing

Most contributions are JSON files in `data/`. See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

Code under the MIT License, see [LICENSE](LICENSE). Project data under CC-BY-4.0 and SRD attributions, see [NOTICE](NOTICE). This project is not affiliated with Wizards of the Coast.

## Roadmap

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

The site stays unindexed (`siteConfig.indexable` is `false`) until launch.
