<script setup lang="ts">
import { siteConfig } from '~~/site.config'

definePageMeta({
  i18n: { paths: { es: '/acerca-de' } },
})

const { t, locale } = useI18n()

usePageSeo({ titleKey: 'about.title', descriptionKey: 'about.projectBody' })

const sections = ['project', 'author', 'contribute', 'licenses'] as const
const steps = ['fork', 'edit', 'pr'] as const
// Third-party attribution notices, in the active language. Project profiles have
// no notice text: the "project data" license line already covers them.
const notices = computed(() =>
  systems.flatMap((system) => {
    const text = (locale.value === 'es' ? system.attribution?.text?.es : undefined) ?? system.attribution?.text?.en
    return text ? [{ id: system.id, text }] : []
  }),
)
</script>

<template>
  <main class="mx-auto grid max-w-6xl gap-12 px-4 py-12 lg:grid-cols-[14rem_1fr]">
    <!-- Sticky table of contents on desktop only -->
    <nav :aria-label="t('about.toc')" class="sticky top-[calc(var(--header-height)+2rem)] hidden self-start lg:block">
      <p class="mb-3 text-sm font-semibold uppercase tracking-wide text-muted">{{ t('about.toc') }}</p>
      <ul class="space-y-2 text-sm">
        <li v-for="section in sections" :key="section"><a :href="`#${section}`" class="hover:text-accent-ink">{{ t(`about.${section}Title`) }}</a></li>
      </ul>
    </nav>

    <div class="max-w-3xl space-y-14">
      <h1 class="text-4xl font-bold">{{ t('about.title') }}</h1>

      <section id="project">
        <h2 class="text-2xl font-semibold">{{ t('about.projectTitle') }}</h2>
        <p class="mt-3 text-muted">{{ t('about.projectBody') }}</p>
      </section>

      <section id="author">
        <h2 class="text-2xl font-semibold">{{ t('about.authorTitle') }}</h2>
        <div class="mt-4 flex flex-wrap items-center gap-5 rounded-2xl border border-line bg-panel p-6">
          <div class="flex size-16 items-center justify-center rounded-full bg-accent text-xl font-bold text-on-accent" aria-hidden="true">{{ t('about.authorInitials') }}</div>
          <div class="flex-1">
            <p class="text-lg font-semibold">{{ t('about.authorName') }}</p>
            <p class="text-muted">{{ t('about.authorBio') }}</p>
          </div>
          <a :href="siteConfig.portfolioUrl" rel="noopener" class="flex min-h-11 items-center rounded-lg border border-line bg-raised px-5 font-medium">{{ t('footer.portfolio') }}</a>
        </div>
      </section>

      <section id="contribute">
        <h2 class="text-2xl font-semibold">{{ t('about.contributeTitle') }}</h2>
        <ol class="mt-4 grid gap-3 sm:grid-cols-3">
          <li v-for="(step, index) in steps" :key="step" class="rounded-xl border border-line bg-panel p-4">
            <span class="text-2xl text-accent-ink">{{ index + 1 }}</span>
            <p class="mt-1 font-medium">{{ t(`about.step.${step}`) }}</p>
          </li>
        </ol>
        <a :href="contributingUrl" rel="noopener" class="mt-5 inline-flex min-h-11 items-center rounded-lg bg-accent px-5 font-medium text-on-accent">{{ t('about.contributeButton') }}</a>
      </section>

      <section id="licenses">
        <h2 class="text-2xl font-semibold">{{ t('about.licensesTitle') }}</h2>
        <ul class="mt-3 list-disc space-y-2 pl-5 text-muted">
          <li>{{ t('about.licenseCode') }}</li>
          <li>{{ t('about.licenseData') }}</li>
          <li>{{ t('about.licenseIcons') }}</li>
          <li>{{ t('about.licenseDice') }}</li>
          <li>{{ t('about.licensePhysics') }}</li>
          <li>{{ t('about.licenseRenderer') }}</li>
        </ul>
        <div class="mt-5 space-y-4">
          <blockquote v-for="system in notices" :key="system.id" class="border-l-4 border-accent pl-4 text-sm text-muted">
            <p>{{ system.text }}</p>
          </blockquote>
        </div>
        <p class="mt-5 text-sm text-muted">{{ t('about.notAffiliated') }}</p>
      </section>
    </div>
  </main>
</template>
