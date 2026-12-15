import { describe, expect, it } from 'vitest'
import { breadcrumbJsonLd } from './breadcrumb'

describe('breadcrumbJsonLd', () => {
  it('lists Home then the tool, each with a URL and consecutive positions', () => {
    const data = breadcrumbJsonLd({ name: 'Home', url: 'https://x.test/base' }, { name: 'Tool', url: 'https://x.test/base/tool' })
    expect(data['@type']).toBe('BreadcrumbList')
    expect(data.itemListElement).toEqual([
      { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://x.test/base' },
      { '@type': 'ListItem', position: 2, name: 'Tool', item: 'https://x.test/base/tool' },
    ])
  })
})
