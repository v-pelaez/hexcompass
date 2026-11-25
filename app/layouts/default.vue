<template>
  <div class="flex min-h-screen flex-col">
    <LanguageBanner />
    <SiteHeader />
    <div class="flex-1">
      <slot />
    </div>
    <SiteFooter />
  </div>
</template>
