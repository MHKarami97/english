<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { BookA, BookOpen, Search } from '@lucide/vue';
import { useI18n } from 'vue-i18n';

const { t } = useI18n();
</script>

<template>
  <header class="sticky top-0 z-10 flex min-h-12 items-center justify-end gap-1 border-b border-line bg-paper px-4 md:px-8">
    <RouterLink :to="{ name: 'stories' }" class="icon-btn" :aria-label="t('nav.stories')">
      <BookOpen class="size-5" aria-hidden="true" />
    </RouterLink>
    <RouterLink :to="{ name: 'dictionary' }" class="icon-btn" :aria-label="t('nav.dictionary')">
      <BookA class="size-5" aria-hidden="true" />
    </RouterLink>
    <RouterLink :to="{ name: 'search' }" class="icon-btn" :aria-label="t('nav.search')">
      <Search class="size-5" aria-hidden="true" />
    </RouterLink>
  </header>
</template>
