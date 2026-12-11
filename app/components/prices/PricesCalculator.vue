<script setup lang="ts">
import { quote as computeQuote, type PricingSelection, type Quote } from '~~/core/pricing'
import { cleanSelection, customGroups, MAX_CUSTOM, defaultPriceState, parseMultiplier, parseNumber, priceStateSchema, pricingFile, STEPS } from './priceState'

const { t, locale } = useI18n()
const state = useToolState('prices', undefined, {
  defaults: defaultPriceState,
  schema: priceStateSchema,
  label: t('prices.stateLabel'),
})

const fileGroups = pricingFile.groups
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

const custom = computed(() => customGroups(data.value.custom, { en: t('prices.custom.group'), es: t('prices.custom.group') }))
// The data file's modifiers plus the custom ones, for the calculation and the breakdown
const groups = computed(() => [...fileGroups, ...custom.value.groups])
const selection = computed(() => cleanSelection(data.value.selection as PricingSelection, fileGroups))

const quote = computed<Quote | null>(() => {
  if (baseValue.value === undefined || ratioValue.value === undefined || stepValue.value === undefined) return null
  return computeQuote(
    { base: baseValue.value, sellRatio: ratioValue.value, step: stepValue.value },
    groups.value,
    { ...selection.value, ...custom.value.selection },
  )
})

function addCustom() {
  if (data.value.custom.length >= MAX_CUSTOM) return
  data.value.custom.push({ id: data.value.nextCustomId++, name: '', buy: '1', sell: '1' })
}
function removeCustom(index: number) {
  data.value.custom.splice(index, 1)
}
const multiplierLabel = (option: { buyMultiplier: number, sellMultiplier: number }) => t('prices.multipliers', { buy: option.buyMultiplier, sell: option.sellMultiplier })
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
    audience-key="audience.both"
    tool-id="prices"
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

    <form novalidate @submit.prevent>
      <HowItWorks tool-id="prices" data-testid="how-it-works">
        <p>{{ t('prices.how') }}</p>
      </HowItWorks>

      <ToolSection :title="t('prices.sections.base')" :step="1">
        <div>
          <label for="price-name" class="block text-sm text-muted">{{ t('prices.itemName') }}</label>
          <input id="price-name" v-model="data.name" type="text" autocomplete="off" :class="inputClass" data-testid="name">
        </div>
        <div class="mt-4 grid gap-4 sm:grid-cols-2">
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
            <p v-if="baseError" id="price-base-error" role="alert" class="text-sm text-danger flex items-start gap-1.5" data-testid="base-error"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ baseError }}</p>
          </div>
          <div>
            <label for="price-currency" class="block text-sm text-muted">{{ t('prices.currency') }}</label>
            <input id="price-currency" v-model="data.currency" type="text" autocomplete="off" :class="inputClass" data-testid="currency">
          </div>
          <div>
            <div class="flex items-center gap-1">
              <label for="price-ratio" class="text-sm text-muted">{{ t('prices.sellRatio') }}</label>
              <HelpTip :label="t('prices.sellRatio')" :text="t('prices.sellRatioTip')" align="start" data-testid="ratio-help" />
            </div>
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
            <p v-if="ratioError" id="price-ratio-error" role="alert" class="text-sm text-danger flex items-start gap-1.5" data-testid="ratio-error"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ ratioError }}</p>
          </div>
          <div>
            <div class="flex items-center gap-1">
              <label for="price-step" class="text-sm text-muted">{{ t('prices.step') }}</label>
              <HelpTip :label="t('prices.step')" :text="t('prices.stepTip')" data-testid="step-help" />
            </div>
            <select id="price-step" v-model="data.step" :class="inputClass" data-testid="rounding-step">
              <option v-for="step in STEPS" :key="step" :value="step">{{ step }}</option>
            </select>
          </div>
        </div>
      </ToolSection>

      <ToolSection :title="t('prices.sections.modifiers')" :step="2">
        <template #help>
          <HelpTip :label="t('prices.stackingTipLabel')" :text="t('prices.stackingTip')" data-testid="stacking-help" />
        </template>
        <div class="space-y-4">
          <fieldset v-for="group in fileGroups" :key="group.id" class="space-y-2" :aria-describedby="group.description ? `price-help-${group.id}` : undefined">
            <legend class="mb-1 font-semibold flex items-center gap-2"><AppIcon name="prices" :size="18" class="shrink-0 text-accent-ink" />{{ name(group.names) }}</legend>
            <p v-if="group.description" :id="`price-help-${group.id}`" class="text-sm text-muted" :data-testid="`help-${group.id}`">{{ name(group.description) }}</p>
            <label v-if="group.kind === 'toggle'" :class="optionClass">
              <input
                type="checkbox"
                role="switch"
                :checked="selection[group.id] === true"
                :data-testid="`toggle-${group.id}`"
                @change="setOption(group.id, ($event.target as HTMLInputElement).checked)"
              >
              {{ name(group.options[0]!.names) }}
              <span class="ml-auto text-sm text-muted">{{ multiplierLabel(group.options[0]!) }}</span>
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
                <span class="text-sm text-muted">{{ multiplierLabel(option) }}</span>
              </label>
            </div>
          </fieldset>
        </div>
      </ToolSection>

      <ToolSection :title="t('prices.custom.title')" :subtitle="t('prices.custom.help')" :step="3">
        <ul class="space-y-2" data-testid="custom-list">
          <li v-for="(item, index) in data.custom" :key="item.id" class="grid gap-2 rounded-xl border border-line bg-raised p-3 sm:grid-cols-[1fr_7rem_7rem_auto]" data-testid="custom-item">
            <div>
              <label :for="`custom-name-${item.id}`" class="block text-sm text-muted">{{ t('prices.custom.name') }}</label>
              <input :id="`custom-name-${item.id}`" v-model="item.name" type="text" autocomplete="off" :class="inputClass" data-testid="custom-name">
            </div>
            <div>
              <label :for="`custom-buy-${item.id}`" class="block text-sm text-muted">{{ t('prices.custom.buy') }}</label>
              <input
                :id="`custom-buy-${item.id}`"
                v-model="item.buy"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                :aria-invalid="parseMultiplier(item.buy) === undefined ? 'true' : undefined"
                :class="inputClass"
                data-testid="custom-buy"
              >
            </div>
            <div>
              <label :for="`custom-sell-${item.id}`" class="block text-sm text-muted">{{ t('prices.custom.sell') }}</label>
              <input
                :id="`custom-sell-${item.id}`"
                v-model="item.sell"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                :aria-invalid="parseMultiplier(item.sell) === undefined ? 'true' : undefined"
                :class="inputClass"
                data-testid="custom-sell"
              >
            </div>
            <button type="button" :class="[optionClass, 'self-end justify-center text-sm font-medium hover:bg-panel']" :aria-label="t('prices.custom.remove', { n: index + 1 })" data-testid="custom-remove" @click="removeCustom(index)"><AppIcon name="trash-2" :size="16" class="shrink-0" />{{ t('prices.custom.removeText') }}</button>
            <p v-if="parseMultiplier(item.buy) === undefined || parseMultiplier(item.sell) === undefined" role="alert" class="text-sm text-danger sm:col-span-4" data-testid="custom-error">{{ t('prices.custom.error') }}</p>
          </li>
        </ul>
        <button type="button" :class="[optionClass, 'mt-2 text-sm font-medium hover:bg-panel']" data-testid="add-custom" :disabled="data.custom.length >= MAX_CUSTOM" @click="addCustom"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('prices.custom.add') }}</button>
      </ToolSection>
    </form>
  </ToolPage>
</template>
