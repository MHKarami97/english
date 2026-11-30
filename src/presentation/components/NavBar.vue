<script setup lang="ts">
import { RouterLink } from 'vue-router';
import { BookA, BookOpen, CalendarCheck, Dumbbell, House, Library, MessageSquareQuote, Settings } from '@lucide/vue';
import { APP_NAME } from '@/config/app';
import { useI18n } from 'vue-i18n';

defineProps<{ hideOnPhone: boolean }>();

const { t } = useI18n();

const mobileItems = [
  { to: '/library', key: 'nav.library', icon: Library },
  { to: '/today', key: 'nav.today', icon: CalendarCheck },
  { to: '/practice', key: 'nav.practice', icon: Dumbbell },
  { to: '/stories', key: 'nav.stories', icon: BookOpen },
  { to: '/library/sentences', key: 'nav.sentences', icon: MessageSquareQuote },
  { to: '/dictionary', key: 'nav.dictionary', icon: BookA },
] as const;

const desktopItems = [
  { to: '/', key: 'nav.home', icon: House },
  ...mobileItems,
  { to: '/settings', key: 'nav.settings', icon: Settings },
] as const;
</script>

<template>
  <nav
    :aria-label="t('nav.main')"
    class="pointer-events-none absolute inset-x-0 bottom-0 z-30 max-w-full md:pointer-events-auto md:sticky md:inset-auto md:top-0 md:z-auto md:flex md:h-dvh md:w-20 md:shrink-0 md:flex-col md:border-e md:border-line md:bg-surface lg:w-60"
    :class="{ 'max-md:hidden': hideOnPhone }"
  >
    <p class="hidden px-6 pt-8 pb-4 font-display text-xl font-semibold lg:block">{{ APP_NAME }}</p>

    <!-- Mobile floating pill dock -->
    <div class="pointer-events-auto mx-4 mb-[max(1rem,calc(env(safe-area-inset-bottom)+0.75rem))] overflow-hidden rounded-2xl border border-line/80 bg-surface/95 px-1.5 py-1 shadow-lg backdrop-blur-md md:hidden">
      <ul class="grid grid-cols-6 gap-0.5">
        <li v-for="item in mobileItems" :key="item.to" class="min-w-0">
          <RouterLink :to="item.to" class="nav-link nav-link-mobile">
            <component :is="item.icon" class="size-[18px] shrink-0" aria-hidden="true" />
            <span class="max-w-full truncate">{{ t(item.key) }}</span>
          </RouterLink>
        </li>
      </ul>
    </div>

    <!-- Desktop sidebar -->
    <ul class="hidden md:flex md:flex-col md:gap-1 md:p-3">
      <li v-for="item in desktopItems" :key="item.to">
        <RouterLink :to="item.to" class="nav-link">
          <component :is="item.icon" class="size-5 shrink-0" aria-hidden="true" />
          <span>{{ t(item.key) }}</span>
        </RouterLink>
      </li>
    </ul>
  </nav>
</template>
