import { siteConfig } from '~~/site.config'
import { trackEvent } from '~/utils/analytics'

// One listener for every Discord link, wherever it appears. It only observes: the link opens as usual
export default defineNuxtPlugin(() => {
  function onClick(event: MouseEvent) {
    // `auxclick` also fires for the right button, which only opens the context menu
    if (event.type === 'auxclick' && event.button !== 1) return
    const link = event.target instanceof Element ? event.target.closest('a') : null
    if (link?.getAttribute('href') === siteConfig.discordUrl) trackEvent('discord-click')
  }
  // Capture: a component that stops the event cannot hide it
  document.addEventListener('click', onClick, true)
  document.addEventListener('auxclick', onClick, true)
})
