<script setup lang="ts">
// The 3D dice tray. Mounting it downloads the 3D engine, so it is only rendered in the browser,
// when the player has switched 3D dice on and the device can show them
import type DiceBox from '@3d-dice/dice-box'
import type { DiceNotation } from '~~/core/dice'
import { attachDiceBox, discardDiceBox, ROLL_TIMEOUT_MS, TrayError, withTimeout } from './diceBoxEngine'

const { t } = useI18n()
const assetPath = `${useRuntimeConfig().app.baseURL}dice-box/`

const container = useTemplateRef('container')
const status = ref<'loading' | 'ready' | 'rolling' | 'failed'>('loading')
let ready: Promise<DiceBox> | undefined
let box: DiceBox | undefined
// Rejects the roll in progress
let cancel: (() => void) | undefined

// The engine this tray rolls with, loading it if there is none
function load(): Promise<DiceBox> {
  if (!ready) {
    status.value = 'loading'
    const loading = attachDiceBox(container.value!, assetPath)
    ready = loading
    loading.then((loaded) => {
      box = loaded
      if (status.value === 'loading') status.value = 'ready'
    }).catch(() => {
      // The next roll tries again
      ready = undefined
      status.value = 'failed'
    })
  }
  return ready
}

// A failure is dealt with in load(), so the hook does not hand the promise to Vue
onMounted(() => {
  void load()
})

onBeforeUnmount(() => {
  cancel?.()
  box?.clear()
  // The instance is kept for the next visit; only its canvas leaves the page
  container.value?.replaceChildren()
})

// dice-box reads a percentile roll as tens + units with the "0" face counting 10, so "00" and "0"
// give 10. At the table that pair is 100, and "30" with "0" is 30: this reads the faces that way
function percentile(value: number): number {
  if (value % 10 !== 0) return value
  return value === 10 ? 100 : value - 10
}

async function throwDice(notation: DiceNotation, cancelled: Promise<never>): Promise<number[]> {
  const loading = load().catch(() => {
    throw new TrayError('webglUnavailable')
  })
  const loaded = await Promise.race([loading, cancelled])
  const dice = notation.terms.filter(term => term.kind === 'dice')
  status.value = 'rolling'
  // Each roll removes the previous dice
  const thrown = withTimeout(loaded.roll(dice.map(term => ({ qty: term.count, sides: term.sides }))), ROLL_TIMEOUT_MS, 'rollFailed')
  // Once cancelled, nothing that happens to this throw matters any more, its timeout included
  const results = await Promise.race([thrown, cancelled]).catch((error: unknown) => {
    // Stuck or broken dice: start over with a new engine on the next roll
    if (!(error instanceof TrayError && error.reason === 'cancelled')) {
      discardDiceBox()
      ready = undefined
      box = undefined
      status.value = 'failed'
    }
    throw error
  })
  // Groups and dice are numbered in the order they were asked for: the notation order
  const faces = [...results]
    .sort((a, b) => a.groupId - b.groupId || a.rollId - b.rollId)
    .map(die => (die.sides === 100 ? percentile(die.value) : die.value))
  const sides = dice.flatMap(term => Array.from({ length: term.count }, () => term.sides))
  const complete = faces.length === sides.length
    && faces.every((face, index) => Number.isInteger(face) && face >= 1 && face <= sides[index]!)
  if (!complete) throw new TrayError('rollFailed')
  return faces
}

// Resolves with one face per die, in notation order
async function roll(notation: DiceNotation): Promise<number[]> {
  const cancelled = new Promise<never>((_, reject) => {
    cancel = () => reject(new TrayError('cancelled'))
  })
  try {
    return await throwDice(notation, cancelled)
  }
  finally {
    cancel = undefined
    if (status.value === 'rolling') status.value = 'ready'
  }
}

const clear = () => box?.clear()

defineExpose({ roll, clear })
</script>

<template>
  <section class="rounded-xl border border-accent bg-raised p-3" :aria-label="t('dice.threeD.tray')" data-testid="tray-3d">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="rounded-full bg-soft px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-accent-ink">{{ t('dice.threeD.tray') }}</h2>
      <div class="ml-auto flex flex-wrap items-center justify-end gap-2">
        <slot name="tools" />
        <button type="button" class="min-h-11 rounded-lg border border-line bg-panel px-3 text-sm disabled:opacity-50" :disabled="status !== 'ready'" data-testid="clear-tray" @click="clear">{{ t('dice.threeD.clear') }}</button>
      </div>
    </div>
    <!-- The dice are decoration for screen readers: the result card announces the same values -->
    <div ref="container" class="tray mt-2 h-[220px] overflow-hidden rounded-lg" aria-hidden="true" />
    <p class="min-h-5 text-sm text-muted" data-testid="tray-status">
      <template v-if="status === 'loading'">{{ t('dice.threeD.loading') }}</template>
      <template v-else-if="status === 'rolling'">{{ t('dice.threeD.rolling') }}</template>
    </p>
  </section>
</template>

<style scoped>
.tray {
  background: radial-gradient(circle at 50% 45%, color-mix(in srgb, #d97706 12%, transparent), transparent 75%);
}

.tray :deep(canvas) {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
