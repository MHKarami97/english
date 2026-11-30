<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { Volume2 } from '@lucide/vue';
import { container } from '@/container';
import type { Word } from '@/domain/entities';
import { directionOf, resolveInitialLocale } from '@/domain/i18n/locale';
import { slideSign, stepForSwipe, type CardStep } from '@/domain/i18n/cardNavigation';
import { CardSlideAnimator } from '@/presentation/animation/CardSlideAnimator';
import ExampleSentence from './ExampleSentence.vue';
import MediaImage from './MediaImage.vue';

const SWIPE_DISTANCE = 72;
const SWIPE_HINT_DISTANCE = 36;
const MAX_DRAG = 120;

const props = withDefaults(
  defineProps<{ word: Word; flipped: boolean; swipeable: boolean; audioFailed: boolean; step?: CardStep; canStep?: (step: CardStep) => boolean }>(),
  { step: 'next', canStep: undefined },
);
const emit = defineEmits<{ flip: []; play: []; swipe: [step: CardStep] }>();
const { t, locale } = useI18n();
const direction = computed(() => directionOf(resolveInitialLocale(locale.value)));

const stage = ref<HTMLElement | null>(null);
const drag = ref<HTMLElement | null>(null);
const hasAudio = computed(() => container.media.audio(props.word) !== null || container.audio.canSpeak());
const instant = ref(false);
const animator = new CardSlideAnimator();

let pointerId: number | null = null;
let startX = 0;
let startY = 0;
let deltaX = 0;
let tracking = false;
let suppressClick = false;
let exiting = false;

function onPointerDown(event: PointerEvent): void {
  if (!props.swipeable || exiting || event.pointerType === 'mouse' || pointerId !== null) return;
  pointerId = event.pointerId;
  tracking = true;
  suppressClick = false;
  startX = event.clientX;
  startY = event.clientY;
  deltaX = 0;
  stage.value?.setPointerCapture(event.pointerId);
}

function onPointerMove(event: PointerEvent): void {
  if (!tracking || !drag.value || event.pointerId !== pointerId) return;
  deltaX = event.clientX - startX;
  if (Math.abs(event.clientY - startY) > Math.abs(deltaX)) return;
  const limited = Math.max(-MAX_DRAG, Math.min(MAX_DRAG, deltaX));
  drag.value.style.transition = 'none';
  drag.value.style.transform = `translate3d(${limited}px, 0, 0)`;
  drag.value.dataset.swipe = Math.abs(limited) > SWIPE_HINT_DISTANCE ? 'commit' : '';
}

function endDrag(commit: boolean, event?: PointerEvent): void {
  if (!tracking) return;
  tracking = false;
  if (event?.pointerId === pointerId) stage.value?.releasePointerCapture(event.pointerId);
  pointerId = null;
  if (Math.abs(deltaX) > 10) suppressClick = true;

  const step = stepForSwipe(deltaX < 0 ? 'left' : 'right', direction.value);
  const committed = commit && Math.abs(deltaX) >= SWIPE_DISTANCE && (props.canStep?.(step) ?? true);
  if (committed) void commitSwipe(step);
  else resetDrag();
}

function resetDrag(): void {
  if (!drag.value) return;
  drag.value.style.transition = '';
  drag.value.style.transform = '';
  drag.value.dataset.swipe = '';
}

async function commitSwipe(step: CardStep): Promise<void> {
  const element = drag.value;
  if (!element) {
    emit('swipe', step);
    return;
  }
  exiting = true;
  const fromX = Math.max(-MAX_DRAG, Math.min(MAX_DRAG, deltaX));
  const exitSign = slideSign(step, direction.value) === 1 ? -1 : 1;
  resetDrag();
  element.style.transition = 'none';
  const wordId = props.word.id;
  try {
    await animator.exit(element, fromX, exitSign);
  } finally {
    exiting = false;
  }
  emit('swipe', step);
  await nextTick();
  if (props.word.id === wordId) animator.cancel(element);
}

watch(
  () => props.word.id,
  async () => {
    const element = drag.value;
    if (!element) return;
    instant.value = true;
    await nextTick();
    animator.enter(element, slideSign(props.step, direction.value));
    requestAnimationFrame(() => {
      instant.value = false;
    });
  },
);

function onStageClick(): void {
  if (suppressClick) {
    suppressClick = false;
    return;
  }
  emit('flip');
}

defineExpose({ focus: () => stage.value?.focus() });
</script>

<template>
  <div
    ref="stage"
    class="stage relative mx-auto grid w-full max-w-full place-items-center overflow-hidden"
    tabindex="-1"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="endDrag(true, $event)"
    @pointercancel="endDrag(false, $event)"
    @click="onStageClick"
  >
    <div ref="drag" class="drag w-full will-change-transform">
      <div class="flip w-full" :class="{ 'flip-instant': instant }" :data-flipped="flipped">
        <div class="face face-front w-full items-center justify-center overflow-x-hidden text-center" :inert="flipped">
          <MediaImage v-if="word.image" class="w-full max-w-full rounded-lg" :src="container.media.wordImage(word)" :width="4" :height="3" eager />
          <p class="headword max-w-full overflow-wrap-anywhere" lang="en" dir="ltr">{{ word.word }}</p>
          <p v-if="!word.image && word.pos" class="text-sm text-muted italic" lang="en" dir="ltr">{{ word.pos }}</p>
          <button type="button" class="btn max-w-full" :disabled="!hasAudio" @click.stop="emit('play')">
            <Volume2 class="size-5 shrink-0" aria-hidden="true" />
            <i18n-t keypath="word.play" tag="span" scope="global" class="min-w-0">
              <template #word><bdi lang="en" dir="ltr" class="max-w-full truncate">{{ word.word }}</bdi></template>
            </i18n-t>
          </button>
          <p v-if="audioFailed" class="text-sm text-muted" role="status">{{ t('word.audioOffline') }}</p>
        </div>
        <div class="face face-back w-full overflow-x-hidden">
          <div class="flex w-full min-w-0 flex-wrap items-baseline gap-x-3 text-start" lang="en" dir="ltr">
            <p class="headword !text-4xl min-w-0 break-words">{{ word.word }}</p>
            <p v-if="word.pos" class="text-muted italic">{{ word.pos }}</p>
          </div>
          <p v-if="word.ipa" class="ipa min-w-0 overflow-wrap-anywhere text-start" lang="en" dir="ltr">{{ word.ipa }}</p>
          <p v-if="word.translationFa" class="w-full rounded-lg border border-line bg-[color-mix(in_srgb,var(--accent)_7%,transparent)] px-3 py-2 text-start text-base font-medium" lang="fa" dir="rtl">{{ word.translationFa }}</p>
          <p v-if="word.definition" class="text-lead min-w-0 overflow-wrap-anywhere text-start" lang="en" dir="ltr">{{ word.definition }}</p>
          <div v-if="word.exampleSegments.length" lang="en" dir="ltr" class="min-w-0 text-start">
            <ExampleSentence class="border-s-2 border-line ps-4 text-lead" :segments="word.exampleSegments" />
          </div>
          <button type="button" class="btn mt-auto max-w-full self-start" :disabled="!hasAudio" @click.stop="emit('play')">
            <Volume2 class="size-5 shrink-0" aria-hidden="true" />
            <i18n-t keypath="word.play" tag="span" scope="global" class="min-w-0">
              <template #word><bdi lang="en" dir="ltr" class="max-w-full truncate">{{ word.word }}</bdi></template>
            </i18n-t>
          </button>
        </div>
      </div>
    </div>
  </div>
</template>