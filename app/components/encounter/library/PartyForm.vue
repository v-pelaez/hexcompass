<script setup lang="ts">
import { LIBRARY_LIMITS, type LibraryParty } from '~~/core/library'
import type { PartyInput } from '~/composables/useEncounterLibrary'
import { buttonClass, fieldClass, formClass, iconButtonClass, primaryButtonClass } from './styles'

const props = defineProps<{
  // The party being edited; absent for a new one
  party?: LibraryParty
  // Localized error of the last save attempt
  error?: string | null
}>()
const emit = defineEmits<{ save: [input: PartyInput], cancel: [] }>()

const { t } = useI18n()

interface CharacterDraft { id: string, name: string, className: string, level: number }
const newCharacter = (level: number = LIBRARY_LIMITS.minLevel): CharacterDraft => ({ id: crypto.randomUUID(), name: '', className: '', level })

const name = ref(props.party?.name ?? '')
const characters = ref<CharacterDraft[]>(
  props.party?.characters.map(item => ({ id: item.id, name: item.name ?? '', className: item.className ?? '', level: item.level })) ?? [newCharacter()],
)
const isFull = computed(() => characters.value.length >= LIBRARY_LIMITS.partyCharacters)
const canSave = computed(() => name.value.trim().length > 0)

const root = ref<HTMLFormElement>()
const nameInput = ref<HTMLInputElement>()
onMounted(() => nameInput.value?.focus())

const focusCharacter = (index: number) => nextTick(() => root.value?.querySelectorAll<HTMLInputElement>('[data-field="character-name"]')[index]?.focus())

function addCharacter() {
  if (isFull.value) return
  // A new character starts at the level of the last one, the usual case
  characters.value.push(newCharacter(characters.value.at(-1)?.level))
  focusCharacter(characters.value.length - 1)
}

function removeCharacter(index: number) {
  // A party has at least one character
  if (characters.value.length <= 1) return
  characters.value.splice(index, 1)
  focusCharacter(Math.min(index, characters.value.length - 1))
}

// Applied on change, not on every keystroke, so that the field can be cleared and retyped
function setLevel(event: Event, character: CharacterDraft) {
  const input = event.target as HTMLInputElement
  const value = Math.trunc(Number(input.value))
  character.level = Number.isFinite(value) ? Math.min(LIBRARY_LIMITS.maxLevel, Math.max(LIBRARY_LIMITS.minLevel, value)) : LIBRARY_LIMITS.minLevel
  input.value = String(character.level)
}

function submit() {
  if (!canSave.value) return
  emit('save', {
    name: name.value.trim(),
    characters: characters.value.map(item => ({
      id: item.id,
      ...(item.name.trim() ? { name: item.name.trim() } : {}),
      ...(item.className.trim() ? { className: item.className.trim() } : {}),
      level: item.level,
    })),
  })
}
</script>

<template>
  <form ref="root" :class="formClass" :aria-label="t(party ? 'encounterLibrary.partyForm.editTitle' : 'encounterLibrary.partyForm.newTitle')" data-testid="party-form" @submit.prevent="submit" @keydown.esc="emit('cancel')">
    <div>
      <label for="lib-party-name" class="block text-sm text-muted">{{ t('encounterLibrary.partyForm.name') }}</label>
      <input id="lib-party-name" ref="nameInput" v-model="name" type="text" required :maxlength="LIBRARY_LIMITS.nameLength" autocomplete="off" :class="fieldClass">
    </div>
    <p id="lib-class-note" class="flex items-start gap-2 rounded-lg bg-soft p-3 text-sm" data-testid="class-note">
      <AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0 text-accent-ink" />{{ t('encounterLibrary.partyForm.classNote') }}
    </p>
    <ul class="space-y-3">
      <li v-for="(character, index) in characters" :key="character.id" data-testid="character">
        <fieldset class="min-w-0 rounded-lg border border-line p-2">
          <legend class="px-1 text-sm font-medium">{{ t('encounterLibrary.partyForm.character', { n: index + 1 }) }}</legend>
          <div class="flex flex-wrap items-end gap-2">
            <div class="min-w-0 flex-[1_1_10rem]">
              <label :for="`lib-char-name-${index}`" class="block text-sm text-muted">{{ t('encounterLibrary.partyForm.characterName') }}</label>
              <input :id="`lib-char-name-${index}`" v-model="character.name" data-field="character-name" type="text" :maxlength="LIBRARY_LIMITS.nameLength" autocomplete="off" :class="fieldClass">
            </div>
            <div class="min-w-0 flex-[1_1_10rem]">
              <label :for="`lib-char-class-${index}`" class="block text-sm text-muted">{{ t('encounterLibrary.partyForm.className') }}</label>
              <input :id="`lib-char-class-${index}`" v-model="character.className" type="text" :maxlength="LIBRARY_LIMITS.classNameLength" autocomplete="off" aria-describedby="lib-class-note" :class="fieldClass">
            </div>
            <div class="w-24">
              <label :for="`lib-char-level-${index}`" class="block text-sm text-muted">{{ t('encounterLibrary.partyForm.level') }}</label>
              <input :id="`lib-char-level-${index}`" type="number" inputmode="numeric" :min="LIBRARY_LIMITS.minLevel" :max="LIBRARY_LIMITS.maxLevel" :value="character.level" :class="fieldClass" @change="setLevel($event, character)">
            </div>
            <button type="button" :class="[iconButtonClass, 'ml-auto']" :disabled="characters.length <= 1" :aria-label="t('encounterLibrary.partyForm.removeCharacter', { n: index + 1 })" data-testid="remove-character" @click="removeCharacter(index)"><AppIcon name="x" :size="18" /></button>
          </div>
        </fieldset>
      </li>
    </ul>
    <div>
      <button type="button" :class="buttonClass" :disabled="isFull" data-testid="add-character" @click="addCharacter"><AppIcon name="plus" :size="16" class="shrink-0" />{{ t('encounterLibrary.partyForm.addCharacter') }}</button>
      <p v-if="isFull" role="status" class="mt-1 text-sm text-muted" data-testid="character-limit">{{ t('encounterLibrary.partyForm.characterLimitReached', { max: LIBRARY_LIMITS.partyCharacters }) }}</p>
    </div>
    <p v-if="error" role="alert" class="flex items-start gap-2 text-sm text-danger" data-testid="party-form-error">
      <AppIcon name="circle-alert" :size="16" class="mt-0.5 shrink-0" />{{ error }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button type="submit" :disabled="!canSave" :class="primaryButtonClass" data-testid="party-save">{{ t('encounterLibrary.panel.save') }}</button>
      <button type="button" :class="buttonClass" data-testid="party-cancel" @click="emit('cancel')">{{ t('encounterLibrary.panel.cancel') }}</button>
    </div>
  </form>
</template>
