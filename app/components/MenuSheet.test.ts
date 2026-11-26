import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import MenuSheet from './MenuSheet.vue'

describe('MenuSheet', () => {
  it('muestra chips y herramientas, sin selector de idioma ni GitHub', async () => {
    const wrapper = await mountSuspended(MenuSheet, { props: { open: true } })
    expect(wrapper.findAll('[data-filter]')).toHaveLength(3)
    expect(wrapper.findAll('li[data-tool]')).toHaveLength(9)
    expect(wrapper.find('[hreflang]').exists()).toBe(false)
    expect(wrapper.find('a[href*="github.com"]').exists()).toBe(false)
  })
})
