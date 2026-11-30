<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { RouterLink } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { BookOpen, CheckCircle2, Clock, HelpCircle } from '@lucide/vue';
import type { StoryLevel } from '@/domain/stories/models';
import StateMessage from '@/presentation/components/StateMessage.vue';
import { useStoriesStore } from '@/presentation/stores/stories';

type FilterLevel = 'all' | StoryLevel;

const { t } = useI18n();
const store = useStoriesStore();
const level = ref<FilterLevel>('all');
const query = ref('');

const levels: readonly FilterLevel[] = ['all', 'beginner', 'intermediate', 'advanced'];

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase();
  return store.stories.filter((story) => {
    if (level.value !== 'all' && story.level !== level.value) return false;
    if (q && !story.title.toLowerCase().includes(q) && !story.origin.toLowerCase().includes(q)) return false;
    return true;
  });
});

onMounted(() => {
  void store.loadList();
});
</script>

<template>
  <div class="mx-auto w-full max-w-4xl px-4 py-6 md:px-8 md:py-10">
    <header class="mb-6">
      <h1 class="font-display text-title font-semibold">{{ t('stories.title') }}</h1>
      <p class="mt-1 text-sm text-muted">{{ t('stories.subtitle') }}</p>
    </header>

    <div class="mb-6 space-y-3">
      <input
        v-model="query"
        type="search"
        dir="auto"
        :placeholder="t('stories.searchPlaceholder')"
        class="min-h-11 w-full rounded-lg border border-line bg-surface px-4"
      />
      <div class="inline-flex flex-wrap rounded-lg border border-line bg-surface p-1" role="tablist">
        <button
          v-for="item in levels"
          :key="item"
          type="button"
          class="min-h-10 cursor-pointer rounded-md px-3 text-sm"
          :class="level === item ? 'bg-accent text-[var(--on-accent)]' : 'text-muted'"
          @click="level = item"
        >
          {{ t(`stories.levels.${item}`) }}
        </button>
      </div>
    </div>

    <div v-if="store.status === 'loading'" class="space-y-3" aria-hidden="true">
      <div v-for="n in 6" :key="n" class="skeleton h-28 w-full rounded-xl" />
    </div>
    <StateMessage v-else-if="store.status === 'error'" kind="error" :title="t('stories.errorTitle')" :body="t('common.reloadHint')" />
    <StateMessage v-else-if="filtered.length === 0" kind="empty" :title="t('stories.emptyTitle')" :body="t('stories.emptyBody')" />

    <ul v-else class="grid gap-4 sm:grid-cols-2">
      <li v-for="story in filtered" :key="story.id">
        <RouterLink
          class="card flex h-full flex-col justify-between gap-3 p-4 transition-colors hover:border-muted"
          :to="{ name: 'story-reader', params: { storyId: story.id } }"
        >
          <div>
            <div class="flex items-start justify-between gap-2">
              <h2 class="font-display text-lg font-semibold" lang="en" dir="ltr">{{ story.title }}</h2>
              <CheckCircle2 v-if="store.readIds.has(story.id)" class="size-5 shrink-0 text-known" :aria-label="t('stories.completed')" />
            </div>
            <p class="mt-1 text-xs text-muted">
              {{ t(`stories.levels.${story.level}`) }} · <bdi lang="en" dir="ltr">{{ story.origin }}</bdi>
            </p>
            <p class="mt-2 line-clamp-3 text-sm text-muted" lang="en" dir="ltr">{{ story.excerpt }}</p>
          </div>
          <div class="flex flex-wrap items-center gap-4 text-xs text-muted">
            <span class="inline-flex items-center gap-1"><Clock class="size-3.5" aria-hidden="true" /> {{ t('stories.minutes', { n: story.readingMinutes }) }}</span>
            <span class="inline-flex items-center gap-1"><BookOpen class="size-3.5" aria-hidden="true" /> {{ t('stories.wordsCount', { n: story.wordCount }) }}</span>
            <span class="inline-flex items-center gap-1"><HelpCircle class="size-3.5" aria-hidden="true" /> {{ t('stories.questionsCount', { n: story.questionCount }) }}</span>
          </div>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>
