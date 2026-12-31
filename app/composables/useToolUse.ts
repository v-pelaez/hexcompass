import { trackEvent } from '~/utils/analytics'

// Tools already reported. It lives as long as the page load, so navigating back does not count again
const reported = new Set<string>()

const CONTROLS = 'button, [role="button"], [role="option"]'
// A click on a search field only focuses it, but its keys pick options
const KEY_CONTROLS = `${CONTROLS}, [role="combobox"]`

// Whether the event is the user operating the tool. Only its type and target are looked at, never values
function isUse(event: Event): boolean {
  // Events made by code, such as the click that opens the file picker, are not the user
  if (!event.isTrusted || !(event.target instanceof Element)) return false
  // Explanations and pinning are not use
  if (event.target.closest('[data-no-tool-use]')) return false
  switch (event.type) {
    case 'click':
      return event.target.closest(CONTROLS) !== null
    // Widgets that act on a key (arrows, or Enter on a shape) cancel its default. Enter and Space on a
    // real button fire a click instead
    case 'keydown':
      return event.defaultPrevented && event.target.closest(KEY_CONTROLS) !== null
    // Dragging by a handle may end without a click
    case 'pointerdown':
      return event.target.closest('[data-handle-for]') !== null
    default:
      return true
  }
}

// Handler for the root element of a tool: sends `tool-use` the first time the user acts in it
export function useToolUse(toolId: () => string): (event: Event) => void {
  return (event) => {
    const tool = toolId()
    if (reported.has(tool) || !isUse(event)) return
    // Not marked when the script has not loaded yet: the next action tries again
    if (trackEvent('tool-use', { tool })) reported.add(tool)
  }
}
