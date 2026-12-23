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
4. Fill `attribution` (required, see below).
5. Run `npm run validate`.

### Attribution and licenses

Every system profile needs an `attribution`.

A profile written for this project uses this form:

```json
"attribution": { "source": "HexCompass", "license": "CC-BY-4.0" }
```

A profile with third-party rules (any other `source`) also needs a `url` and the attribution `text` in English and Spanish. This is an exception to the language policy above: here Spanish is required.

```json
"attribution": {
  "source": "System Reference Document 5.1",
  "license": "CC-BY-4.0",
  "url": "https://www.dndbeyond.com/srd",
  "text": { "en": "This work includes material from...", "es": "Esta obra incluye material de..." }
}
```

Rules for third-party material:

- Allowed licenses: CC-BY and ORC only. No OGL and no publisher-specific licenses.
- Profiles carry rules (numbers) only: no monsters, places or named characters.
- No trademarks in names.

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

Pricing modifiers for the price calculator live in `data/pricing/`. Open `standard.json` and add an option to a group’s `options` (`id`, `names`, and positive `buyMultiplier` and `sellMultiplier`), or add a whole group: `single` groups pick one option and must name a `default`, `toggle` groups have exactly one option that is on or off. Multipliers are applied by multiplying them, so 1 means no change. A group may set an optional `icon` (a name from `app/utils/icons.ts`, such as `castle`); without one it shows the coin icon. Keep both `en` and `es` names, and run `npm run validate -- --strict`.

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

CI runs the same commands on every pull request of the private Forgejo where the project is developed. It also builds the site image (without publishing it) and checks its contents, see `scripts/verify-site-image.sh`; the workflows are described in `.forgejo/README.md`. The GitHub repository is only a mirror and runs no checks, so run these commands yourself. A pull request opened on GitHub is not merged there, because the next copy would overwrite it: the maintainer applies it at the source.

## Conventions

- Identifiers and file names in English.
- Code comments in English.
- No `any` in TypeScript.
- Keep `site.config.ts` as the only source of the site identity.
