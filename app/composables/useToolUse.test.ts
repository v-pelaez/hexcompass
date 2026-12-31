import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { enableAutoUnmount } from '@vue/test-utils'
import ClocksBoard from '~/components/clocks/ClocksBoard.vue'
import ToolPage from '~/components/ToolPage.vue'
import { useToolState } from '~/composables/useToolState'
import { siteConfig } from '~~/site.config'
import { z } from 'zod'

enableAutoUnmount(afterEach)

// What is reported is kept for the whole page load, so each test uses its own tool id
let count = 0
const nextTool = () => `test-tool-${++count}`

afterEach(() => {
  delete window.umami
  vi.useRealTimers()
  document.body.innerHTML = ''
})

function fakeUmami(track: (...args: unknown[]) => unknown = () => {}) {
  const spy = vi.fn(track)
  window.umami = { track: spy }
  return spy
}

// Events dispatched by code are never trusted; this stands for the ones the browser makes for the user
function userEvent(element: Element, type: string, init: EventInit & { key?: string, button?: number } = {}, prevented = false) {
  const Kind = type === 'keydown' ? KeyboardEvent : type.endsWith('click') ? MouseEvent : Event
  const event = new Kind(type, { bubbles: true, cancelable: true, ...init })
  Object.defineProperty(event, 'isTrusted', { value: true })
  if (prevented) event.preventDefault()
  element.dispatchEvent(event)
  return event
}

const slot = `
  <input data-t="field" value="secret name">
  <input role="combobox" data-t="search">
  <select data-t="select"><option>a</option></select>
  <button type="button" data-t="button"><span data-t="inner">Roll</span></button>
  <svg><path role="button" data-t="shape"></path></svg>
  <button type="button" data-handle-for="1" data-t="handle"></button>
  <p data-t="text">Text</p>
  <a href="/elsewhere" data-t="link">Link</a>
  <details><summary data-t="summary">More</summary></details>
`

async function mountTool(toolId = nextTool()) {
  const wrapper = await mountSuspended(ToolPage, {
    props: { title: 'Dice', lead: 'Roll them.', audienceKey: 'nav.players', toolId },
    slots: { default: slot },
    attachTo: document.body,
  })
  const get = (name: string) => wrapper.get(`[data-t="${name}"]`).element
  return { wrapper, toolId, get }
}

describe('tool-use event', () => {
  it.each([
    ['typing', 'field', 'input'],
    ['choosing', 'select', 'change'],
    ['clicking a button', 'button', 'click'],
    ['clicking inside a button', 'inner', 'click'],
    ['dragging by a handle', 'handle', 'pointerdown'],
    ['dropping something', 'text', 'drop'],
  ])('is sent on %s, with the tool id alone', async (_case, target, type) => {
    const track = fakeUmami()
    const { toolId, get } = await mountTool()
    userEvent(get(target), type)
    expect(track.mock.calls).toEqual([['tool-use', { tool: toolId }]])
  })

  it('is sent for a key that a widget acts on', async () => {
    const track = fakeUmami()
    const { get } = await mountTool()
    userEvent(get('shape'), 'keydown', { key: 'Tab' })
    expect(track).not.toHaveBeenCalled()
    userEvent(get('shape'), 'keydown', { key: 'Enter' }, true)
    expect(track).toHaveBeenCalledOnce()
  })

  it('is sent for the keys of a search field, not for clicking it', async () => {
    const track = fakeUmami()
    const { get } = await mountTool()
    userEvent(get('search'), 'click')
    expect(track).not.toHaveBeenCalled()
    userEvent(get('search'), 'keydown', { key: 'ArrowDown' }, true)
    expect(track).toHaveBeenCalledOnce()
  })

  it('is sent once per tool, also after coming back to it', async () => {
    const track = fakeUmami()
    const first = await mountTool()
    userEvent(first.get('button'), 'click')
    userEvent(first.get('field'), 'input')
    first.wrapper.unmount()
    const again = await mountTool(first.toolId)
    userEvent(again.get('button'), 'click')
    expect(track).toHaveBeenCalledOnce()
    const other = await mountTool()
    userEvent(other.get('button'), 'click')
    expect(track).toHaveBeenCalledTimes(2)
  })

  it('is not sent by opening the page, restoring data, timers or events made by code', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'setInterval'] })
    const track = fakeUmami()
    window.localStorage.setItem('hexcompass:restore-test', JSON.stringify({ version: 1, data: 'saved' }))
    const { get, wrapper } = await mountTool()
    useToolState('restore-test', undefined, { defaults: () => '', schema: z.string() })
    vi.runAllTimers()
    await nextTick()
    ;(get('button') as HTMLButtonElement).click()
    get('field').dispatchEvent(new Event('input', { bubbles: true }))
    await wrapper.get('[data-t="select"]').trigger('change')
    expect(track).not.toHaveBeenCalled()
  })

  it('is not sent by text, links, explanations or pinning', async () => {
    const track = fakeUmami()
    // A real tool id, so that the pin button is there
    const { wrapper, get } = await mountTool('diceRoller')
    for (const name of ['text', 'link', 'summary', 'field']) userEvent(get(name), 'click')
    const help = wrapper.get('[data-testid="toolbar"] [aria-expanded]').element
    userEvent(help, 'click')
    userEvent(help, 'keydown', { key: 'Escape' }, true)
    userEvent(wrapper.get('[data-testid="pin-current"]').element, 'click')
    expect(track).not.toHaveBeenCalled()
  })

  it('is left for the next action while the script has not loaded', async () => {
    const { get } = await mountTool()
    userEvent(get('button'), 'click')
    const track = fakeUmami()
    userEvent(get('button'), 'click')
    expect(track).toHaveBeenCalledOnce()
  })

  it.each([
    ['throws', () => { throw new Error('broken') }],
    ['rejects', () => Promise.reject(new Error('broken'))],
  ])('does not break the tool when the script %s', async (_case, fail) => {
    const track = fakeUmami(fail)
    const { get } = await mountTool()
    const clicked = vi.fn()
    get('button').addEventListener('click', clicked)
    const event = userEvent(get('button'), 'click')
    // An unhandled rejection would fail the run
    await new Promise(resolve => setTimeout(resolve))
    expect(track).toHaveBeenCalledOnce()
    expect(clicked).toHaveBeenCalledOnce()
    expect(event.defaultPrevented).toBe(false)
  })
})

describe('tool-use in a real tool', () => {
  it('waits for the user, whatever was saved before', async () => {
    const track = fakeUmami()
    const wrapper = await mountSuspended(ClocksBoard, { attachTo: document.body })
    userEvent(wrapper.get('[data-testid="add-4"]').element, 'click')
    expect(track.mock.calls).toEqual([['tool-use', { tool: 'progressClocks' }]])
    // Saving happens on the next tick
    await nextTick()
    wrapper.unmount()
    // Mounted again with the clock restored from storage
    track.mockClear()
    const restored = await mountSuspended(ClocksBoard, { attachTo: document.body })
    await nextTick()
    expect(restored.findAll('[data-testid="clock"]')).toHaveLength(1)
    expect(track).not.toHaveBeenCalled()
  })
})

describe('discord-click event', () => {
  function link(href: string = siteConfig.discordUrl) {
    const element = document.createElement('a')
    element.href = href
    element.innerHTML = '<span>Discord</span>'
    // happy-dom would follow the link
    element.target = '_blank'
    vi.spyOn(window, 'open').mockReturnValue(null)
    document.body.append(element)
    return element
  }

  it('is sent on every click and middle click, without touching the link', () => {
    const track = fakeUmami()
    const element = link()
    const event = userEvent(element.firstElementChild!, 'click')
    userEvent(element, 'auxclick', { button: 1 })
    userEvent(element, 'auxclick', { button: 2 })
    expect(track.mock.calls).toEqual([['discord-click', undefined], ['discord-click', undefined]])
    expect(event.defaultPrevented).toBe(false)
  })

  it('ignores other links', () => {
    const track = fakeUmami()
    userEvent(link(siteConfig.repoUrl), 'click')
    expect(track).not.toHaveBeenCalled()
  })

  it.each([
    ['is missing', undefined],
    ['throws', () => { throw new Error('broken') }],
    ['rejects', () => Promise.reject(new Error('broken'))],
  ])('leaves the link working when the script %s', async (_case, fail) => {
    if (fail) fakeUmami(fail)
    const event = userEvent(link(), 'click')
    await new Promise(resolve => setTimeout(resolve))
    expect(event.defaultPrevented).toBe(false)
  })
})
