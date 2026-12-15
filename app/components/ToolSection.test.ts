import { describe, expect, it } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import ToolSection from './ToolSection.vue'

describe('ToolSection', () => {
  it('names the section with its heading and shows step, subtitle, help and content', async () => {
    const wrapper = await mountSuspended(ToolSection, {
      props: { title: 'Party', subtitle: 'Who is fighting', step: 1 },
      slots: { help: '<button>?</button>', default: 'BODY' },
    })
    const heading = wrapper.get('h2')
    expect(heading.text()).toBe('Party')
    expect(wrapper.get('section').attributes('aria-labelledby')).toBe(heading.attributes('id'))
    expect(wrapper.get('[data-testid="step"]').text()).toBe('1')
    expect(wrapper.get('p').text()).toBe('Who is fighting')
    expect(wrapper.get('button').text()).toBe('?')
    expect(wrapper.text()).toContain('BODY')
  })

  it('shows an icon instead of a step, and no subtitle by default', async () => {
    const wrapper = await mountSuspended(ToolSection, { props: { title: 'Library', icon: 'book-open' } })
    expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.find('[data-testid="step"]').exists()).toBe(false)
    expect(wrapper.find('p').exists()).toBe(false)
  })
})
