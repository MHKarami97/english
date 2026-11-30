<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef } from 'vue';
import { useI18n } from 'vue-i18n';
import { Globe, Volume2 } from '@lucide/vue';
import { container } from '@/container';
import type { OnlineWordDetail } from '@/data/dictionary/DictionaryService';
import type { DictionaryEntry } from '@/domain/stories/models';
import StateMessage from '@/presentation/components/StateMessage.vue';
import { useAudio } from '@/presentation/composables/useAudio';

const { t } = useI18n();
const audio = useAudio();
const query = ref('');
const status = ref<'loading' | 'ready' | 'error'>('loading');
const results = shallowRef<readonly DictionaryEntry[]>([]);
const selected = shallowRef<DictionaryEntry | null>(null);
const onlineDetail = shallowRef<OnlineWordDetail | null>(null);
const onlineLoading = ref(false);
let timer: ReturnType<typeof setTimeout> | undefined;

async function runSearch(): Promise<void> {
  if (status.value !== 'ready') return;
  const q = query.value.trim();
  onlineDetail.value = null;
  if (!q) {
    results.value = [];
    selected.value = null;
    return;
  }
  results.value = await container.dictionary.search(q, 40);
  selected.value = results.value[0] ?? null;
}

function onInput(): void {
  clearTimeout(timer);
  timer = setTimeout(() => void runSearch(), 140);
}

async function selectEntry(entry: DictionaryEntry): Promise<void> {
  selected.value = entry;
  onlineDetail.value = null;
}

async function lookupOnline(word: string): Promise<void> {
  onlineLoading.value = true;
  try {
    onlineDetail.value = await container.dictionary.fetchOnline(word);
  } finally {
    onlineLoading.value = false;
  }
}

function pronounce(word: string): void {
  const url = onlineDetail.value?.audioUrl;
  if (url) void audio.play(url);
  else audio.speak(word);
}

onMounted(async () => {
  try {
    await container.dictionary.ensureLoaded();
    status.value = 'ready';
  } catch {
    status.value = 'error';
  }
});

onBeforeUnmount(() => {
  clearTimeout(timer);
  audio.stop();
});
</script>

<template>
  <div class="mx-auto w-full max-w-4xl px-4 py-6 md:px-8 md:py-10">
    <header class="mb-6">
      <h1 class="font-display text-title font-semibold">{{ t('dictionary.title') }}</h1>
      <p class="mt-1 text-sm text-muted">{{ t('dictionary.subtitle') }}</p>
    </header>

    <form class="mb-6" role="search" @submit.prevent="runSearch">
      <label class="sr-only" for="dict-q">{{ t('dictionary.placeholder') }}</label>
      <input
        id="dict-q"
        v-model="query"
        type="search"
        dir="auto"
        autocomplete="off"
        :placeholder="t('dictionary.placeholder')"
        :disabled="status !== 'ready'"
        class="min-h-12 w-full rounded-lg border border-line bg-surface px-4"
        @input="onInput"
      />
    </form>

    <div v-if="status === 'loading'" class="space-y-3" aria-hidden="true">
      <div v-for="n in 5" :key="n" class="skeleton h-14 w-full" />
    </div>
    <StateMessage v-else-if="status === 'error'" kind="error" :title="t('dictionary.errorTitle')" :body="t('common.reloadHint')" />
    <StateMessage v-else-if="!query.trim()" kind="empty" :title="t('dictionary.emptyTitle')" :body="t('dictionary.emptyBody')" />
    <template v-else-if="results.length === 0">
      <StateMessage kind="empty" :title="t('search.noneTitle')" :body="t('search.noneBody')">
        <button type="button" class="btn" :disabled="onlineLoading" @click="lookupOnline(query)">
          <Globe class="size-4" aria-hidden="true" /> {{ t('dictionary.searchOnline') }}
        </button>
      </StateMessage>
      <div v-if="onlineDetail" class="card mt-4 p-4" lang="en" dir="ltr">
        <p class="font-display text-lg font-semibold">{{ query.trim() }} <span v-if="onlineDetail.ipa" class="text-sm font-normal text-muted">{{ onlineDetail.ipa }}</span></p>
        <ul class="mt-2 space-y-1 text-sm">
          <li v-for="(m, idx) in onlineDetail.meanings" :key="idx">
            <span v-if="m.pos" class="text-muted italic">{{ m.pos }}: </span>{{ m.definition }}
          </li>
        </ul>
      </div>
    </template>

    <div v-else class="grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <ul class="card max-h-[30rem] divide-y divide-line overflow-y-auto">
        <li v-for="entry in results" :key="entry.w">
          <button
            type="button"
            class="flex w-full cursor-pointer flex-col px-4 py-2.5 text-start transition-colors hover:bg-[color-mix(in_srgb,var(--ink)_4%,transparent)]"
            :class="{ 'bg-[color-mix(in_srgb,var(--accent)_10%,transparent)]': selected?.w === entry.w }"
            @click="selectEntry(entry)"
          >
            <span class="font-display font-semibold" lang="en" dir="ltr">{{ entry.w }}</span>
            <span class="truncate text-xs text-muted" lang="fa" dir="rtl">{{ entry.fa.slice(0, 2).join('، ') }}</span>
          </button>
        </li>
      </ul>

      <section v-if="selected" class="card p-5">
        <div class="flex items-start justify-between gap-3">
          <div lang="en" dir="ltr">
            <h2 class="font-display text-2xl font-semibold">{{ selected.w }}</h2>
            <p class="mt-1 text-sm text-muted">
              <span v-if="selected.ipa">{{ selected.ipa }}</span>
              <span v-if="selected.pos" class="ms-2 italic">{{ selected.pos }}</span>
            </p>
          </div>
          <button
            v-if="audio.canSpeak() || onlineDetail?.audioUrl"
            type="button"
            class="icon-btn"
            :aria-label="t('word.play', { word: selected.w })"
            @click="pronounce(selected.w)"
          >
            <Volume2 class="size-5" aria-hidden="true" />
          </button>
        </div>

        <div v-if="selected.fa.length" class="mt-4">
          <h3 class="text-xs font-medium text-muted">{{ t('dictionary.persianMeaning') }}</h3>
          <p class="mt-1 text-base font-medium" lang="fa" dir="rtl">{{ selected.fa.join('، ') }}</p>
        </div>

        <div v-if="selected.def" class="mt-4" lang="en" dir="ltr">
          <h3 class="text-xs font-medium text-muted">{{ t('dictionary.definition') }}</h3>
          <p class="mt-1 text-sm">{{ selected.def }}</p>
        </div>

        <div v-if="selected.ex" class="mt-4" lang="en" dir="ltr">
          <h3 class="text-xs font-medium text-muted">{{ t('dictionary.example') }}</h3>
          <p class="mt-1 border-s-2 border-line ps-3 text-sm text-muted">{{ selected.ex }}</p>
        </div>

        <div v-if="selected.col?.length" class="mt-4" lang="en" dir="ltr">
          <h3 class="text-xs font-medium text-muted">{{ t('dictionary.collocations') }}</h3>
          <div class="mt-1.5 flex flex-wrap gap-1.5">
            <span v-for="col in selected.col" :key="col" class="rounded-md border border-line px-2 py-0.5 text-xs">{{ col }}</span>
          </div>
        </div>

        <div v-if="selected.syn?.length" class="mt-4" lang="en" dir="ltr">
          <h3 class="text-xs font-medium text-muted">{{ t('dictionary.synonyms') }}</h3>
          <p class="mt-1 text-sm text-muted">{{ selected.syn.join(', ') }}</p>
        </div>

        <div class="mt-5 border-t border-line pt-4">
          <button type="button" class="btn text-xs" :disabled="onlineLoading" @click="lookupOnline(selected.w)">
            <Globe class="size-4" aria-hidden="true" /> {{ onlineLoading ? t('common.loading') : t('dictionary.moreOnline') }}
          </button>
          <ul v-if="onlineDetail?.meanings.length" class="mt-3 space-y-1.5 text-sm" lang="en" dir="ltr">
            <li v-for="(m, idx) in onlineDetail.meanings" :key="idx">
              <span v-if="m.pos" class="text-muted italic">{{ m.pos }}: </span>{{ m.definition }}
              <p v-if="m.example" class="text-xs text-muted">"{{ m.example }}"</p>
            </li>
          </ul>
        </div>
      </section>
    </div>
  </div>
</template>
