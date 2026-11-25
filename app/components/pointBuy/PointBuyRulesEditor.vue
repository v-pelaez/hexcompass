<script setup lang="ts">
import { draftRange, type RulesDraft, type RulesErrors } from './pointBuyState'

const draft = defineModel<RulesDraft>({ required: true })
defineProps<{ errors: RulesErrors }>()
const emit = defineEmits<{ rename: [index: number, key: string], add: [], remove: [index: number] }>()

const { t } = useI18n()
const range = computed(() => draftRange(draft.value))

const inputClass = 'min-h-11 w-full rounded-lg border border-line bg-raised px-3'
const buttonClass = 'flex min-h-11 items-center justify-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <section class="space-y-4" :aria-label="t('pointBuy.rulesTitle')" data-testid="rules-editor">
    <h2 class="text-lg font-semibold">{{ t('pointBuy.rulesTitle') }}</h2>
    <div class="grid gap-4 sm:grid-cols-3">
      <div v-for="field in (['budget', 'minScore', 'maxScore'] as const)" :key="field">
        <label :for="`rules-${field}`" class="block text-sm text-muted">{{ t(`pointBuy.${field}`) }}</label>
        <input
          :id="`rules-${field}`"
          v-model="draft[field]"
          type="text"
          inputmode="numeric"
          autocomplete="off"
          :aria-invalid="errors[field] ? 'true' : undefined"
          :aria-describedby="errors[field] ? `rules-${field}-error` : undefined"
          :class="inputClass"
          :data-testid="`rules-${field}`"
        >
        <p v-if="errors[field]" :id="`rules-${field}-error`" role="alert" class="text-sm text-danger" :data-testid="`error-${field}`">{{ t(`pointBuy.errors.${field}`) }}</p>
      </div>
    </div>

    <fieldset class="space-y-2">
      <legend class="mb-1 font-semibold">{{ t('pointBuy.attributeKeys') }}</legend>
      <div v-for="(key, index) in draft.attributeKeys" :key="index" class="flex gap-2">
        <input
          :value="key"
          type="text"
          autocomplete="off"
          :aria-label="t('pointBuy.attributeKey', { n: index + 1 })"
          :aria-invalid="errors.attributeKeys ? 'true' : undefined"
          :class="inputClass"
          :data-testid="`key-${index}`"
          @input="emit('rename', index, ($event.target as HTMLInputElement).value)"
        >
        <button type="button" :class="buttonClass" :disabled="draft.attributeKeys.length <= 1" :aria-label="t('pointBuy.removeKey', { n: index + 1 })" :data-testid="`remove-key-${index}`" @click="emit('remove', index)">&times;</button>
      </div>
      <button type="button" :class="buttonClass" data-testid="add-key" @click="emit('add')">{{ t('pointBuy.addKey') }}</button>
      <p v-if="errors.attributeKeys" role="alert" class="text-sm text-danger" data-testid="error-attributeKeys">{{ t('pointBuy.errors.attributeKeys') }}</p>
    </fieldset>

    <fieldset class="space-y-2">
      <legend class="mb-1 font-semibold">{{ t('pointBuy.costTable') }}</legend>
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div v-for="score in range" :key="score">
          <label :for="`cost-input-${score}`" class="block text-sm text-muted">{{ t('pointBuy.costFor', { score }) }}</label>
          <input
            :id="`cost-input-${score}`"
            v-model="draft.costTable[String(score)]"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :aria-invalid="errors.costTable ? 'true' : undefined"
            :class="inputClass"
            :data-testid="`cost-input-${score}`"
          >
        </div>
      </div>
      <p v-if="errors.costTable" role="alert" class="text-sm text-danger" data-testid="error-costTable">{{ t('pointBuy.errors.costTable') }}</p>
    </fieldset>

    <fieldset class="space-y-2">
      <legend class="mb-1 font-semibold">{{ t('pointBuy.modifierModel') }}</legend>
      <select v-model="draft.modifierModel" :aria-label="t('pointBuy.modifierModel')" :class="inputClass" data-testid="modifier-model">
        <option value="d20-standard">{{ t('pointBuy.modifierD20') }}</option>
        <option value="table">{{ t('pointBuy.modifierTable') }}</option>
      </select>
      <div v-if="draft.modifierModel === 'table'" class="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div v-for="score in range" :key="score">
          <label :for="`mod-input-${score}`" class="block text-sm text-muted">{{ t('pointBuy.modifierFor', { score }) }}</label>
          <input
            :id="`mod-input-${score}`"
            v-model="draft.modifierTable[String(score)]"
            type="text"
            inputmode="numeric"
            autocomplete="off"
            :aria-invalid="errors.modifier ? 'true' : undefined"
            :class="inputClass"
            :data-testid="`mod-input-${score}`"
          >
        </div>
      </div>
      <p v-if="errors.modifier" role="alert" class="text-sm text-danger" data-testid="error-modifier">{{ t('pointBuy.errors.modifier') }}</p>
    </fieldset>
  </section>
</template>
