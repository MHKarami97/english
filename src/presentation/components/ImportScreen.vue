<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { APP_NAME } from '@/config/app';
import StateMessage from './StateMessage.vue';
import { useBooksStore } from '@/presentation/stores/books';

const { t } = useI18n();
const books = useBooksStore();
const importing = computed(() => books.phase === 'importing' && (books.progress?.total ?? 0) > 0);
</script>

<template>
  <div class="mx-auto grid min-h-dvh max-w-md place-items-center px-6">
    <StateMessage
      v-if="books.phase === 'error'"
      :kind="books.errorKind === 'offline' ? 'offline' : 'error'"
      :title="books.errorKind === 'offline' ? t('importScreen.offlineTitle') : t('importScreen.errorTitle')"
      :body="books.errorKind === 'offline' ? t('importScreen.offlineBody') : t('importScreen.errorBody')"
    >
      <button type="button" class="btn btn-primary" @click="books.bootstrap()">{{ t('common.retry') }}</button>
    </StateMessage>

    <div v-else class="w-full" role="status">
      <p class="font-display text-title font-semibold">{{ APP_NAME }}</p>
      <p class="mt-2 text-muted">
        {{ importing ? t('importScreen.saving') : t('importScreen.opening') }}
      </p>
      <progress
        v-if="importing"
        class="mt-6 block h-1 w-full accent-[var(--accent)]"
        :value="books.progress?.done"
        :max="books.progress?.total"
        :aria-label="t('importScreen.progressLabel')"
      />
      <div v-else class="mt-6 space-y-3" aria-hidden="true">
        <div class="skeleton h-4 w-3/4" />
        <div class="skeleton h-4 w-1/2" />
      </div>
    </div>
  </div>
</template>
