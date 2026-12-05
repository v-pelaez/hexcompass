import { migrateStorage } from '~/utils/migrateStorage'

// Plugins run before the app mounts, so the saved state is in place when the tools hydrate
export default defineNuxtPlugin(() => {
  try {
    migrateStorage(window.localStorage)
  } catch {
    // Reading `localStorage` itself throws when storage is blocked
  }
})
