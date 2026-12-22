<script lang="ts" setup>
import { computed } from 'vue';

const props = withDefaults(
  defineProps<{
    parts: { value: number; label: string; color: string; opacity?: number }[];
    /** Opening angle in degrees; less than 360 leaves a gap at the bottom. */
    sweep?: number;
    width?: number;
    gap?: number;
  }>(),
  { sweep: 360, width: 15, gap: 0 }
);

const R = computed(() => 50 - props.width / 2);
const total = computed(() => props.parts.reduce((s, p) => s + Math.max(0, p.value || 0), 0));
const share = (v: number) => (total.value > 0 ? Math.max(0, v || 0) / total.value : 0);
const arcs = computed(() => {
  let at = 0;
  return props.parts
    .map((p) => {
      const size = share(p.value) * props.sweep;
      const arc = { ...p, share: share(p.value), from: at, size: Math.max(0, size - (size < props.sweep ? props.gap : 0)) };
      at += size;
      return arc;
    })
    .filter((a) => a.size > 0);
});
const START = computed(() => (props.sweep >= 360 ? 0 : -props.sweep / 2)); // degrees, 0 = top
const point = (deg: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(50 + R.value * Math.sin(a)).toFixed(3)} ${(50 - R.value * Math.cos(a)).toFixed(3)}`;
};
function path(from: number, size: number) {
  const a = START.value + from;
  const r = R.value;
  const half = `A${r} ${r} 0 0 1`; // two halves, so that a full circle works too
  return `M${point(a)}${half} ${point(a + size / 2)}${half} ${point(a + size)}`;
}
</script>
<template>
  <div class="relative">
    <svg class="block w-full" viewBox="0 0 100 100" role="img" :aria-label="parts.map((p) => p.label).join(', ')">
      <g fill="none" :stroke-width="width">
        <circle v-if="!arcs.length" cx="50" cy="50" :r="R" stroke="var(--line)" />
        <path
          v-for="(a, i) in arcs"
          :key="i"
          :d="path(a.from, a.size)"
          :style="{ stroke: a.color, opacity: a.opacity ?? 1 }"
        >
          <title>{{ a.label }}: {{ (a.share * 100).toFixed(1) }}%</title>
        </path>
      </g>
    </svg>
    <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
      <slot :total="total" />
    </div>
  </div>
</template>
