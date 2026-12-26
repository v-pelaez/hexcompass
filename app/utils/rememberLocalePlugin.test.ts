// Lives here because every file under app/plugins is registered as a plugin
import { createHooks } from 'hookable'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { siteConfig } from '~~/site.config'
import analytics from '~/analytics/load-analytics.client'
import plugin from '~/plugins/remember-locale.client'

// Runs the plugin and returns the hooks it registers, without firing them
function install() {
  const hooks: Record<string, () => unknown> = {}
  const register = (name: string, hook: () => unknown) => { hooks[name] = hook }
  const nuxtApp = { $i18n: { defaultLocale: 'en' }, hook: register, hooks: { hookOnce: register } }
  ;(plugin as unknown as (app: typeof nuxtApp) => void)(nuxtApp)
  return hooks
}

// Puts the router on a location, then watches the plugin's navigations without running them
async function arriveAt(location: string) {
  const router = useRouter()
  await router.push(location)
  return vi.spyOn(router, 'replace').mockResolvedValue(undefined)
}

afterEach(() => {
  vi.restoreAllMocks()
  document.cookie = 'hc-locale=; max-age=0'
})

describe('remember-locale plugin', () => {
  // An earlier redirect is cancelled by the navigation with which Nuxt restores the query
  it('waits for the page to resolve and keeps the query and the hash', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-ES', 'es'])
    const replace = await arriveAt('/?utm_source=x#tools')
    const hooks = install()
    expect(Object.keys(hooks)).toEqual(['app:suspense:resolve'])
    expect(replace).not.toHaveBeenCalled()
    hooks['app:suspense:resolve']!()
    expect(replace).toHaveBeenCalledExactlyOnceWith({ path: '/es', query: { utm_source: 'x' }, hash: '#tools' })
    expect(document.cookie).not.toContain('hc-locale')
  })

  it.each([
    ['the stored choice is the default language', 'hc-locale=en', '/?utm_source=x'],
    ['the page is not the site root', '', '/about?utm_source=x'],
  ])('stays put when %s', async (_case, cookie, location) => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-ES'])
    document.cookie = cookie
    const replace = await arriveAt(location)
    install()['app:suspense:resolve']!()
    expect(replace).not.toHaveBeenCalled()
  })
})

// Both plugins on real Nuxt hooks, in the order in which Nuxt runs them
describe('load-analytics plugin', () => {
  async function arrive(location: string) {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-ES'])
    const replace = await arriveAt(location)
    // Not really appended: happy-dom would try to load the script
    const append = vi.spyOn(document.head, 'append').mockImplementation(() => {})
    const hooks = createHooks()
    for (const install of [plugin, analytics]) {
      (install as unknown as (app: object) => void)({ $i18n: { defaultLocale: 'en' }, hooks })
    }
    return { replace, append, resolvePage: async () => await hooks.callHook('app:suspense:resolve') }
  }

  // It puts the hook after the redirecting one
  it('runs after the default plugins', () => {
    expect((analytics as { enforce?: string }).enforce).toBe('post')
  })

  it('adds the script with its attributes, only once', async () => {
    const { append, resolvePage } = await arrive('/about')
    expect(append).not.toHaveBeenCalled()
    await resolvePage()
    // As after a later navigation
    await resolvePage()
    expect(append).toHaveBeenCalledOnce()
    const script = append.mock.calls[0]![0] as HTMLScriptElement
    expect(script.tagName).toBe('SCRIPT')
    expect(script.async).toBe(true)
    expect(Object.fromEntries([...script.attributes].map((attr) => [attr.name, attr.value]))).toMatchObject({
      'src': siteConfig.analytics.scriptUrl,
      'data-website-id': siteConfig.analytics.websiteId,
      'data-domains': new URL(siteConfig.siteUrl).hostname,
      'data-exclude-hash': 'true',
      'data-exclude-search': 'true',
    })
  })

  it.each([
    ['succeeds', (done: () => void, _fail: () => void) => done()],
    ['fails', (_done: () => void, fail: () => void) => fail()],
  ])('waits for a redirect that %s', async (_case, settle) => {
    const { replace, append, resolvePage } = await arrive('/')
    let done!: () => void
    let fail!: () => void
    replace.mockReturnValue(new Promise<undefined>((resolve, reject) => {
      done = () => resolve(undefined)
      fail = () => reject(new Error('navigation failed'))
    }))
    const resolved = resolvePage()
    await new Promise((resolve) => setTimeout(resolve))
    expect(replace).toHaveBeenCalledOnce()
    expect(append).not.toHaveBeenCalled()
    settle(done, fail)
    await resolved
    expect(append).toHaveBeenCalledOnce()
  })
})
