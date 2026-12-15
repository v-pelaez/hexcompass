export interface BreadcrumbStep {
  name: string
  url: string
}

// schema.org BreadcrumbList. Every element needs a URL except the last one, so the audience level
// (a label with no page of its own) is left out: the trail is Home > Tool.
export function breadcrumbJsonLd(home: BreadcrumbStep, tool: BreadcrumbStep) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: home.name, item: home.url },
      { '@type': 'ListItem', position: 2, name: tool.name, item: tool.url },
    ],
  }
}
