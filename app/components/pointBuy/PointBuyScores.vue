<script setup lang="ts">
import { canDecrease, canIncrease, getModifier, type PointBuyRules, type Scores } from '~~/core/pointBuy'

const props = defineProps<{
  keys: readonly string[]
  // Without valid rules the steppers stay disabled
  rules?: PointBuyRules
  scores: Scores
}>()
const emit = defineEmits<{ step: [key: string, delta: 1 | -1] }>()

const { t, te } = useI18n()
const label = (key: string) => (te(`pointBuy.attributes.${key}`) ? t(`pointBuy.attributes.${key}`) : key)
const minus = '−'
const signed = (value: number) => (value > 0 ? `+${value}` : String(value))

const rows = computed(() => props.keys.map((key) => {
  const rules = props.rules
  const score = rules ? (props.scores[key] ?? rules.minScore) : undefined
  return {
    key,
    name: label(key),
    score,
    modifier: rules && score !== undefined ? signed(getModifier(rules, score)) : undefined,
    cost: rules && score !== undefined ? rules.costTable[String(score)] : undefined,
    canDown: rules ? canDecrease(rules, props.scores, key) : false,
    canUp: rules ? canIncrease(rules, props.scores, key) : false,
  }
}))

const stepClass = 'flex size-11 items-center justify-center rounded-lg border border-line bg-raised text-lg font-semibold hover:bg-panel disabled:cursor-not-allowed disabled:opacity-40'
</script>

<template>
  <table class="w-full text-left" data-testid="scores" :aria-disabled="rules ? undefined : 'true'">
    <caption class="sr-only">{{ t('pointBuy.scoresTitle') }}</caption>
    <thead class="text-sm text-muted">
      <tr>
        <th scope="col" class="py-1 font-normal">{{ t('pointBuy.attribute') }}</th>
        <th scope="col" class="py-1 text-center font-normal">{{ t('pointBuy.score') }}</th>
        <th scope="col" class="py-1 text-right font-normal">{{ t('pointBuy.modifier') }}</th>
        <th scope="col" class="py-1 text-right font-normal">
          <span class="inline-flex items-center gap-1">{{ t('pointBuy.cost') }}<HelpTip :label="t('pointBuy.cost')" :text="t('pointBuy.costTip')" data-testid="cost-help" /></span>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="row in rows" :key="row.key" :data-testid="`row-${row.key}`" class="border-t border-line">
        <th scope="row" class="py-2 pr-2 font-medium">{{ row.name }}</th>
        <td class="py-2">
          <div class="flex items-center justify-center gap-2">
            <button
              type="button"
              :class="stepClass"
              :disabled="!row.canDown"
              :aria-label="t('pointBuy.decrease', { name: row.name })"
              :data-testid="`dec-${row.key}`"
              @click="emit('step', row.key, -1)"
            >{{ minus }}</button>
            <output class="w-8 text-center text-lg font-semibold" :data-testid="`score-${row.key}`">{{ row.score ?? '—' }}</output>
            <button
              type="button"
              :class="stepClass"
              :disabled="!row.canUp"
              :aria-label="t('pointBuy.increase', { name: row.name })"
              :data-testid="`inc-${row.key}`"
              @click="emit('step', row.key, 1)"
            >+</button>
          </div>
        </td>
        <td class="py-2 text-right" :data-testid="`mod-${row.key}`">{{ row.modifier ?? '—' }}</td>
        <td class="py-2 text-right" :data-testid="`cost-${row.key}`">{{ row.cost ?? '—' }}</td>
      </tr>
    </tbody>
  </table>
</template>
