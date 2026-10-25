<script setup lang="ts">
import { computed } from 'vue';

const props = defineProps<{ value: number }>();

const label = computed(() => String(props.value));
const fontSize = computed(() => {
  const digits = label.value.length;
  if (digits <= 1) return 30;
  return digits === 2 ? 26 : 20;
});
</script>

<template>
  <svg class="number-badge" viewBox="0 0 56 56" aria-hidden="true" focusable="false">
    <rect class="number-badge-bg" x="1" y="1" width="54" height="54" rx="12" />
    <text class="number-badge-text" x="28" y="28" text-anchor="middle" dominant-baseline="central" :font-size="fontSize">{{ label }}</text>
  </svg>
</template>

<style scoped>
.number-badge-bg {
  fill: color-mix(in srgb, var(--accent) 12%, transparent);
  stroke: color-mix(in srgb, var(--accent) 40%, transparent);
  stroke-width: 1.5;
}

.number-badge-text {
  fill: var(--accent);
  font-family: var(--font-ui);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
</style>
