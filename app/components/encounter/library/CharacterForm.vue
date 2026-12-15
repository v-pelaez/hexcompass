<script setup lang="ts">
import { LIBRARY_LIMITS, type SavedCharacter } from '~~/core/library'
import type { SavedCharacterInput } from '~/composables/useEncounterLibrary'
import { buttonClass, fieldClass, formClass, primaryButtonClass } from './styles'

const props = defineProps<{
  // The character being edited; absent for a new one
  character?: SavedCharacter
  // Localized error of the last save attempt
  error?: string | null
}>()
const emit = defineEmits<{ save: [input: SavedCharacterInput], cancel: [] }>()

const { t } = useI18n()

const name = ref(props.character?.name ?? '')
const level = ref(props.character?.level ?? LIBRARY_LIMITS.minLevel)
const note = ref(props.character?.note ?? '')
const canSave = computed(() => name.value.trim().length > 0)

// Applied on change, not on every keystroke, so that the field can be cleared and retyped
function setLevel(event: Event) {
  const input = event.target as HTMLInputElement
  const value = Math.round(Number(input.value))
  level.value = Number.isFinite(value) ? Math.min(LIBRARY_LIMITS.maxLevel, Math.max(LIBRARY_LIMITS.minLevel, value)) : LIBRARY_LIMITS.minLevel
  input.value = String(level.value)
}

function submit() {
  if (!canSave.value) return
  const text = note.value.trim()
  emit('save', { name: name.value.trim(), level: level.value, ...(text ? { note: text } : {}) })
}

const nameInput = ref<HTMLInputElement>()
onMounted(() => nameInput.value?.focus())
</script>

<template>
  <form :class="formClass" :aria-label="t(character ? 'encounterLibrary.characterForm.editTitle' : 'encounterLibrary.characterForm.newTitle')" data-testid="character-form" @submit.prevent="submit" @keydown.esc="emit('cancel')">
    <div class="flex flex-wrap gap-3">
      <div class="min-w-0 flex-[3_1_10rem]">
        <label for="lib-saved-char-name" class="block text-sm text-muted">{{ t('encounterLibrary.characterForm.name') }}</label>
        <input id="lib-saved-char-name" ref="nameInput" v-model="name" type="text" required :maxlength="LIBRARY_LIMITS.nameLength" autocomplete="off" :class="fieldClass">
      </div>
      <div class="min-w-0 flex-[1_1_5rem]">
        <label for="lib-saved-char-level" class="block text-sm text-muted">{{ t('encounterLibrary.characterForm.level') }}</label>
        <input id="lib-saved-char-level" type="number" inputmode="numeric" :min="LIBRARY_LIMITS.minLevel" :max="LIBRARY_LIMITS.maxLevel" :value="level" :class="fieldClass" @change="setLevel">
      </div>
    </div>
    <div>
      <label for="lib-saved-char-note" class="block text-sm text-muted">{{ t('encounterLibrary.characterForm.note') }}</label>
      <input id="lib-saved-char-note" v-model="note" type="text" :maxlength="LIBRARY_LIMITS.noteLength" autocomplete="off" :class="fieldClass">
    </div>
    <p v-if="error" role="alert" class="flex items-start gap-2 text-sm text-danger" data-testid="character-form-error">
      <AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ error }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button type="submit" :disabled="!canSave" :class="primaryButtonClass" data-testid="character-save">{{ t('encounterLibrary.panel.save') }}</button>
      <button type="button" :class="buttonClass" data-testid="character-cancel" @click="emit('cancel')">{{ t('encounterLibrary.panel.cancel') }}</button>
    </div>
  </form>
</template>
