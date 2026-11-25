# Contributing

Thanks for helping out. Most contributions are data files (JSON), so you do not need to know Vue to add a system, a generator entry or a translation.

**Language policy:** English is required for every piece of content. Spanish translations are welcome but optional.

## Setup

```bash
npm install
npm run dev
```

Node version is pinned in `.nvmrc`.

## Add a system profile

1. Copy an existing file in `data/systems/` (for example `agnostic.json`) and rename it to the new system id.
2. Keep the `$schema` line at the top: your editor uses it for autocomplete and inline validation.
3. Change `id` (it must match the file name and be unique), `names` and the rest of the fields.
4. If the system comes from an open license, fill `attribution` with the source, license, url and the attribution text.
5. Run `npm run validate`.

## Add a generator entry

Generators live in `data/generators/`. Open the generator file (for example `tavern-names.json`) and add an object to `entries`:

```json
{ "text": { "en": "The Gilded Flagon", "es": "La Jarra Dorada" } }
```

To create a new generator, copy an existing file, keep its `$schema` line and change `id`, `category` and `names`.

## Add a translation

- User interface texts are in `i18n/locales/` (`en.json` and `es.json`). Both files must have the same keys.
- Content in `data/` uses `LocalizedText`: an object with a required `en` and an optional `es`, like `{ "en": "Tavern", "es": "Taberna" }`.
- To add Spanish to existing content, add the missing `es` keys. `npm run validate -- --strict` fails if any translation is missing.

## Reading validator errors

`npm run validate` prints one line per problem with this format:

```
<file> › <json.path>: <message>
```

For example, `data/systems/agnostic.json › names.en: required field is missing` means the `names.en` field of that file is missing. Open the file, go to the path and fix it. Other useful commands:

- `npm run validate -- --strict`: also fails on missing translations.
- `npm run validate -- --check-schemas`: checks that the files in `schemas/` are up to date. Regenerate them with `npm run schemas`.

## Before opening a pull request

```bash
npm run check
npm run validate
npm run validate -- --check-schemas
npm run generate
```

CI runs the same commands on every pull request.

## Conventions

- Identifiers and file names in English.
- Code comments in Spanish.
- No `any` in TypeScript.
- Keep `site.config.ts` as the only source of the site identity.
