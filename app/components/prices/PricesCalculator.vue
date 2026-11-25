<script setup lang="ts">
import { quote as computeQuote, type PricingSelection, type Quote } from '~~/core/pricing'
import { cleanSelection, defaultPriceState, parseNumber, priceStateSchema, pricingFile, STEPS } from './priceState'

const { t, locale } = useI18n()
const state = useToolState('prices', undefined, {
  defaults: defaultPriceState,
  schema: priceStateSchema,
  label: t('prices.stateLabel'),
})

const groups = pricingFile.groups
const lang = computed(() => (locale.value === 'es' ? 'es' : 'en'))
const data = state.data

const baseValue = computed(() => parseNumber(data.value.base))
const ratioValue = computed(() => {
  const value = parseNumber(data.value.sellRatio)
  return value !== undefined && value > 0 ? value : undefined
})
const stepValue = computed(() => {
  const value = parseNumber(data.value.step)
  return value !== undefined && value > 0 ? value : undefined
})
const baseError = computed(() => (baseValue.value === undefined ? t('prices.errors.base') : ''))
const ratioError = computed(() => (ratioValue.value === undefined ? t('prices.errors.sellRatio') : ''))

const quote = computed<Quote | null>(() => {
  if (baseValue.value === undefined || ratioValue.value === undefined || stepValue.value === undefined) return null
  return computeQuote(
    { base: baseValue.value, sellRatio: ratioValue.value, step: stepValue.value },
    groups,
    cleanSelection(data.value.selection as PricingSelection, groups),
  )
})

const selection = computed(() => cleanSelection(data.value.selection as PricingSelection, groups))
const chosen = (groupId: string, fallback?: string) => (selection.value[groupId] as string | undefined) ?? fallback
function setOption(groupId: string, value: string | boolean) {
  data.value.selection = { ...data.value.selection, [groupId]: value }
}
const name = (names: { en: string, es?: string }) => names[lang.value] ?? names.en

const inputClass = 'min-h-11 w-full rounded-lg border border-line bg-raised px-3'
const optionClass = 'flex min-h-11 items-center gap-2 rounded-lg border border-line bg-raised px-3'
</script>

<template>
  <ToolPage
    :title="t('tools.prices.name')"
    :lead="t('tools.prices.description')"
    audience-key="nav.players"
    :import-error="state.importError.value"
    :reset-label="t('prices.stateLabel')"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <PricesResult :quote="quote" :groups="groups" :currency="data.currency" :name="data.name" />
    </template>

    <form class="space-y-4" novalidate @submit.prevent>
      <div>
        <label for="price-name" class="block text-sm text-muted">{{ t('prices.itemName') }}</label>
        <input id="price-name" v-model="data.name" type="text" autocomplete="off" :class="inputClass" data-testid="name">
      </div>
      <div class="grid gap-4 sm:grid-cols-2">
        <div>
          <label for="price-base" class="block text-sm text-muted">{{ t('prices.base') }}</label>
          <input
            id="price-base"
            v-model="data.base"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            :aria-invalid="baseError ? 'true' : undefined"
            :aria-describedby="baseError ? 'price-base-error' : undefined"
            :class="inputClass"
            data-testid="base"
          >
          <p v-if="baseError" id="price-base-error" role="alert" class="text-sm text-danger" data-testid="base-error">{{ baseError }}</p>
        </div>
        <div>
          <label for="price-currency" class="block text-sm text-muted">{{ t('prices.currency') }}</label>
          <input id="price-currency" v-model="data.currency" type="text" autocomplete="off" :class="inputClass" data-testid="currency">
        </div>
        <div>
          <label for="price-ratio" class="block text-sm text-muted">{{ t('prices.sellRatio') }}</label>
          <input
            id="price-ratio"
            v-model="data.sellRatio"
            type="text"
            inputmode="decimal"
            autocomplete="off"
            :aria-invalid="ratioError ? 'true' : undefined"
            :aria-describedby="ratioError ? 'price-ratio-error' : undefined"
            :class="inputClass"
            data-testid="sell-ratio"
          >
          <p v-if="ratioError" id="price-ratio-error" role="alert" class="text-sm text-danger" data-testid="ratio-error">{{ ratioError }}</p>
        </div>
        <div>
          <label for="price-step" class="block text-sm text-muted">{{ t('prices.step') }}</label>
          <select id="price-step" v-model="data.step" :class="inputClass" data-testid="step">
            <option v-for="step in STEPS" :key="step" :value="step">{{ step }}</option>
          </select>
        </div>
      </div>

      <fieldset v-for="group in groups" :key="group.id" class="space-y-2">
        <legend class="mb-1 font-semibold">{{ name(group.names) }}</legend>
        <label v-if="group.kind === 'toggle'" :class="optionClass">
          <input
            type="checkbox"
            role="switch"
            :checked="selection[group.id] === true"
            :data-testid="`toggle-${group.id}`"
            @change="setOption(group.id, ($event.target as HTMLInputElement).checked)"
          >
          {{ name(group.options[0]!.names) }}
        </label>
        <div v-else class="flex flex-wrap gap-2">
          <label v-for="option in group.options" :key="option.id" :class="optionClass">
            <input
              type="radio"
              :name="`price-${group.id}`"
              :value="option.id"
              :checked="chosen(group.id, group.default) === option.id"
              :data-testid="`option-${group.id}-${option.id}`"
              @change="setOption(group.id, option.id)"
            >
            {{ name(option.names) }}
          </label>
        </div>
      </fieldset>
    </form>
  </ToolPage>
</template>
