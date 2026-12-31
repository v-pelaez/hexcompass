// Custom events for the analytics script. It only exists in production builds and it loads late, so
// every call has to work without it

declare global {
  interface Window {
    umami?: { track: (name: string, data?: Record<string, string>) => unknown }
  }
}

// False when the script is not there, so the event was not sent. Errors never reach the caller
export function trackEvent(name: string, data?: Record<string, string>): boolean {
  if (import.meta.server || !window.umami) return false
  try {
    void Promise.resolve(window.umami.track(name, data)).catch(() => {})
  } catch {
    // A broken script must not break the page
  }
  return true
}
