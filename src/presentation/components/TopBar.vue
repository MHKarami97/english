<script setup lang="ts">
import { RouterLink, useRoute } from 'vue-router';
import { House, Search, Settings } from '@lucide/vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
const route = useRoute();
</script>

<template>
  <header class="sticky top-0 z-10 flex min-h-13 items-center justify-between gap-2 border-b border-line/80 bg-paper/90 px-3 backdrop-blur-md md:px-8">
    <div class="flex items-center gap-1">
      <RouterLink
        :to="{ name: 'search' }"
        class="icon-btn"
        :class="{ 'text-accent': route.name === 'search' }"
        :aria-label="t('nav.search')"
      >
        <Search class="size-5" aria-hidden="true" />
      </RouterLink>
      <RouterLink
        :to="{ name: 'settings' }"
        class="icon-btn"
        :class="{ 'text-accent': route.name === 'settings' }"
        :aria-label="t('nav.settings')"
      >
        <Settings class="size-5" aria-hidden="true" />
      </RouterLink>
    </div>

    <RouterLink
      :to="{ name: 'home' }"
      class="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-1 text-sm font-medium transition-colors hover:border-muted"
      :class="{ 'border-accent text-accent': route.name === 'home' }"
      :aria-label="t('nav.home')"
    >
      <House class="size-4 shrink-0" aria-hidden="true" />
      <span>{{ t('nav.home') }}</span>
    </RouterLink>
  </header>
</template>
