<script setup lang="ts">
import { collectTags, formatResult, localize, rollGenerator, rollRecipe } from '~~/core/generators'
import { GENERATOR_CATEGORIES } from '~~/types'
import { generators, recipes } from '~/utils/generatorData'
import { defaultGeneratorsState, generatorsStateSchema } from './generatorsState'

const { t, locale } = useI18n()
const state = useToolState('tableGenerators', undefined, {
  defaults: defaultGeneratorsState,
  schema: generatorsStateSchema,
  label: t('generators.stateLabel'),
})
const data = state.data

const copied = ref(false)
let copiedTimer: ReturnType<typeof setTimeout> | undefined
onBeforeUnmount(() => clearTimeout(copiedTimer))

const inCategory = <T extends { category: string }>(items: readonly T[]) =>
  items.filter(item => !data.value.category || item.category === data.value.category)

const visibleRecipes = computed(() => inCategory(recipes))
const visibleGenerators = computed(() => inCategory(generators))
const recipe = computed(() => visibleRecipes.value.find(item => item.id === data.value.recipeId) ?? visibleRecipes.value[0])
const generator = computed(() => visibleGenerators.value.find(item => item.id === data.value.generatorId) ?? visibleGenerators.value[0])
const allTags = computed(() => collectTags(generators))
const result = computed(() => data.value.result?.recipeId === recipe.value?.id ? data.value.result : null)

const name = (names: { en: string, es?: string }) => localize(names, locale.value)
const categoryLabel = (category: string) => t(`generators.categories.${category}`)

function changeCategory(event: Event) {
  data.value.category = (event.target as HTMLSelectElement).value as typeof data.value.category
  data.value.locked = []
}

function changeRecipe(event: Event) {
  data.value.recipeId = (event.target as HTMLSelectElement).value
  data.value.locked = []
  data.value.result = null
}

function toggle(list: string[], value: string) {
  return list.includes(value) ? list.filter(item => item !== value) : [...list, value]
}

function roll() {
  if (!recipe.value) return
  data.value.recipeId = recipe.value.id
  data.value.result = rollRecipe(recipe.value, generators, {
    locked: data.value.locked,
    previous: result.value ?? undefined,
    tags: data.value.tags,
  }, Math.random)
}

function rollSingle() {
  if (!generator.value) return
  data.value.generatorId = generator.value.id
  const previous = data.value.single?.recipeId === `generator:${generator.value.id}` ? data.value.single.fields[0]?.text : undefined
  data.value.single = rollGenerator(generator.value, Math.random, data.value.tags, previous) ?? null
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    copied.value = true
    clearTimeout(copiedTimer)
    copiedTimer = setTimeout(() => { copied.value = false }, 2000)
  } catch {
    copied.value = false
  }
}

const copyResult = () => result.value && copy(formatResult(result.value, locale.value))
const copySingle = () => data.value.single && copy(formatResult(data.value.single, locale.value))

const buttonClass = 'flex min-h-11 items-center justify-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'
const primaryClass = 'flex min-h-11 items-center justify-center rounded-lg bg-accent px-5 font-medium text-bg'
const selectClass = 'min-h-11 w-full rounded-lg border border-line bg-raised px-3'

defineExpose({ roll, rollSingle })
</script>

<template>
  <ToolPage
    :title="t('tools.tableGenerators.name')"
    :lead="t('tools.tableGenerators.description')"
    audience-key="nav.gms"
    :import-error="state.importError.value"
    :reset-label="t('generators.stateLabel')"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <div data-testid="result-card">
        <h2 class="mb-2 font-semibold">{{ t('generators.result') }}</h2>
        <div aria-live="polite">
          <template v-if="result">
            <p class="mb-2 text-sm text-muted">{{ name(result.title) }}</p>
            <ul class="space-y-2">
              <li v-for="field in result.fields" :key="field.id" class="flex items-start gap-2" data-testid="field-row">
                <button
                  type="button"
                  class="flex size-11 shrink-0 items-center justify-center rounded-lg border border-line"
                  :class="data.locked.includes(field.id) ? 'bg-accent text-bg' : 'bg-raised'"
                  :aria-pressed="data.locked.includes(field.id)"
                  :aria-label="t('generators.lock', { field: name(field.name) })"
                  :data-testid="`lock-${field.id}`"
                  @click="data.locked = toggle(data.locked, field.id)"
                >
                  <svg viewBox="0 0 20 20" class="size-4" aria-hidden="true"><path d="M6 9V6a4 4 0 0 1 8 0v3M4 9h12v8H4z" fill="none" stroke="currentColor" stroke-width="2" /></svg>
                </button>
                <div class="min-w-0">
                  <div class="text-sm text-muted">{{ name(field.name) }}</div>
                  <div class="break-words font-semibold" data-testid="field-value">{{ name(field.text) }}</div>
                </div>
              </li>
            </ul>
          </template>
          <p v-else class="text-muted">{{ t('generators.empty') }}</p>
        </div>
        <div class="mt-4 flex flex-wrap gap-2">
          <button type="button" :class="primaryClass" data-testid="roll" @click="roll">{{ t('generators.roll') }}</button>
          <button type="button" :class="buttonClass" :disabled="!result" data-testid="copy" @click="copyResult">{{ t('generators.copy') }}</button>
        </div>
        <p role="status" class="mt-2 min-h-5 text-sm text-muted" data-testid="copied"><template v-if="copied">{{ t('generators.copied') }}</template></p>
      </div>
    </template>

    <div class="grid gap-4 sm:grid-cols-2">
      <div>
        <label for="gen-category" class="mb-1 block text-sm text-muted">{{ t('generators.category') }}</label>
        <select id="gen-category" :value="data.category" :class="selectClass" data-testid="category" @change="changeCategory">
          <option value="">{{ t('generators.allCategories') }}</option>
          <option v-for="category in GENERATOR_CATEGORIES" :key="category" :value="category">{{ categoryLabel(category) }}</option>
        </select>
      </div>
      <div>
        <label for="gen-recipe" class="mb-1 block text-sm text-muted">{{ t('generators.recipe') }}</label>
        <select id="gen-recipe" :value="recipe?.id" :class="selectClass" :disabled="!visibleRecipes.length" data-testid="recipe" @change="changeRecipe">
          <option v-for="item in visibleRecipes" :key="item.id" :value="item.id">{{ name(item.names) }}</option>
        </select>
      </div>
    </div>
    <p v-if="!visibleRecipes.length" class="mt-2 text-sm text-muted">{{ t('generators.noRecipes') }}</p>

    <fieldset v-if="allTags.length" class="mt-6">
      <legend class="mb-2 font-semibold">{{ t('generators.tags') }}</legend>
      <p class="mb-2 text-sm text-muted">{{ t('generators.tagsHelp') }}</p>
      <div class="flex flex-wrap gap-2">
        <label
          v-for="tag in allTags"
          :key="tag"
          class="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm"
          :class="data.tags.includes(tag) ? 'bg-accent text-bg' : 'bg-raised'"
        >
          <input type="checkbox" class="sr-only" :checked="data.tags.includes(tag)" :data-testid="`tag-${tag}`" @change="data.tags = toggle(data.tags, tag)">
          {{ tag }}
        </label>
      </div>
    </fieldset>

    <section class="mt-6" aria-labelledby="gen-single-title">
      <h2 id="gen-single-title" class="mb-2 font-semibold">{{ t('generators.single') }}</h2>
      <div class="flex flex-wrap items-end gap-2">
        <div class="min-w-0 flex-1">
          <label for="gen-list" class="mb-1 block text-sm text-muted">{{ t('generators.list') }}</label>
          <select
            id="gen-list"
            :value="generator?.id"
            :class="selectClass"
            :disabled="!visibleGenerators.length"
            data-testid="list"
            @change="data.generatorId = ($event.target as HTMLSelectElement).value"
          >
            <option v-for="item in visibleGenerators" :key="item.id" :value="item.id">{{ name(item.names) }}</option>
          </select>
        </div>
        <button type="button" :class="primaryClass" :disabled="!generator" data-testid="roll-single" @click="rollSingle">{{ t('generators.rollList') }}</button>
        <button type="button" :class="buttonClass" :disabled="!data.single" data-testid="copy-single" @click="copySingle">{{ t('generators.copy') }}</button>
      </div>
      <p v-if="data.single" class="mt-3 rounded-lg border border-line bg-raised px-3 py-2 font-semibold" aria-live="polite" data-testid="single-value">{{ name(data.single.fields[0]!.text) }}</p>
    </section>
  </ToolPage>
</template>
