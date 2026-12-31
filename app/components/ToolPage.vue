<script setup lang="ts">
import { MAX_PINNED_TOOLS, usePinnedTools } from '~/composables/usePinnedTools'
import { useToolUse } from '~/composables/useToolUse'
import { externalLinkAttrs } from '~/utils/links'
import type { SystemSummary } from '~/utils/systems'
import { breadcrumbJsonLd } from '~/utils/breadcrumb'
import { plannedTools } from '~/utils/plannedTools'
import { siteConfig } from '~~/site.config'

const props = defineProps<{
  title: string
  // Tool id in plannedTools: the icon and the audience come from there
  toolId: string
  lead: string
  // i18n key of the audience (tag next to the title and the visually hidden breadcrumb) ("nav.players" | "nav.gms")
  audienceKey: string
  // System selector (profile tools only) and attribution of the active system
  systems?: readonly SystemSummary[]
  systemId?: string
  // Import error message (already localized)
  importError?: string | null
  // Localized name of what gets reset, for the confirmation
  resetLabel?: string
  // The history slot holds a taller panel with its own scroll instead of a short list
  tallHistory?: boolean
  // Accessible name of the history slot when it is not a history
  historyLabel?: string
}>()

const emit = defineEmits<{
  'update:systemId': [id: string]
  export: []
  import: [file: File]
  reset: []
  dismissImportError: []
}>()

const { t, locale } = useI18n()
const localePath = useLocalePath()
const confirmingReset = ref(false)
const fileInput = ref<HTMLInputElement | null>(null)
const slots = useSlots()
const onUse = useToolUse(() => props.toolId)

const hasSide = computed(() => Boolean(slots.result || slots.history))
const planned = computed(() => plannedTools.find(item => item.id === props.toolId))
const pins = usePinnedTools()
const pinned = computed(() => Boolean(planned.value?.available) && pins.isPinned(props.toolId))
const refused = ref(false)
// The message goes away as soon as there is room again
const limitReached = computed(() => refused.value && !pinned.value && pins.pinned.value.length >= MAX_PINNED_TOOLS)
watch(() => props.toolId, () => (refused.value = false))

function togglePinned() {
  if (!planned.value?.available) return
  pins.toggle(props.toolId)
  refused.value = !pinned.value && pins.pinned.value.length >= MAX_PINNED_TOOLS
}
const activeSystem = computed(() => props.systems?.find(item => item.id === props.systemId))
const attribution = computed(() => {
  const info = activeSystem.value?.attribution
  return info ? { ...info, text: (locale.value === 'es' ? info.text?.es : undefined) ?? info.text?.en } : undefined
})
// Project profiles have no notice text: the line is just the source and the license
const attributionLine = computed(() => {
  if (!attribution.value) return ''
  const { license, text } = attribution.value
  return text ? ` · ${license}. ${text}` : ` · ${license}`
})
const systemName = (item: SystemSummary) => (locale.value === 'es' ? item.names.es : undefined) ?? item.names.en

function onFile(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (file) emit('import', file)
  // Allows picking the same file again
  input.value = ''
}

function confirmReset() {
  confirmingReset.value = false
  emit('reset')
}

const systemOptions = computed(() => (props.systems ?? []).map(item => ({ value: item.id, label: systemName(item) })))

// The breadcrumb is not drawn (the title row says where you are) but search engines still get it
const route = useRoute()
const siteRoot = `${siteConfig.siteUrl}${siteConfig.basePath}`.replace(/\/$/, '')
useHead({
  script: [{
    type: 'application/ld+json',
    key: 'breadcrumb',
    innerHTML: () => JSON.stringify(breadcrumbJsonLd(
      { name: t('toolPage.home'), url: siteRoot },
      { name: props.title, url: `${siteRoot}${route.path}` },
    )),
  }],
})

const iconButtonClass = 'flex size-9 items-center justify-center rounded-lg border border-line bg-raised text-fg hover:bg-panel'
const buttonClass = 'flex min-h-11 items-center gap-2 rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'
</script>

<template>
  <main
    class="mx-auto max-w-6xl px-4 py-6 lg:py-8"
    @click.capture="onUse"
    @input.capture="onUse"
    @change.capture="onUse"
    @drop.capture="onUse"
    @pointerdown.capture="onUse"
    @keydown="onUse"
  >
    <header>
      <!-- Kept for assistive technology; the title row replaces it visually -->
      <nav :aria-label="t('toolPage.breadcrumb')" class="sr-only">
        <ol>
          <li><NuxtLink :to="localePath('index')" data-testid="home-link"><AppIcon name="house" :size="14" />{{ t('toolPage.home') }}</NuxtLink></li>
          <li>{{ t(audienceKey) }}</li>
          <li aria-current="page">{{ title }}</li>
        </ol>
      </nav>
      <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div class="flex min-w-0 items-center gap-3">
          <span v-if="planned" class="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-soft text-accent" data-testid="tool-icon">
            <AppIcon :name="planned.icon" :size="22" />
          </span>
          <h1 class="text-2xl font-bold leading-tight">{{ title }}</h1>
          <AudienceBadge v-if="planned" :audience="planned.audience" class="shrink-0" />
        </div>
        <div class="flex flex-wrap items-center gap-2" data-testid="toolbar">
          <div v-if="systems && systems.length > 1" class="min-w-40" data-testid="system-picker">
            <ChoiceGroup :model-value="systemId ?? ''" :options="systemOptions" :label="t('toolPage.systemLabel')" @update:model-value="emit('update:systemId', $event)" />
          </div>
          <button
            v-if="planned?.available"
            type="button"
            class="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 text-sm font-medium"
            :class="pinned ? 'border-accent bg-soft text-accent-ink' : 'border-dashed border-line bg-raised text-fg hover:border-accent hover:bg-panel'"
            :aria-pressed="pinned"
            data-testid="pin-current"
            data-no-tool-use
            @click="togglePinned"
          >
            <AppIcon name="pin" :size="15" />
            <span v-if="pinned">{{ t('pins.pinned') }}</span>
            <template v-else>
              <span class="sm:hidden">{{ t('pins.pinShort') }}</span>
              <span class="hidden sm:inline">{{ t('pins.pinThis') }}</span>
            </template>
          </button>
          <button type="button" :class="iconButtonClass" :aria-label="t('toolPage.export')" :title="t('toolPage.export')" data-testid="export" @click="emit('export')">
            <AppIcon name="download" :size="18" />
          </button>
          <button type="button" :class="iconButtonClass" :aria-label="t('toolPage.import')" :title="t('toolPage.import')" data-testid="import" @click="fileInput?.click()">
            <AppIcon name="upload" :size="18" />
          </button>
          <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" data-testid="import-input" @change="onFile">
          <button type="button" :class="iconButtonClass" :aria-label="t('toolPage.reset')" :title="t('toolPage.reset')" data-testid="reset" @click="confirmingReset = true">
            <AppIcon name="rotate-ccw" :size="18" />
          </button>
          <HelpTip :label="t('help.toolbarLabel')" :text="t('help.toolbarTip')" square />
        </div>
      </div>
      <p class="mt-1 truncate text-sm text-muted" :title="lead" data-testid="lead">{{ lead }}</p>
      <p role="status" class="text-sm text-danger" :class="limitReached ? 'mt-2' : ''" data-testid="pin-limit">
        <template v-if="limitReached">{{ t('pins.limit', { max: MAX_PINNED_TOOLS }) }}</template>
      </p>

      <div v-if="importError" role="alert" class="mt-4 flex items-start justify-between gap-3 rounded-2xl border border-danger bg-panel p-4 text-danger" data-testid="import-error">
        <p class="flex items-start gap-2">
          <AppIcon name="circle-alert" :size="16" class="mt-1 shrink-0" />{{ importError }}
        </p>
        <button type="button" class="flex size-11 shrink-0 items-center justify-center rounded-lg hover:bg-raised" :aria-label="t('toolPage.cancel')" @click="emit('dismissImportError')">
          <AppIcon name="x" :size="16" />
        </button>
      </div>
      <div v-if="confirmingReset" role="alertdialog" class="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel p-4" data-testid="reset-bar">
        <p>{{ t('toolPage.resetPrompt', { what: resetLabel ?? t('toolPage.defaultWhat') }) }}</p>
        <div class="flex gap-2">
          <button type="button" :class="buttonClass" data-testid="reset-cancel" @click="confirmingReset = false">{{ t('toolPage.cancel') }}</button>
          <button type="button" class="flex min-h-11 items-center rounded-lg bg-danger px-4 text-sm font-medium text-bg" data-testid="reset-confirm" @click="confirmReset">{{ t('toolPage.confirmReset') }}</button>
        </div>
      </div>
      <slot name="notice" />
    </header>

    <div class="mt-4 flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <div class="flex min-w-0 flex-col gap-4 lg:col-start-1 lg:row-start-1" :class="{ 'lg:col-span-2': !hasSide }">
        <div v-if="slots.stage" data-testid="stage"><slot name="stage" /></div>
        <section class="rounded-2xl border border-line bg-panel p-4" data-testid="inputs">
          <slot />
        </section>
      </div>
      <div v-if="hasSide" class="flex min-w-0 flex-col gap-4 lg:col-start-2 lg:row-start-1 lg:self-stretch">
        <aside v-if="slots.result" :aria-label="t('toolPage.result')" class="rounded-2xl border border-line bg-panel p-4 lg:sticky lg:top-[calc(var(--header-height)+1rem)] lg:max-h-[calc(100vh-var(--header-height)-2rem)] lg:overflow-y-auto" data-testid="result">
          <slot name="result" />
        </aside>
        <aside v-if="slots.history" :aria-label="historyLabel ?? t('toolPage.history')" class="overflow-y-auto rounded-2xl border border-line bg-panel p-4" :class="tallHistory ? 'max-h-[min(640px,calc(100vh-var(--header-height)-2rem))]' : 'max-h-[220px]'" data-testid="history">
          <slot name="history" />
        </aside>
      </div>
    </div>

    <!-- Full width, apart from the calculator: for content that does not feed the result -->
    <slot name="below" />

    <p v-if="attribution" class="mt-6 text-sm text-muted" data-testid="attribution">
      <a v-if="attribution.url" :href="attribution.url" v-bind="externalLinkAttrs" class="underline">{{ attribution.source }}</a><span v-else>{{ attribution.source }}</span>{{ attributionLine }}
    </p>
  </main>
</template>
