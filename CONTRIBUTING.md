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

### Tags

An entry can have optional `tags` (a list of strings) that tools can use as filters: `{ "text": { "en": "The Gilded Flagon" }, "tags": ["upscale"] }`.

## Add a generator list and a recipe

1. Copy `data/generators/tavern-names.json` to a new file, change `id` (same as the file name), `category`, `names` and `entries`.
2. A recipe builds a multi-field result. Copy `data/recipes/tavern.json`; each item in `fields` has an `id`, `names` and the `generatorId` of the generator that fills it.
3. Every `generatorId` must match an existing file in `data/generators/`; recipe ids must be unique.
4. Run `npm run schemas` and `npm run validate -- --strict`.

## Add a pricing modifier

Pricing modifiers for the price calculator live in `data/pricing/`. Open `standard.json` and add an option to a group’s `options` (`id`, `names`, and positive `buyMultiplier` and `sellMultiplier`), or add a whole group: `single` groups pick one option and must name a `default`, `toggle` groups have exactly one option that is on or off. Multipliers are applied by multiplying them, so 1 means no change. Keep both `en` and `es` names, and run `npm run validate -- --strict`.

## Add a creature

Bestiary files live in `data/bestiary/` (one file per source, `id` equal to the file name). Each has `systems` (ids of the system profiles it serves), `attribution` (`source`, `license` such as `CC-BY-4.0`, and `text` in en and es) and `creatures`.

1. Add an object to `creatures` with `id` (kebab-case, unique in the file), `name` (`en` and `es` are both required), `cr` (a string such as `"1/4"` or `"2"`) and `type` (one of aberration, beast, celestial, construct, dragon, elemental, fey, fiend, giant, humanoid, monstrosity, ooze, plant, undead).
2. Do not add XP. It is looked up from the `xpByCr` table of each profile in `systems`, so every `cr` must exist there, and each listed system must have an `encounter` block.
3. Extra fields are rejected. Run `npm run schemas` and `npm run validate -- --strict`.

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
- Code comments in English.
- No `any` in TypeScript.
- Keep `site.config.ts` as the only source of the site identity.
