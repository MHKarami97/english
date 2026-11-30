<script setup lang="ts">
import { computed, onMounted, shallowRef } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { BookOpen } from '@lucide/vue';
import { container } from '@/container';
import type { LibrarySnapshot } from '@/application/LibraryService';
import type { BookRef } from '@/domain/entities';
import { bookNumber } from '@/domain/books/bookNumber';
import NumberBadge from '@/presentation/components/NumberBadge.vue';
import StateMessage from '@/presentation/components/StateMessage.vue';
import { useBooksStore } from '@/presentation/stores/books';
import FavoritesView from './FavoritesView.vue';

const { t, locale } = useI18n();
const route = useRoute();
const books = useBooksStore();
const snapshots = shallowRef<ReadonlyMap<string, LibrarySnapshot>>(new Map());
const tab = computed(() => {
  if (route.query.tab === 'favorites') return 'favorites';
  if (route.query.tab === 'packs') return 'packs';
  return 'books';
});

const bookItems = computed(() => books.books.filter((b) => !b.category || b.category === 'books'));
const packItems = computed(() => books.books.filter((b) => b.category && b.category !== 'books'));
const visibleItems = computed(() => (tab.value === 'packs' ? packItems.value : bookItems.value));

function titleOf(book: BookRef): string {
  return locale.value === 'fa' && book.titleFa ? book.titleFa : book.title;
}

function descriptionOf(book: BookRef): string {
  return locale.value === 'fa' && book.descriptionFa ? book.descriptionFa : (book.description ?? '');
}

function summaryOf(snapshot: LibrarySnapshot): string {
  return t('library.summary', {
    units: t('unit.count', { n: snapshot.units.length }, snapshot.units.length),
    words: t('common.words', { n: snapshot.totalWords }, snapshot.totalWords),
  });
}

onMounted(async () => {
  const entries = await Promise.all(
    books.books.map(async (book) => [book.id, await container.library.snapshot(book.id)] as const),
  );
  snapshots.value = new Map(entries);
});
</script>

<template>
  <div class="mx-auto w-full max-w-3xl px-4 py-6 md:px-8 md:py-10">
    <h1 class="mb-4 font-display text-title font-semibold">{{ t('library.title') }}</h1>

    <nav class="mb-6 inline-flex flex-wrap rounded-lg border border-line bg-surface p-1" :aria-label="t('library.sections')">
      <RouterLink
        :to="{ name: 'library' }"
        class="grid min-h-10 min-w-20 place-items-center rounded-md px-3 text-sm"
        :class="tab === 'books' ? 'bg-accent text-[var(--on-accent)]' : 'text-muted'"
        :aria-current="tab === 'books' ? 'page' : undefined"
      >
        {{ t('library.tabBooks') }}
      </RouterLink>
      <RouterLink
        :to="{ name: 'library', query: { tab: 'packs' } }"
        class="grid min-h-10 min-w-24 place-items-center rounded-md px-3 text-sm"
        :class="tab === 'packs' ? 'bg-accent text-[var(--on-accent)]' : 'text-muted'"
        :aria-current="tab === 'packs' ? 'page' : undefined"
      >
        {{ t('library.tabPacks') }}
      </RouterLink>
      <RouterLink
        :to="{ name: 'library', query: { tab: 'favorites' } }"
        class="grid min-h-10 min-w-24 place-items-center rounded-md px-3 text-sm"
        :class="tab === 'favorites' ? 'bg-accent text-[var(--on-accent)]' : 'text-muted'"
        :aria-current="tab === 'favorites' ? 'page' : undefined"
      >
        {{ t('library.tabFavorites') }}
      </RouterLink>
    </nav>

    <FavoritesView v-if="tab === 'favorites'" />
    <template v-else>
      <RouterLink
        v-if="tab === 'packs'"
        :to="{ name: 'stories' }"
        class="card mb-5 flex items-center gap-4 p-4 transition-colors hover:border-muted"
      >
        <span class="grid size-12 shrink-0 place-items-center rounded-lg bg-[color-mix(in_srgb,var(--accent)_12%,transparent)] text-accent">
          <BookOpen class="size-6" aria-hidden="true" />
        </span>
        <span class="min-w-0 flex-1">
          <span class="block font-display text-lg font-semibold">{{ t('library.storiesBannerTitle') }}</span>
          <span class="block text-sm text-muted">{{ t('library.storiesBannerBody') }}</span>
        </span>
      </RouterLink>

      <StateMessage v-if="visibleItems.length === 0" kind="empty" :title="t('library.emptyTitle')" :body="t('library.emptyBody')" />
      <ul v-else class="divide-y divide-line border-y border-line">
        <li v-for="(book, index) in visibleItems" :key="book.id">
          <RouterLink class="flex min-h-16 items-center gap-4 py-3" :to="{ name: 'units', params: { bookId: book.id } }">
            <NumberBadge class="size-12 shrink-0" :value="bookNumber(book.id, index)" />
            <span class="min-w-0 flex-1">
              <span class="block font-display text-xl font-semibold">
                <bdi :lang="locale === 'fa' && book.titleFa ? 'fa' : 'en'">{{ titleOf(book) }}</bdi>
              </span>
              <span v-if="descriptionOf(book)" class="block text-xs text-muted">{{ descriptionOf(book) }}</span>
              <span v-if="snapshots.get(book.id)?.totalWords" class="text-sm text-muted">
                {{ summaryOf(snapshots.get(book.id)!) }}
              </span>
              <span v-else-if="!snapshots.has(book.id)" class="skeleton mt-1 block h-4 w-32" aria-hidden="true" />
            </span>
            <span v-if="snapshots.get(book.id)?.totalWords" class="shrink-0 text-sm text-known tabular-nums">
              {{ t('library.known', { n: snapshots.get(book.id)?.knownWords ?? 0 }) }}
            </span>
          </RouterLink>
        </li>
      </ul>
    </template>
  </div>
</template>