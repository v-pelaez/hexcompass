<script setup lang="ts">
import type { SystemSummary } from '~/utils/systems'
import { plannedTools } from '~/utils/plannedTools'

const props = defineProps<{
  title: string
  // Tool id in plannedTools: the icon and the audience come from there
  toolId: string
  lead: string
  // i18n key of the audience for the breadcrumb ("nav.players" | "nav.gms")
  audienceKey: string
  // System selector (profile tools only) and attribution of the active system
  systems?: readonly SystemSummary[]
  systemId?: string
  // Import error message (already localized)
  importError?: string | null
  // Localized name of what gets reset, for the confirmation
  resetLabel?: string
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

const planned = computed(() => plannedTools.find(item => item.id === props.toolId))
const activeSystem = computed(() => props.systems?.find(item => item.id === props.systemId))
const attribution = computed(() => {
  const info = activeSystem.value?.attribution
  return info ? { ...info, text: (locale.value === 'es' ? info.text?.es : undefined) ?? info.text?.en } : undefined
})
const separator = '›'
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

function onSelect(event: Event) {
  emit('update:systemId', (event.target as HTMLSelectElement).value)
}

const buttonClass = 'flex min-h-11 items-center gap-2 rounded-lg border border-line bg-raised px-4 text-sm font-medium hover:bg-panel'
</script>

<template>
  <main class="mx-auto max-w-6xl px-4 py-8 lg:py-12">
    <header>
      <nav :aria-label="t('toolPage.breadcrumb')" class="text-sm text-muted">
        <ol class="flex flex-wrap items-center gap-1">
          <li>
            <NuxtLink :to="localePath('index')" class="inline-flex items-center gap-1 underline" data-testid="home-link">
              <AppIcon name="house" :size="14" />{{ t('toolPage.home') }}
            </NuxtLink>
          </li>
          <li aria-hidden="true">{{ separator }}</li>
          <li>{{ t(audienceKey) }}</li>
          <li aria-hidden="true">{{ separator }}</li>
          <li aria-current="page">{{ title }}</li>
        </ol>
      </nav>
      <div class="mt-3 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div class="flex max-w-2xl items-start gap-4">
          <span v-if="planned" class="flex size-11 shrink-0 items-center justify-center rounded-xl border border-line bg-soft text-accent" data-testid="tool-icon">
            <AppIcon :name="planned.icon" :size="24" />
          </span>
          <div>
            <h1 class="text-3xl font-bold leading-tight lg:text-4xl">{{ title }}</h1>
            <p class="mt-2 text-muted">{{ lead }}</p>
            <AudienceBadge v-if="planned" :audience="planned.audience" class="mt-3" />
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2" data-testid="toolbar">
          <button type="button" :class="buttonClass" data-testid="export" @click="emit('export')">
            <AppIcon name="download" :size="16" />
            {{ t('toolPage.export') }}
          </button>
          <button type="button" :class="buttonClass" data-testid="import" @click="fileInput?.click()">
            <AppIcon name="upload" :size="16" />
            {{ t('toolPage.import') }}
          </button>
          <input ref="fileInput" type="file" accept="application/json,.json" class="hidden" data-testid="import-input" @change="onFile">
          <button type="button" :class="buttonClass" data-testid="reset" @click="confirmingReset = true">
            <AppIcon name="rotate-ccw" :size="16" />
            {{ t('toolPage.reset') }}
          </button>
          <HelpTip :label="t('help.toolbarLabel')" :text="t('help.toolbarTip')" />
        </div>
      </div>

      <div v-if="systems && systems.length > 1" class="mt-4" data-testid="system-picker">
        <label class="mb-1 block text-sm text-muted min-[752px]:hidden" for="system-select">{{ t('toolPage.systemLabel') }}</label>
        <select id="system-select" :value="systemId" class="min-h-11 w-full rounded-lg border border-line bg-raised px-3 min-[752px]:hidden" @change="onSelect">
          <option v-for="item in systems" :key="item.id" :value="item.id">{{ systemName(item) }}</option>
        </select>
        <div class="hidden flex-wrap gap-2 min-[752px]:flex" role="group" :aria-label="t('toolPage.systemLabel')">
          <button
            v-for="item in systems"
            :key="item.id"
            type="button"
            :aria-pressed="item.id === systemId"
            class="min-h-11 rounded-full border px-4 text-sm"
            :class="item.id === systemId ? 'border-accent bg-accent text-on-accent' : 'border-line bg-raised hover:bg-panel'"
            @click="emit('update:systemId', item.id)"
          >{{ systemName(item) }}</button>
        </div>
      </div>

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

    <div class="mt-6 flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start">
      <aside v-if="slots.result" :aria-label="t('toolPage.result')" class="rounded-2xl border border-line bg-panel p-4 lg:sticky lg:top-[calc(var(--header-height)+1rem)] lg:col-start-2 lg:row-start-1" data-testid="result">
        <slot name="result" />
      </aside>
      <section class="rounded-2xl border border-line bg-panel p-4 lg:col-start-1 lg:row-start-1" :class="{ 'lg:col-span-2': !slots.result }" data-testid="inputs">
        <slot />
      </section>
    </div>

    <!-- Full width, apart from the calculator: for content that does not feed the result -->
    <slot name="below" />

    <p v-if="attribution" class="mt-6 text-sm text-muted" data-testid="attribution">
      <a v-if="attribution.url" :href="attribution.url" rel="noopener" class="underline">{{ attribution.source }}</a><span v-else>{{ attribution.source }}</span>{{ attributionLine }}
    </p>
  </main>
</template>
