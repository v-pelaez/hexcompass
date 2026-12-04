<script setup lang="ts">
import { collectTags, formatResult, localize, refreshResult, rollGenerator, rollRecipe } from '~~/core/generators'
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
// La pestaña "Una lista" no tiene selector de categoría, así que muestra todas las listas
const visibleGenerators = computed(() => generators)
const recipe = computed(() => visibleRecipes.value.find(item => item.id === data.value.recipeId) ?? visibleRecipes.value[0])
const generator = computed(() => visibleGenerators.value.find(item => item.id === data.value.generatorId) ?? visibleGenerators.value[0])
const allTags = computed(() => collectTags(generators))
const result = computed(() => {
  const stored = data.value.result
  return stored && stored.recipeId === recipe.value?.id ? refreshResult(stored, recipes, generators) : null
})
const single = computed(() => data.value.single ? refreshResult(data.value.single, recipes, generators) : null)

const name = (names: { en: string, es?: string }) => localize(names, locale.value)
const categoryLabel = (category: string) => t(`generators.categories.${category}`)
const tagLabel = (tag: string) => t(`generators.tagNames.${tag}`)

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

const modes = ['recipe', 'list'] as const
const mode = computed(() => data.value.mode)
// Flechas izquierda y derecha mueven la selección entre pestañas, como en un tablist estándar
function onTabKey(event: KeyboardEvent) {
  const delta = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
  if (!delta) return
  event.preventDefault()
  const next = modes[(modes.indexOf(mode.value) + delta + modes.length) % modes.length]!
  data.value.mode = next
  void nextTick(() => document.getElementById(`gen-tab-${next}`)?.focus())
}
const recipeFieldNames = computed(() => (recipe.value?.fields ?? []).map(field => name(field.names)).join(', '))

const copyResult = () => result.value && copy(formatResult(result.value, locale.value))
const copySingle = () => single.value && copy(formatResult(single.value, locale.value))

const buttonClass = 'flex gap-2 min-h-11 items-center justify-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'
const primaryClass = 'flex gap-2 min-h-11 items-center justify-center rounded-lg bg-accent px-5 font-medium text-on-accent'
const selectClass = 'min-h-11 w-full rounded-lg border border-line bg-raised px-3'

defineExpose({ roll, rollSingle })
</script>

<template>
  <ToolPage
    :title="t('tools.tableGenerators.name')"
    :lead="t('tools.tableGenerators.description')"
    audience-key="nav.gms"
    tool-id="tableGenerators"
    :import-error="state.importError.value"
    :reset-label="t('generators.stateLabel')"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <div data-testid="result-card">
        <h2 class="mb-2 font-semibold flex items-center gap-2"><AppIcon name="sparkles" :size="18" class="shrink-0 text-accent-ink" />{{ t('generators.result') }}</h2>
        <div aria-live="polite">
          <template v-if="mode === 'recipe' && result">
            <p class="mb-2 text-sm text-muted">{{ name(result.title) }}</p>
            <ul class="space-y-2">
              <li v-for="field in result.fields" :key="field.id" class="flex items-start gap-2" data-testid="field-row">
                <span class="group relative shrink-0">
                  <button
                    type="button"
                    class="flex size-11 items-center justify-center rounded-lg border border-line"
                    :class="data.locked.includes(field.id) ? 'bg-accent text-on-accent' : 'bg-raised'"
                    :aria-pressed="data.locked.includes(field.id)"
                    :aria-label="t('generators.lock', { field: name(field.name) })"
                    :data-testid="`lock-${field.id}`"
                    @click="data.locked = toggle(data.locked, field.id)"
                  >
                    <AppIcon :name="data.locked.includes(field.id) ? 'lock' : 'lock-open'" :size="16" />
                  </button>
                  <span role="tooltip" class="pointer-events-none absolute left-full top-1/2 z-10 ml-2 hidden -translate-y-1/2 whitespace-nowrap rounded-lg bg-fg px-2 py-1 text-xs text-bg group-hover:block group-focus-within:block" data-testid="lock-tip">{{ t('generators.lockTip') }}</span>
                </span>
                <div class="min-w-0">
                  <div class="text-sm text-muted">{{ name(field.name) }}</div>
                  <div class="break-words font-semibold" data-testid="field-value">{{ name(field.text) }}</div>
                </div>
              </li>
            </ul>
            <p class="mt-3 flex items-center gap-1.5 text-sm text-muted"><AppIcon name="lock" :size="14" class="shrink-0" />{{ t('generators.lockHelp') }}</p>
          </template>
          <p v-else-if="mode === 'list' && single" class="rounded-lg border border-line bg-raised px-3 py-2 font-semibold" data-testid="single-value">{{ name(single.fields[0]!.text) }}</p>
          <div v-else class="text-muted" data-testid="empty-state">
            <p>{{ t('generators.empty') }}</p>
            <p class="mt-2 rounded-lg border border-dashed border-line px-3 py-2 text-sm">
              <template v-if="mode === 'recipe'">{{ t('generators.emptyRecipe', { fields: recipeFieldNames }) }}</template>
              <template v-else>{{ t('generators.emptyList', { list: generator ? name(generator.names) : '' }) }}</template>
            </p>
          </div>
        </div>
        <div v-if="mode === 'recipe'" class="mt-4 flex flex-wrap gap-2">
          <button type="button" :class="buttonClass" :disabled="!recipe" data-testid="roll-again" @click="roll"><AppIcon name="rotate-ccw" :size="18" class="shrink-0" />{{ t('generators.rollAgain') }}</button>
          <button type="button" :class="buttonClass" :disabled="!result" data-testid="copy" @click="copyResult"><AppIcon name="copy" :size="18" class="shrink-0" />{{ t('generators.copy') }}</button>
        </div>
        <div v-else class="mt-4 flex flex-wrap gap-2">
          <button type="button" :class="buttonClass" :disabled="!generator" data-testid="roll-again-single" @click="rollSingle"><AppIcon name="rotate-ccw" :size="18" class="shrink-0" />{{ t('generators.rollAgain') }}</button>
          <button type="button" :class="buttonClass" :disabled="!single" data-testid="copy-single" @click="copySingle"><AppIcon name="copy" :size="18" class="shrink-0" />{{ t('generators.copy') }}</button>
        </div>
        <p role="status" class="mt-2 min-h-5 text-sm text-muted" data-testid="copied"><template v-if="copied">{{ t('generators.copied') }}</template></p>
      </div>
    </template>

    <details class="mb-4 rounded-xl border border-line bg-soft p-3" open data-testid="how-it-works">
      <summary class="flex min-h-11 cursor-pointer items-center gap-2 font-semibold"><AppIcon name="book-open" :size="18" class="shrink-0 text-accent-ink" />{{ t('generators.howTitle') }}</summary>
      <ol class="mt-1 list-decimal space-y-1 pl-5">
        <li>{{ t('generators.howStep1') }}</li>
        <li>{{ t('generators.howStep2') }}</li>
        <li>{{ t('generators.howStep3') }}</li>
      </ol>
      <p class="mt-2 text-sm text-muted">{{ t('generators.howTags') }}</p>
    </details>

    <div role="tablist" :aria-label="t('generators.modeLabel')" class="mb-4 flex gap-1 rounded-xl border border-line bg-panel p-1" data-testid="modes">
      <button
        v-for="item in modes"
        :id="`gen-tab-${item}`"
        :key="item"
        type="button"
        role="tab"
        class="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg px-3 font-semibold"
        :class="mode === item ? 'bg-accent text-on-accent' : 'hover:bg-raised'"
        :aria-selected="mode === item"
        :aria-controls="`gen-panel-${item}`"
        :tabindex="mode === item ? 0 : -1"
        :data-testid="`tab-${item}`"
        @click="data.mode = item"
        @keydown="onTabKey"
      >
        <AppIcon :name="item === 'recipe' ? 'generators' : 'list'" :size="18" class="shrink-0" />{{ t(`generators.mode.${item}`) }}
      </button>
    </div>

    <div v-if="mode === 'recipe'" id="gen-panel-recipe" role="tabpanel" aria-labelledby="gen-tab-recipe" class="space-y-4" data-testid="panel-recipe">
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label for="gen-category" class="mb-1 block text-sm text-muted">{{ t('generators.category') }}</label>
          <select id="gen-category" :value="data.category" :class="selectClass" aria-describedby="gen-category-help" data-testid="category" @change="changeCategory">
            <option value="">{{ t('generators.allCategories') }}</option>
            <option v-for="category in GENERATOR_CATEGORIES" :key="category" :value="category">{{ categoryLabel(category) }}</option>
          </select>
          <p id="gen-category-help" class="mt-1 text-sm text-muted">{{ t('generators.categoryHelp') }}</p>
        </div>
        <div>
          <label for="gen-recipe" class="mb-1 block text-sm text-muted">{{ t('generators.recipe') }}</label>
          <select id="gen-recipe" :value="recipe?.id" :class="selectClass" :disabled="!visibleRecipes.length" aria-describedby="gen-recipe-help" data-testid="recipe" @change="changeRecipe">
            <option v-for="item in visibleRecipes" :key="item.id" :value="item.id">{{ name(item.names) }}</option>
          </select>
          <p id="gen-recipe-help" class="mt-1 text-sm text-muted">{{ t('generators.recipeHelp') }}</p>
        </div>
      </div>
      <p v-if="!visibleRecipes.length" class="text-sm text-muted">{{ t('generators.noRecipes') }}</p>
    </div>

    <div v-else id="gen-panel-list" role="tabpanel" aria-labelledby="gen-tab-list" data-testid="panel-list">
      <label for="gen-list" class="mb-1 block text-sm text-muted">{{ t('generators.list') }}</label>
      <select
        id="gen-list"
        :value="generator?.id"
        :class="selectClass"
        :disabled="!visibleGenerators.length"
        aria-describedby="gen-list-help"
        data-testid="list"
        @change="data.generatorId = ($event.target as HTMLSelectElement).value"
      >
        <option v-for="item in visibleGenerators" :key="item.id" :value="item.id">{{ name(item.names) }}</option>
      </select>
      <p id="gen-list-help" class="mt-1 text-sm text-muted">{{ t('generators.listHelp') }}</p>
    </div>

    <fieldset v-if="allTags.length" class="mt-6">
      <legend class="mb-2 font-semibold flex items-center gap-2"><AppIcon name="tags" :size="18" class="shrink-0 text-accent-ink" />{{ t('generators.tags') }}</legend>
      <p class="mb-2 text-sm text-muted">{{ t('generators.tagsHelp') }}</p>
      <div class="flex flex-wrap gap-2">
        <label
          v-for="tag in allTags"
          :key="tag"
          class="flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-line px-4 text-sm"
          :class="data.tags.includes(tag) ? 'bg-accent text-on-accent' : 'bg-raised'"
        >
          <input type="checkbox" class="sr-only" :checked="data.tags.includes(tag)" :data-testid="`tag-${tag}`" @change="data.tags = toggle(data.tags, tag)">
          {{ tagLabel(tag) }}
        </label>
      </div>
    </fieldset>

    <button v-if="mode === 'recipe'" type="button" :class="[primaryClass, 'mt-6 w-full']" :disabled="!recipe" data-testid="roll" @click="roll"><AppIcon name="generators" :size="18" class="shrink-0" />{{ t('generators.roll') }}</button>
    <button v-else type="button" :class="[primaryClass, 'mt-6 w-full']" :disabled="!generator" data-testid="roll-single" @click="rollSingle"><AppIcon name="generators" :size="18" class="shrink-0" />{{ t('generators.rollList') }}</button>
  </ToolPage>
</template>
