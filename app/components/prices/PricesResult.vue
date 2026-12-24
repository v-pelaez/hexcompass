<script setup lang="ts">
import type { PricingGroup } from '~~/core/validation/schemas/pricing'
import type { Quote } from '~~/core/pricing'

const props = defineProps<{ quote: Quote | null, groups: readonly PricingGroup[], currency: string, name: string }>()
const { t, locale } = useI18n()

const lang = computed(() => (locale.value === 'es' ? 'es' : 'en'))
const rows = computed(() => (props.quote?.breakdown ?? []).map((entry) => {
  const group = props.groups.find(item => item.id === entry.groupId)
  const option = group?.options.find(item => item.id === entry.optionId)
  return {
    key: `${entry.groupId}:${entry.optionId}`,
    group: group?.names[lang.value] ?? group?.names.en ?? entry.groupId,
    option: option?.names[lang.value] ?? option?.names.en ?? entry.optionId,
    buy: entry.buyMultiplier,
    sell: entry.sellMultiplier,
  }
}))
const amount = (value: number) => `${new Intl.NumberFormat(locale.value, { maximumFractionDigits: 4 }).format(value)} ${props.currency}`
</script>

<template>
  <div aria-live="polite" data-testid="result-card">
    <p v-if="name" class="mb-2 font-semibold" data-testid="result-name">{{ name }}</p>
    <p v-if="!quote" class="text-muted" data-testid="result-empty">{{ t('prices.invalid') }}</p>
    <template v-else>
      <dl class="grid grid-cols-2 gap-3">
        <div>
          <dt class="text-sm text-muted">{{ t('prices.buy') }}</dt>
          <dd class="font-display tabular-nums text-2xl font-semibold" data-testid="buy">{{ amount(quote.buy) }}</dd>
        </div>
        <div>
          <dt class="text-sm text-muted">{{ t('prices.sell') }}</dt>
          <dd class="font-display tabular-nums text-2xl font-semibold" data-testid="sell">{{ amount(quote.sell) }}</dd>
        </div>
      </dl>
      <h2 class="mb-1 mt-4 font-semibold flex items-center gap-2"><AppIcon name="list" :size="18" class="shrink-0 text-accent-ink" />{{ t('prices.breakdown') }}</h2>
      <p v-if="!rows.length" class="text-sm text-muted">{{ t('prices.noModifiers') }}</p>
      <table v-else class="w-full text-sm tabular-nums" data-testid="breakdown">
        <thead>
          <tr class="text-left text-muted">
            <th scope="col" class="font-normal">{{ t('prices.modifier') }}</th>
            <th scope="col" class="text-right font-normal">{{ t('prices.buy') }}</th>
            <th scope="col" class="text-right font-normal">{{ t('prices.sell') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.key">
            <th scope="row" class="py-0.5 text-left font-normal">{{ row.group }}: {{ row.option }}</th>
            <td class="text-right">×{{ row.buy }}</td>
            <td class="text-right">×{{ row.sell }}</td>
          </tr>
        </tbody>
      </table>
    </template>
  </div>
</template>
