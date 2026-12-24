<script setup lang="ts">
const props = defineProps<{
  // undefined while the rules are not valid
  budget?: number
  spent?: number
  remaining?: number
}>()
const { t } = useI18n()
const over = computed(() => props.remaining !== undefined && props.remaining < 0)
</script>

<template>
  <div>
    <h2 class="text-lg font-semibold flex items-center gap-2"><AppIcon name="sparkles" :size="18" class="shrink-0 text-accent-ink" />{{ t('pointBuy.resultTitle') }}</h2>
    <p v-if="budget === undefined" class="mt-2 text-muted" data-testid="invalid-result">{{ t('pointBuy.invalid') }}</p>
    <dl v-else class="mt-2 space-y-2">
      <div>
        <dt class="text-sm text-muted">{{ t('pointBuy.remaining') }}</dt>
        <dd class="font-display tabular-nums text-4xl font-bold" :class="over ? 'text-danger' : ''" data-testid="remaining">{{ remaining }}</dd>
      </div>
      <div class="flex justify-between">
        <dt class="text-muted">{{ t('pointBuy.spent') }}</dt>
        <dd class="tabular-nums" data-testid="spent">{{ spent }}</dd>
      </div>
      <div class="flex justify-between">
        <dt class="text-muted">{{ t('pointBuy.budget') }}</dt>
        <dd class="tabular-nums" data-testid="budget-total">{{ budget }}</dd>
      </div>
    </dl>
    <p v-if="over" role="alert" class="mt-2 text-sm text-danger flex items-start gap-1.5" data-testid="over-budget"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ t('pointBuy.overBudget') }}</p>
  </div>
</template>
