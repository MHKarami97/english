<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import NumberBadge from '@/presentation/components/NumberBadge.vue';
import SkeletonRows from '@/presentation/components/SkeletonRows.vue';
import StateMessage from '@/presentation/components/StateMessage.vue';
import { useUnitTitle } from '@/presentation/composables/useUnitTitle';
import { useBooksStore } from '@/presentation/stores/books';
import { useCatalogStore } from '@/presentation/stores/catalog';

const { t, locale } = useI18n();
const unitTitle = useUnitTitle();
const route = useRoute();
const books = useBooksStore();
const catalog = useCatalogStore();
const bookId = computed(() => String(route.params.bookId));
const book = computed(() => books.books.find((item) => item.id === bookId.value) ?? null);
const title = computed(() => {
  if (!book.value) return t('unit.listTitle');
  return locale.value === 'fa' && book.value.titleFa ? book.value.titleFa : book.value.title;
});
const description = computed(() => {
  if (!book.value) return '';
  return locale.value === 'fa' && book.value.descriptionFa ? book.value.descriptionFa : (book.value.description ?? '');
});

onMounted(async () => {
  await books.setActive(bookId.value);
  await books.ensureBook(bookId.value);
  await catalog.load(bookId.value);
});
</script>

<template>
  <div class="mx-auto w-full max-w-3xl px-4 py-6 md:px-8 md:py-10">
    <h1 class="mb-2 font-display text-title font-semibold"><bdi :lang="locale === 'fa' && book?.titleFa ? 'fa' : 'en'">{{ title }}</bdi></h1>
    <p v-if="description" class="mb-4 text-sm text-muted">{{ description }}</p>
    <div v-if="catalog.snapshot?.units.length" class="mb-6 flex flex-wrap gap-3">
      <RouterLink class="btn btn-primary" :to="{ name: 'review' }">{{ t('unit.startReview') }}</RouterLink>
      <RouterLink class="btn" :to="{ name: 'practice' }">{{ t('unit.startPractice') }}</RouterLink>
    </div>
    <SkeletonRows v-if="catalog.status === 'loading' || catalog.status === 'idle'" :count="8" :row-height="80" />
    <StateMessage v-else-if="catalog.status === 'error'" kind="error" :title="t('unit.listErrorTitle')" :body="t('common.reloadHint')" />
    <StateMessage v-else-if="!catalog.snapshot?.units.length" kind="empty" :title="t('unit.emptyTitle')" :body="t('unit.emptyBody')" />
    <ul v-else class="card divide-y divide-line">
      <li v-for="summary in catalog.snapshot.units" :key="summary.unit.id">
        <RouterLink class="flex min-h-20 items-center gap-4 px-4 py-3" :to="{ name: 'unit', params: { unitId: summary.unit.id } }">
          <NumberBadge class="size-14 shrink-0" :value="summary.unit.order" />
          <span class="min-w-0 flex-1">
            <span class="block truncate font-medium">{{ unitTitle(summary.unit.title) }}</span>
            <span class="text-sm text-muted">{{ t('common.words', { n: summary.total }, summary.total) }}</span>
          </span>
          <span class="w-24 shrink-0">
            <span class="block text-end text-sm tabular-nums">{{ summary.known }} / {{ summary.total }}</span>
            <span class="bar mt-1 block"><span :style="{ inlineSize: `${summary.total ? (summary.known / summary.total) * 100 : 0}%` }" /></span>
          </span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>