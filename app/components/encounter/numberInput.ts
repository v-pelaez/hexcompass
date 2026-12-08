// v-model.number leaves '' when the field is cleared: normalized to 0 so the schema does not break.
// The limits are those of the saved schema (integer level 1-30 and count 0-99, XP 0-10,000,000) so that what is typed can be reloaded and exported
export function setNumber(event: Event, apply: (value: number) => void, max = 99, integer = true) {
  const value = Number((event.target as HTMLInputElement).value)
  const clean = Number.isFinite(value) ? Math.min(max, Math.max(0, value)) : 0
  apply(integer ? Math.trunc(clean) : clean)
}

export const numberInputClass = 'min-h-11 w-24 rounded-lg border border-line bg-raised px-3'
