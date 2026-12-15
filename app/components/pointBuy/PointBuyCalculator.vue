<script setup lang="ts">
import { getRemaining, getSpent } from '~~/core/pointBuy'
import { TOOLS } from '~~/core/routes/tools'
import { systems } from '~/utils/systems'
import { toolStateKey } from '~/utils/storageKeys'
import {
  clampScores, CUSTOM_SYSTEM_ID, defaultState, pointBuyProfiles, pointBuyStateSchema, rulesToDraft, validateDraft,
} from './pointBuyState'

const props = defineProps<{ systemId: string }>()
const { t, locale } = useI18n()

const profile = pointBuyProfiles.find((item) => item.id === props.systemId)
if (!profile) throw new Error(`No pointBuy block for ${props.systemId}`)
const custom = props.systemId === CUSTOM_SYSTEM_ID

const state = useToolState('pointBuy', props.systemId, {
  defaults: () => defaultState(profile.rules, custom),
  schema: pointBuyStateSchema,
  label: t('pointBuy.stateLabel'),
})
const data = state.data

// A file without rules (from another profile) in custom mode starts from the profile's rules
if (custom) {
  watch(() => data.value.rules, (rules) => {
    if (!rules) data.value.rules = rulesToDraft(profile.rules)
  }, { immediate: true })
}

const draft = computed(() => data.value.rules ?? rulesToDraft(profile.rules))
const checked = computed(() => (custom ? validateDraft(draft.value) : { rules: profile.rules, errors: {} }))
const rules = computed(() => checked.value.rules)
const keys = computed(() => (custom ? draft.value.attributeKeys : profile.rules.attributeKeys))
const scores = computed(() => (rules.value ? clampScores(rules.value, data.value.scores) : {}))
const budget = computed(() => rules.value?.budget)
const spent = computed(() => (rules.value ? getSpent(rules.value, scores.value) : undefined))
const remaining = computed(() => (rules.value ? getRemaining(rules.value, scores.value) : undefined))

function step(key: string, delta: 1 | -1) {
  if (!rules.value) return
  data.value.scores = { ...scores.value, [key]: (scores.value[key] ?? rules.value.minScore) + delta }
}

// Renaming keeps the attribute's score
function rename(index: number, key: string) {
  const list = [...draft.value.attributeKeys]
  const old = list[index]!
  list[index] = key
  const entries = Object.entries(data.value.scores)
  const moves = old !== key && old in data.value.scores && !(key in data.value.scores)
  data.value.scores = Object.fromEntries(entries.map(([k, v]) => [moves && k === old ? key : k, v]))
  data.value.rules!.attributeKeys = list
}

function addKey() {
  const list = draft.value.attributeKeys
  let n = list.length + 1
  while (list.includes(`attr${n}`)) n++
  data.value.rules!.attributeKeys = [...list, `attr${n}`]
}

function removeKey(index: number) {
  const list = draft.value.attributeKeys
  const removed = list[index]
  data.value.rules!.attributeKeys = list.filter((_, i) => i !== index)
  if (removed !== undefined && !data.value.rules!.attributeKeys.includes(removed)) {
    const { [removed]: _gone, ...rest } = data.value.scores
    data.value.scores = rest
  }
}

const toolPath = (systemId: string) => {
  const lang = locale.value === 'es' ? 'es' : 'en'
  const slug = TOOLS.find((tool) => tool.id === 'pointBuy')!.slugs[lang]
  return `${lang === 'es' ? '/es' : ''}/${systemId}/${slug}`
}

const profileSystems = computed(() => systems.filter((item) => pointBuyProfiles.some((entry) => entry.id === item.id)))
const goToSystem = (id: string) => navigateTo(toolPath(id))

// Copies the profile's rules (and current scores) to custom mode and navigates there
async function customize() {
  try {
    const payload = { version: state.version, data: { scores: scores.value, rules: rulesToDraft(profile!.rules) } }
    window.localStorage.setItem(toolStateKey('pointBuy', CUSTOM_SYSTEM_ID), JSON.stringify(payload))
  } catch {
    // No storage: custom mode opens with the default rules
  }
  await navigateTo(toolPath(CUSTOM_SYSTEM_ID))
}

const buttonClass = 'flex gap-2 min-h-11 items-center rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'
</script>

<template>
  <ToolPage
    :title="t('tools.pointBuy.name')"
    :lead="t('tools.pointBuy.description')"
    audience-key="nav.players"
    tool-id="pointBuy"
    :systems="profileSystems"
    :system-id="systemId"
    :import-error="state.importError.value"
    :reset-label="t('pointBuy.stateLabel')"
    @update:system-id="goToSystem"
    @export="state.exportJson"
    @import="state.importJson"
    @reset="state.reset"
    @dismiss-import-error="state.dismissImportError"
  >
    <template #result>
      <PointBuyResult :budget="budget" :spent="spent" :remaining="remaining" />
    </template>

    <HowItWorks tool-id="pointBuy" data-testid="how-it-works">
      <p>{{ t('pointBuy.how') }}</p>
    </HowItWorks>

    <div v-if="!custom" class="mb-4">
      <button type="button" :class="buttonClass" data-testid="customize" @click="customize"><AppIcon name="sliders-horizontal" :size="18" class="shrink-0" />{{ t('pointBuy.customize') }}</button>
      <p class="mt-1 text-sm text-muted">{{ t('pointBuy.customizeHint') }}</p>
    </div>

    <div>
      <ToolSection v-if="custom" :title="t('pointBuy.rulesTitle')" :subtitle="t('pointBuy.rulesHelp')" :step="1" data-testid="rules-section">
        <GuideHint>{{ t('pointBuy.hintRules') }}</GuideHint>
        <PointBuyRulesEditor
          v-model="data.rules!"
          :errors="checked.errors"
          @rename="rename"
          @add="addKey"
          @remove="removeKey"
        />
      </ToolSection>
      <ToolSection :title="t('pointBuy.scoresTitle')" :subtitle="t('pointBuy.scoresHelp')" :step="custom ? 2 : undefined" data-testid="scores-section">
        <GuideHint>{{ t('pointBuy.hintScores') }}</GuideHint>
        <PointBuyScores :keys="keys" :rules="rules" :scores="scores" @step="step" />
      </ToolSection>
    </div>
  </ToolPage>
</template>
