<script setup lang="ts">
import { LIBRARY_LIMITS, type CreatureMode, type LibraryCreature } from '~~/core/library'
import type { CreatureInput } from '~/composables/useEncounterLibrary'
import { buttonClass, fieldClass, formClass, primaryButtonClass } from './styles'

const props = defineProps<{
  // The creature being edited; absent for a new one
  creature?: LibraryCreature
  // CRs of the system's profile, already in numeric order
  crOptions: readonly string[]
  // Localized error of the last save attempt
  error?: string | null
}>()
const emit = defineEmits<{ save: [input: CreatureInput], cancel: [] }>()

const { t } = useI18n()

const name = ref(props.creature?.name ?? '')
const mode = ref<CreatureMode>(props.creature?.mode ?? 'cr')
const cr = ref(props.creature?.cr ?? (props.crOptions.includes('1') ? '1' : props.crOptions[0] ?? '1'))
const xp = ref(props.creature?.xp ?? 100)
const tagText = ref(props.creature?.tags.join(', ') ?? '')

// An imported creature may carry a CR the profile does not list: it stays selectable
const options = computed(() => {
  const own = props.creature?.cr
  return own === undefined || props.crOptions.includes(own) ? props.crOptions : [...props.crOptions, own]
})
const tags = computed(() => [...new Set(tagText.value.split(',').map(tag => tag.trim()).filter(Boolean))])
const tagError = computed(() => {
  if (tags.value.length > LIBRARY_LIMITS.tags) return t('encounterLibrary.errors.tagLimit', { max: LIBRARY_LIMITS.tags })
  if (tags.value.some(tag => tag.length > LIBRARY_LIMITS.tagLength)) return t('encounterLibrary.creatureForm.tagTooLong', { max: LIBRARY_LIMITS.tagLength })
  return null
})
const shownError = computed(() => tagError.value ?? props.error)
const canSave = computed(() => name.value.trim().length > 0 && tagError.value === null)

// Applied on change, not on every keystroke, so that the field can be cleared and retyped
function setXp(event: Event) {
  const input = event.target as HTMLInputElement
  const value = Number(input.value)
  xp.value = Number.isFinite(value) ? Math.min(LIBRARY_LIMITS.maxXp, Math.max(0, value)) : 0
  input.value = String(xp.value)
}

function submit() {
  if (!canSave.value) return
  // Only the value of the chosen mode changes; the other one keeps what was saved
  const savedCr = mode.value === 'cr' ? cr.value : props.creature?.cr
  const savedXp = mode.value === 'xp' ? xp.value : props.creature?.xp
  emit('save', {
    name: name.value.trim(),
    mode: mode.value,
    ...(savedCr === undefined ? {} : { cr: savedCr }),
    ...(savedXp === undefined ? {} : { xp: savedXp }),
    tags: tags.value,
  })
}

const nameInput = ref<HTMLInputElement>()
onMounted(() => nameInput.value?.focus())
</script>

<template>
  <form :class="formClass" :aria-label="t(creature ? 'encounterLibrary.creatureForm.editTitle' : 'encounterLibrary.creatureForm.newTitle')" data-testid="creature-form" @submit.prevent="submit" @keydown.esc="emit('cancel')">
    <div>
      <label for="lib-creature-name" class="block text-sm text-muted">{{ t('encounterLibrary.creatureForm.name') }}</label>
      <input id="lib-creature-name" ref="nameInput" v-model="name" type="text" required :maxlength="LIBRARY_LIMITS.nameLength" autocomplete="off" :class="fieldClass">
    </div>
    <div class="flex flex-wrap gap-3">
      <div class="min-w-0 flex-[1_1_9rem]">
        <label for="lib-creature-mode" class="block text-sm text-muted">{{ t('encounterLibrary.creatureForm.source') }}</label>
        <select id="lib-creature-mode" v-model="mode" :class="fieldClass">
          <option value="cr">{{ t('encounterLibrary.creatureForm.byCr') }}</option>
          <option value="xp">{{ t('encounterLibrary.creatureForm.byXp') }}</option>
        </select>
      </div>
      <div v-if="mode === 'cr'" class="min-w-0 flex-[1_1_6rem]">
        <label for="lib-creature-cr" class="block text-sm text-muted">{{ t('encounterLibrary.creatureForm.cr') }}</label>
        <select id="lib-creature-cr" v-model="cr" :class="fieldClass">
          <option v-for="option in options" :key="option" :value="option">{{ option }}</option>
        </select>
      </div>
      <div v-else class="min-w-0 flex-[1_1_6rem]">
        <label for="lib-creature-xp" class="block text-sm text-muted">{{ t('encounterLibrary.creatureForm.xp') }}</label>
        <input id="lib-creature-xp" type="number" inputmode="numeric" min="0" :max="LIBRARY_LIMITS.maxXp" step="any" :value="xp" :class="fieldClass" @change="setXp">
      </div>
    </div>
    <div>
      <label for="lib-creature-tags" class="block text-sm text-muted">{{ t('encounterLibrary.creatureForm.tags') }}</label>
      <input id="lib-creature-tags" v-model="tagText" type="text" autocomplete="off" :class="fieldClass" :aria-invalid="tagError !== null" aria-describedby="lib-creature-tags-hint">
      <p id="lib-creature-tags-hint" class="mt-1 text-sm text-muted">{{ t('encounterLibrary.creatureForm.tagsHint', { max: LIBRARY_LIMITS.tags }) }}</p>
    </div>
    <p v-if="shownError" role="alert" class="flex items-start gap-2 text-sm text-danger" data-testid="creature-form-error">
      <AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ shownError }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button type="submit" :disabled="!canSave" :class="primaryButtonClass" data-testid="creature-save">{{ t('encounterLibrary.panel.save') }}</button>
      <button type="button" :class="buttonClass" data-testid="creature-cancel" @click="emit('cancel')">{{ t('encounterLibrary.panel.cancel') }}</button>
    </div>
  </form>
</template>
