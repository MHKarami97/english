<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { WifiOff } from '@lucide/vue';
import BackupReminderBanner from '@/presentation/components/BackupReminderBanner.vue';
import NavBar from '@/presentation/components/NavBar.vue';
import ImportScreen from '@/presentation/components/ImportScreen.vue';
import TopBar from '@/presentation/components/TopBar.vue';
import UpdateToast from '@/presentation/components/UpdateToast.vue';
import { useOnline } from '@/presentation/composables/useOnline';
import { useBooksStore } from '@/presentation/stores/books';
import { usePwaStore } from '@/presentation/stores/pwa';
import { useSettingsStore } from '@/presentation/stores/settings';

const route = useRoute();
const { t } = useI18n();
const books = useBooksStore();
const settings = useSettingsStore();
const pwa = usePwaStore();
const online = useOnline();
const immersive = computed(() => route.meta.immersive === true);
const showTopBar = computed(() => books.phase === 'ready' && !immersive.value);
const scrollContainer = ref<HTMLElement | null>(null);

function resetMobileScroll() {
  scrollContainer.value?.scrollTo({ top: 0 });
}

onMounted(() => {
  void settings.init();
  pwa.init();
  void books.bootstrap();
});
</script>

<template>
  <div class="relative flex h-full flex-col overflow-hidden md:h-auto md:min-h-svh md:flex-row md:overflow-visible">
    <NavBar v-if="books.phase === 'ready'" :hide-on-phone="immersive" />
    <div class="flex min-h-0 min-w-0 flex-1 flex-col md:block">
      <TopBar v-if="showTopBar" />
      <div
        ref="scrollContainer"
        class="min-h-0 flex-1 overflow-x-hidden overflow-y-auto overscroll-y-contain [-webkit-overflow-scrolling:touch] md:overflow-visible"
      >
        <p
          v-if="!online"
          role="status"
          class="flex items-center gap-2 border-b border-line bg-surface px-4 py-2 text-sm text-muted"
        >
          <WifiOff class="size-4 shrink-0" aria-hidden="true" />
          {{ t('offline.banner') }}
        </p>
        <BackupReminderBanner v-if="books.phase === 'ready' && !immersive" />
        <main
          class="pb-[calc(6.5rem+env(safe-area-inset-bottom))] md:pb-8"
          :class="{ 'max-md:pb-[env(safe-area-inset-bottom)]': immersive }"
        >
          <ImportScreen v-if="books.phase !== 'ready'" />
          <RouterView v-else v-slot="{ Component, route: currentRoute }">
            <Transition name="page" mode="out-in" @before-enter="resetMobileScroll">
              <component :is="Component" :key="`${books.dataVersion}:${currentRoute.path}`" />
            </Transition>
          </RouterView>
        </main>
      </div>
    </div>
    <UpdateToast />
  </div>
</template>
