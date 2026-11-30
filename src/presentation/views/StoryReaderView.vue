<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterLink, useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { ArrowLeft, BookMarked, CheckCircle2, ChevronDown, HelpCircle, Square, Volume2, X } from '@lucide/vue';
import { container } from '@/container';
import type { OnlineWordDetail } from '@/data/dictionary/DictionaryService';
import type { DictionaryEntry } from '@/domain/stories/models';
import StateMessage from '@/presentation/components/StateMessage.vue';
import { useAudio } from '@/presentation/composables/useAudio';
import { useStoriesStore } from '@/presentation/stores/stories';

interface WordToken {
  readonly text: string;
  readonly clickable: boolean;
}

const { t } = useI18n();
const route = useRoute();
const store = useStoriesStore();
const audio = useAudio();

const storyId = computed(() => String(route.params.storyId));
const story = computed(() => store.current);
const isRead = computed(() => store.readIds.has(storyId.value));
const largeText = ref(false);
const showGlossary = ref(false);
const activeSectionAudio = ref<number | null>(null);
const revealedAnswers = ref(new Set<number>());

// Word lookup state
const selectedWord = ref('');
const lookupEntry = ref<DictionaryEntry | null>(null);
const onlineDetail = ref<OnlineWordDetail | null>(null);
const lookupLoading = ref(false);

const canSpeak = computed(() => container.audio.canSpeak());

function tokenizeParagraph(text: string): WordToken[] {
  return text
    .split(/([A-Za-z][A-Za-z'’-]*)/g)
    .filter(Boolean)
    .map((part) => ({
      text: part,
      clickable: /^[A-Za-z][A-Za-z'’-]*$/.test(part),
    }));
}

async function inspectWord(raw: string): Promise<void> {
  const clean = raw.replace(/^['’]+|['’]+$/g, '');
  if (!clean) return;
  selectedWord.value = clean;
  lookupEntry.value = null;
  onlineDetail.value = null;
  lookupLoading.value = true;
  try {
    const [local, online] = await Promise.all([
      container.dictionary.lookup(clean),
      container.dictionary.fetchOnline(clean),
    ]);
    lookupEntry.value = local;
    onlineDetail.value = online;
  } finally {
    lookupLoading.value = false;
  }
}

function toggleSectionSpeech(sectionIndex: number, text: string): void {
  if (activeSectionAudio.value === sectionIndex && audio.state.value.status === 'playing') {
    audio.stop();
    activeSectionAudio.value = null;
    return;
  }
  activeSectionAudio.value = sectionIndex;
  audio.speak(text);
}

function speakSelected(): void {
  const onlineAudio = onlineDetail.value?.audioUrl;
  if (onlineAudio) void audio.play(onlineAudio);
  else audio.speak(lookupEntry.value?.w ?? selectedWord.value);
}

function toggleAnswer(questionId: number): void {
  const next = new Set(revealedAnswers.value);
  if (next.has(questionId)) next.delete(questionId);
  else next.add(questionId);
  revealedAnswers.value = next;
}

onMounted(() => {
  void store.openStory(storyId.value);
});

onBeforeUnmount(() => {
  audio.stop();
});
</script>

<template>
  <div class="mx-auto w-full max-w-3xl px-4 py-6 md:px-8 md:py-10">
    <header class="mb-6 flex flex-wrap items-center justify-between gap-3">
      <RouterLink class="inline-flex min-h-11 items-center gap-2 text-sm text-muted" :to="{ name: 'stories' }">
        <ArrowLeft class="size-4 rtl:-scale-x-100" aria-hidden="true" /> {{ t('stories.backToList') }}
      </RouterLink>
      <div class="flex items-center gap-2">
        <button type="button" class="btn text-sm" @click="largeText = !largeText">
          {{ largeText ? t('stories.normalText') : t('stories.largeText') }}
        </button>
        <button
          v-if="story"
          type="button"
          class="btn text-sm"
          :class="{ 'btn-primary': isRead }"
          @click="store.toggleRead(story.id)"
        >
          <CheckCircle2 class="size-4" aria-hidden="true" />
          {{ isRead ? t('stories.completed') : t('stories.markRead') }}
        </button>
      </div>
    </header>

    <div v-if="store.readerStatus === 'loading'" class="space-y-4" aria-hidden="true">
      <div class="skeleton h-10 w-2/3" />
      <div v-for="n in 4" :key="n" class="skeleton h-28 w-full rounded-xl" />
    </div>
    <StateMessage v-else-if="store.readerStatus === 'error' || !story" kind="error" :title="t('stories.errorTitle')" :body="t('common.reloadHint')" />

    <template v-else>
      <div class="mb-6">
        <h1 class="font-display text-title font-semibold" lang="en" dir="ltr">{{ story.title }}</h1>
        <p class="mt-1 text-sm text-muted">
          {{ t(`stories.levels.${story.level}`) }} · <bdi lang="en" dir="ltr">{{ story.origin }}</bdi> · {{ t('stories.minutes', { n: story.readingMinutes }) }}
        </p>
        <p class="mt-2 text-xs text-muted">{{ t('stories.tapWordHint') }}</p>
      </div>

      <article class="space-y-6">
        <section
          v-for="section in story.sections"
          :key="section.index"
          class="card p-5 md:p-6"
        >
          <div class="mb-3 flex items-center justify-between gap-2">
            <span class="text-xs font-medium text-muted">{{ t('stories.sectionLabel', { n: section.index }) }}</span>
            <button
              v-if="canSpeak"
              type="button"
              class="btn min-h-9 px-3 py-1 text-xs"
              @click="toggleSectionSpeech(section.index, section.text)"
            >
              <Square v-if="activeSectionAudio === section.index && audio.state.value.status === 'playing'" class="size-3.5" aria-hidden="true" />
              <Volume2 v-else class="size-3.5" aria-hidden="true" />
              {{ activeSectionAudio === section.index && audio.state.value.status === 'playing' ? t('stories.stopAudio') : t('stories.listenSection') }}
            </button>
          </div>
          <div class="space-y-4 font-display leading-relaxed" :class="largeText ? 'text-xl' : 'text-lg'" lang="en" dir="ltr">
            <p v-for="(paragraph, pIdx) in section.paragraphs" :key="pIdx">
              <template v-for="(token, tIdx) in tokenizeParagraph(paragraph)" :key="tIdx">
                <button
                  v-if="token.clickable"
                  type="button"
                  class="inline cursor-pointer rounded px-0.5 transition-colors hover:bg-[color-mix(in_srgb,var(--accent)_16%,transparent)] focus-visible:bg-[color-mix(in_srgb,var(--accent)_16%,transparent)]"
                  @click="inspectWord(token.text)"
                >{{ token.text }}</button>
                <template v-else>{{ token.text }}</template>
              </template>
            </p>
          </div>
        </section>
      </article>

      <!-- Story Glossary -->
      <section v-if="story.glossary.length" class="card mt-8 p-5">
        <button
          type="button"
          class="flex w-full cursor-pointer items-center justify-between gap-2 text-start font-medium"
          :aria-expanded="showGlossary"
          @click="showGlossary = !showGlossary"
        >
          <span class="inline-flex items-center gap-2"><BookMarked class="size-5 text-accent" aria-hidden="true" /> {{ t('stories.glossaryTitle', { n: story.glossary.length }) }}</span>
          <ChevronDown class="size-5 transition-transform" :class="{ 'rotate-180': showGlossary }" aria-hidden="true" />
        </button>
        <ul v-if="showGlossary" class="mt-4 divide-y divide-line border-t border-line">
          <li v-for="item in story.glossary" :key="item.word" class="flex flex-wrap items-baseline justify-between gap-2 py-2.5">
            <div class="min-w-0" lang="en" dir="ltr">
              <button type="button" class="font-display font-semibold hover:underline" @click="inspectWord(item.word)">{{ item.word }}</button>
              <span v-if="item.ipa" class="ms-2 text-xs text-muted">{{ item.ipa }}</span>
              <span v-if="item.pos" class="ms-2 text-xs text-muted italic">{{ item.pos }}</span>
            </div>
            <span class="text-sm" lang="fa" dir="rtl">{{ item.fa }}</span>
          </li>
        </ul>
      </section>

      <!-- Reading Comprehension Q&A -->
      <section v-if="story.questions.length" class="mt-8" aria-labelledby="story-qa-title">
        <h2 id="story-qa-title" class="mb-4 flex items-center gap-2 font-display text-xl font-semibold">
          <HelpCircle class="size-5 text-accent" aria-hidden="true" /> {{ t('stories.comprehensionTitle') }}
        </h2>
        <ul class="space-y-3">
          <li v-for="q in story.questions" :key="q.id" class="card p-4">
            <p class="font-medium" lang="en" dir="ltr">{{ q.question }}</p>
            <div class="mt-3">
              <button type="button" class="btn text-xs" @click="toggleAnswer(q.id)">
                {{ revealedAnswers.has(q.id) ? t('stories.hideAnswer') : t('stories.showAnswer') }}
              </button>
              <div v-if="revealedAnswers.has(q.id)" class="mt-2 rounded-lg bg-[color-mix(in_srgb,var(--accent)_8%,transparent)] p-3 text-sm" lang="en" dir="ltr">
                <p v-for="(ans, idx) in q.answers" :key="idx">• {{ ans }}</p>
              </div>
            </div>
          </li>
        </ul>
      </section>
    </template>

    <!-- Floating Word Lookup Card -->
    <aside
      v-if="selectedWord"
      role="dialog"
      :aria-label="selectedWord"
      class="card fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-xl border-2 border-accent p-4 shadow-lg md:bottom-6"
    >
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0" lang="en" dir="ltr">
          <div class="flex flex-wrap items-baseline gap-2">
            <h3 class="font-display text-xl font-semibold">{{ lookupEntry?.w ?? selectedWord }}</h3>
            <span v-if="lookupEntry?.ipa || onlineDetail?.ipa" class="text-sm text-muted">{{ lookupEntry?.ipa || onlineDetail?.ipa }}</span>
            <span v-if="lookupEntry?.pos" class="text-xs text-muted italic">{{ lookupEntry.pos }}</span>
          </div>
        </div>
        <div class="flex items-center gap-1">
          <button v-if="canSpeak || onlineDetail?.audioUrl" type="button" class="icon-btn" :aria-label="t('word.play', { word: selectedWord })" @click="speakSelected">
            <Volume2 class="size-5" aria-hidden="true" />
          </button>
          <button type="button" class="icon-btn" :aria-label="t('common.close')" @click="selectedWord = ''">
            <X class="size-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      <p v-if="lookupLoading" class="mt-2 text-sm text-muted">{{ t('common.loading') }}</p>
      <template v-else>
        <p v-if="lookupEntry?.fa.length" class="mt-2 text-base font-medium" lang="fa" dir="rtl">
          {{ lookupEntry.fa.join('، ') }}
        </p>
        <p v-if="lookupEntry?.def" class="mt-1 text-sm text-muted" lang="en" dir="ltr">{{ lookupEntry.def }}</p>
        <div v-else-if="onlineDetail?.meanings.length" class="mt-1 space-y-1 text-sm text-muted" lang="en" dir="ltr">
          <p v-for="(m, idx) in onlineDetail.meanings.slice(0, 2)" :key="idx">
            <span v-if="m.pos" class="italic">{{ m.pos }}: </span>{{ m.definition }}
          </p>
        </div>
        <p v-if="!lookupEntry && !onlineDetail" class="mt-2 text-sm text-muted">{{ t('stories.wordNotFound') }}</p>
      </template>
    </aside>
  </div>
</template>
