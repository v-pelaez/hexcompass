// Lives here because every file under app/plugins is registered as a plugin
import { afterEach, describe, expect, it, vi } from 'vitest'
import plugin from '~/plugins/remember-locale.client'

// Runs the plugin and returns the hooks it registers, without firing them
function install() {
  const hooks: Record<string, () => void> = {}
  const register = (name: string, hook: () => void) => { hooks[name] = hook }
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
