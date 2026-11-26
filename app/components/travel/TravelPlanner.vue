<script setup lang="ts">
import { planJourney, type JourneyPlan, type Pace } from '~~/core/travel'
import { DISTANCE_UNITS } from '~~/types'
import { EDITABLE_TRAVEL_SYSTEM, travelProfiles } from '~/utils/travelProfiles'
import { defaultTravelState, effectiveRules, PACES, toJourneyInput, travelStateSchema } from './travelState'

const props = defineProps<{ systemId: string }>()

const { t, locale } = useI18n()
const localePath = useLocalePath()
const profile = computed(() => travelProfiles.find(item => item.id === props.systemId) ?? travelProfiles[0]!)
const editable = computed(() => profile.value.id === EDITABLE_TRAVEL_SYSTEM)
const base = profile.value.travel

const state = useToolState('travel', props.systemId, {
  defaults: () => defaultTravelState(base),
  schema: travelStateSchema,
  label: t('travel.stateLabel'),
})
const data = state.data

const localized = (text: { en: string, es?: string }) => (locale.value === 'es' ? text.es : undefined) ?? text.en
const terrainName = (id: string) => {
  const terrain = base.terrains.find(item => item.id === id)
  return terrain ? localized(terrain.name) : id
}

const effective = computed(() => effectiveRules(base, data.value, editable.value))
const result = computed<{ plan?: JourneyPlan, error?: string }>(() => {
  const input = toJourneyInput(data.value, effective.value.rules)
  if (!(input.hoursPerDay! > 0 && input.hoursPerDay! <= 24)) return { error: t('travel.errors.hours') }
  if (input.legs.some(leg => !Number.isFinite(leg.distance) || leg.distance < 0)) return { error: t('travel.errors.distance') }
  try {
    return { plan: planJourney(effective.value.rules, input) }
  } catch {
    return { error: t('travel.errors.generic') }
  }
})

// Días con sus tramos, para la línea de tiempo
const days = computed(() => {
  const plan = result.value.plan
  if (!plan) return []
  const byDay = new Map<number, JourneyPlan['timeline']>()
  for (const entry of plan.timeline) byDay.set(entry.day, [...(byDay.get(entry.day) ?? []), entry])
  return [...byDay.entries()].map(([day, entries]) => ({ day, entries }))
})

const fmt = (value: number) => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1 }).format(value)

function num(event: Event): number {
  const value = (event.target as HTMLInputElement).value
  const parsed = value.trim() === '' ? 0 : Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function addLeg() {
  const last = data.value.legs[data.value.legs.length - 1]
  data.value.legs.push({ id: data.value.nextLegId++, distance: 0, unit: last?.unit ?? base.unit, terrain: 'normal' })
}
// Cadena vacía = usar el ritmo del grupo
function setLegPace(leg: { pace?: Pace }, value: string) {
  leg.pace = (PACES as readonly string[]).includes(value) ? (value as Pace) : undefined
}
function removeLeg(index: number) {
  data.value.legs.splice(index, 1)
}
function moveLeg(index: number, delta: -1 | 1) {
  const target = index + delta
  const legs = data.value.legs
  if (target < 0 || target >= legs.length) return
  const [leg] = legs.splice(index, 1)
  legs.splice(target, 0, leg!)
}

function changeSystem(id: string) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  void navigateTo(localePath({ name: 'system-travel-calculator', params: { system: id } } as any))
}

const arrowUp = '↑'
const arrowDown = '↓'
const fieldClass = 'min-h-11 w-full rounded-lg border border-line bg-raised px-3'
const buttonClass = 'flex gap-2 min-h-11 min-w-11 items-center justify-center rounded-lg border border-line bg-raised px-3 text-sm font-medium hover:bg-panel disabled:opacity-40'
const invalid = (key: string) => effective.value.invalid.includes(key) ? 'true' : undefined
</script>

<template>
  <ToolPage
    :title="t('tools.travelSupplies.name')"
    :lead="t('tools.travelSupplies.description')"
    audience-key="nav.gms"
    tool-id="travelSupplies"
    :systems="travelProfiles"
    :system-id="systemId"
    :import-error="state.importError.value"
    :reset-label="t('travel.stateLabel')"
    @update:system-id="changeSystem"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <div aria-live="polite" data-testid="result-card">
        <p v-if="result.error" class="text-danger flex items-start gap-1.5" role="alert" data-testid="result-error"><AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ result.error }}</p>
        <dl v-else-if="result.plan" class="space-y-2">
          <div>
            <dt class="text-sm text-muted">{{ t('travel.days') }}</dt>
            <dd class="text-4xl font-bold" data-testid="total-days">{{ result.plan.wholeDays }}</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-muted">{{ t('travel.rations') }}</dt>
            <dd class="font-semibold" data-testid="rations">{{ fmt(result.plan.rations) }}</dd>
          </div>
          <div v-if="result.plan.water !== undefined" class="flex justify-between gap-2">
            <dt class="text-muted">{{ t('travel.water') }}</dt>
            <dd class="font-semibold" data-testid="water">{{ fmt(result.plan.water) }}</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-muted">{{ t('travel.totalDistance') }}</dt>
            <dd data-testid="total-distance">{{ fmt(result.plan.totalDistance) }} {{ result.plan.unit }}</dd>
          </div>
          <div class="flex justify-between gap-2">
            <dt class="text-muted">{{ t('travel.perDay') }}</dt>
            <dd>{{ fmt(result.plan.distancePerDay) }} {{ result.plan.unit }}</dd>
          </div>
        </dl>
      </div>
    </template>

    <div class="space-y-6">
      <section aria-labelledby="travel-legs">
        <h2 id="travel-legs" class="text-xl font-semibold flex items-center gap-2"><AppIcon name="route" :size="18" class="shrink-0 text-accent-ink" />{{ t('travel.legs') }}</h2>
        <ol class="mt-3 space-y-3" data-testid="legs">
          <li v-for="(leg, index) in data.legs" :key="leg.id" role="group" :aria-labelledby="`leg-title-${leg.id}`" class="rounded-xl border border-line bg-raised p-3" data-testid="leg">
            <p :id="`leg-title-${leg.id}`" class="mb-2 font-medium">{{ t('travel.legN', { n: index + 1 }) }}</p>
            <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label :for="`leg-distance-${leg.id}`" class="mb-1 block text-sm text-muted">{{ t('travel.distance') }}</label>
                <input
                  :id="`leg-distance-${leg.id}`"
                  :value="leg.distance"
                  type="number"
                  min="0"
                  step="any"
                  inputmode="decimal"
                  :class="fieldClass"
                  data-testid="leg-distance"
                  @input="leg.distance = num($event)"
                >
              </div>
              <div>
                <label :for="`leg-unit-${leg.id}`" class="mb-1 block text-sm text-muted">{{ t('travel.unit') }}</label>
                <select :id="`leg-unit-${leg.id}`" v-model="leg.unit" :class="fieldClass" data-testid="leg-unit">
                  <option v-for="unit in DISTANCE_UNITS" :key="unit" :value="unit">{{ unit }}</option>
                </select>
              </div>
              <div>
                <label :for="`leg-terrain-${leg.id}`" class="mb-1 block text-sm text-muted">{{ t('travel.terrain') }}</label>
                <select :id="`leg-terrain-${leg.id}`" v-model="leg.terrain" :class="fieldClass" data-testid="leg-terrain">
                  <option v-for="terrain in base.terrains" :key="terrain.id" :value="terrain.id">{{ localized(terrain.name) }}</option>
                </select>
              </div>
              <div>
                <label :for="`leg-pace-${leg.id}`" class="mb-1 block text-sm text-muted">{{ t('travel.pace') }}</label>
                <select :id="`leg-pace-${leg.id}`" :value="leg.pace ?? ''" :class="fieldClass" data-testid="leg-pace" @change="setLegPace(leg, ($event.target as HTMLSelectElement).value)">
                  <option value="">{{ t('travel.partyPace', { pace: t(`travel.paces.${data.pace}`) }) }}</option>
                  <option v-for="pace in PACES" :key="pace" :value="pace">{{ t(`travel.paces.${pace}`) }}</option>
                </select>
              </div>
            </div>
            <div class="mt-3 flex flex-wrap gap-2">
              <button type="button" :class="buttonClass" :disabled="index === 0" :aria-label="t('travel.moveUp', { n: index + 1 })" data-testid="leg-up" @click="moveLeg(index, -1)">{{ arrowUp }}</button>
              <button type="button" :class="buttonClass" :disabled="index === data.legs.length - 1" :aria-label="t('travel.moveDown', { n: index + 1 })" data-testid="leg-down" @click="moveLeg(index, 1)">{{ arrowDown }}</button>
              <button type="button" :class="buttonClass" :disabled="data.legs.length === 1" :aria-label="t('travel.removeLeg', { n: index + 1 })" data-testid="leg-remove" @click="removeLeg(index)"><AppIcon name="trash-2" :size="16" class="shrink-0" />{{ t('travel.remove') }}</button>
            </div>
          </li>
        </ol>
        <button type="button" :class="[buttonClass, 'mt-3']" data-testid="add-leg" @click="addLeg"><AppIcon name="plus" :size="18" class="shrink-0" />{{ t('travel.addLeg') }}</button>
      </section>

      <section aria-labelledby="travel-party" class="grid gap-3 sm:grid-cols-3">
        <h2 id="travel-party" class="text-xl font-semibold sm:col-span-3 flex items-center gap-2"><AppIcon name="users" :size="18" class="shrink-0 text-accent-ink" />{{ t('travel.party') }}</h2>
        <div>
          <label for="travel-pace" class="mb-1 block text-sm text-muted">{{ t('travel.pace') }}</label>
          <select id="travel-pace" v-model="data.pace" :class="fieldClass" data-testid="pace">
            <option v-for="pace in PACES" :key="pace" :value="pace">{{ t(`travel.paces.${pace}`) }}</option>
          </select>
        </div>
        <div>
          <label for="travel-hours" class="mb-1 block text-sm text-muted">{{ t('travel.hoursPerDay') }}</label>
          <input
            id="travel-hours"
            :value="data.hoursPerDay"
            type="number"
            min="1"
            max="24"
            step="any"
            :aria-invalid="result.error === t('travel.errors.hours') ? 'true' : undefined"
            :class="fieldClass"
            data-testid="hours"
            @input="data.hoursPerDay = num($event)"
          >
        </div>
        <div>
          <label for="travel-party-size" class="mb-1 block text-sm text-muted">{{ t('travel.partySize') }}</label>
          <input
            id="travel-party-size"
            :value="data.partySize"
            type="number"
            min="0"
            max="1000"
            step="1"
            :class="fieldClass"
            data-testid="party-size"
            @input="data.partySize = Math.max(0, Math.trunc(num($event)))"
          >
        </div>
      </section>

      <section v-if="editable" aria-labelledby="travel-rules" data-testid="rules">
        <h2 id="travel-rules" class="text-xl font-semibold flex items-center gap-2"><AppIcon name="sliders-horizontal" :size="18" class="shrink-0 text-accent-ink" />{{ t('travel.rules') }}</h2>
        <p class="text-sm text-muted">{{ t('travel.rulesHelp', { unit: base.unit }) }}</p>
        <div class="mt-3 grid gap-3 sm:grid-cols-3">
          <div v-for="pace in PACES" :key="pace">
            <label :for="`rule-pace-${pace}`" class="mb-1 block text-sm text-muted">{{ t('travel.paceDistance', { pace: t(`travel.paces.${pace}`), unit: base.unit }) }}</label>
            <input
              :id="`rule-pace-${pace}`"
              :value="data.paces[pace]"
              type="number"
              min="0"
              step="any"
              :aria-invalid="invalid(`pace-${pace}`)"
              :class="fieldClass"
              :data-testid="`rule-pace-${pace}`"
              @input="data.paces[pace] = num($event)"
            >
          </div>
          <div v-for="terrain in base.terrains" :key="terrain.id">
            <label :for="`rule-terrain-${terrain.id}`" class="mb-1 block text-sm text-muted">{{ t('travel.terrainMultiplier', { terrain: localized(terrain.name) }) }}</label>
            <input
              :id="`rule-terrain-${terrain.id}`"
              :value="data.multipliers[terrain.id] ?? terrain.multiplier"
              type="number"
              min="0"
              step="any"
              :aria-invalid="invalid(`terrain-${terrain.id}`)"
              :class="fieldClass"
              :data-testid="`rule-terrain-${terrain.id}`"
              @input="data.multipliers[terrain.id] = num($event)"
            >
          </div>
          <div>
            <label for="rule-rations" class="mb-1 block text-sm text-muted">{{ t('travel.rationsPerDay') }}</label>
            <input id="rule-rations" :value="data.rations" type="number" min="0" step="any" :class="fieldClass" data-testid="rule-rations" @input="data.rations = num($event)">
          </div>
          <div>
            <label for="rule-water" class="mb-1 block text-sm text-muted">{{ t('travel.waterPerDay') }}</label>
            <input id="rule-water" :value="data.water" type="number" min="0" step="any" :class="fieldClass" data-testid="rule-water" @input="data.water = num($event)">
          </div>
        </div>
      </section>

      <section aria-labelledby="travel-timeline">
        <h2 id="travel-timeline" class="text-xl font-semibold flex items-center gap-2"><AppIcon name="calendar-days" :size="18" class="shrink-0 text-accent-ink" />{{ t('travel.timeline') }}</h2>
        <p v-if="!days.length" class="mt-2 text-muted" data-testid="timeline-empty">{{ t('travel.timelineEmpty') }}</p>
        <ol v-else class="mt-3 space-y-2" data-testid="timeline">
          <li v-for="day in days" :key="day.day" class="rounded-xl border border-line bg-raised p-3" data-testid="timeline-day">
            <h3 class="font-medium">{{ t('travel.dayN', { n: day.day }) }}</h3>
            <ul class="mt-1 space-y-1 text-sm">
              <li v-for="entry in day.entries" :key="`${day.day}-${entry.legIndex}`">
                {{ t('travel.timelineEntry', { leg: entry.legIndex + 1, distance: fmt(entry.distance), unit: result.plan!.unit, total: fmt(entry.cumulative), terrain: terrainName(data.legs[entry.legIndex]?.terrain ?? 'normal') }) }}
              </li>
            </ul>
          </li>
        </ol>
      </section>
    </div>
  </ToolPage>
</template>
