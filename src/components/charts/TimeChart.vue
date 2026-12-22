<script lang="ts" setup>
import { computed, ref } from 'vue';
import dayjs from 'dayjs';
import { useElementSize } from '@vueuse/core';
import { formatValue, type Bucket, type Unit } from '@/libs/stats';

const props = defineProps<{
  buckets: Bucket[];
  values: (number | null)[];
  unit: Unit;
  zero: boolean;
  label: string;
  height?: number;
}>();

const box = ref<HTMLElement | null>(null);
const { width } = useElementSize(box);
const H = computed(() => props.height || 190);
const TOP = 10;
const BOTTOM = 26;

const known = computed(() => props.values.filter((v): v is number => v !== null));
const scale = computed(() => {
  let min = Math.min(...known.value);
  let max = Math.max(...known.value);
  if (props.zero) min = 0;
  if (max === min) {
    const pad = Math.abs(max) * 0.1 || 1;
    max += pad;
    if (!props.zero) min -= pad;
  }
  const rough = (max - min) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  let step = [1, 2, 2.5, 5, 10].map((x) => x * power).find((x) => x >= rough * 0.999) || rough;
  if (props.unit === 'count' || props.unit === 'bytes') step = Math.max(1, Math.ceil(step));
  const from = Math.floor(min / step + 1e-9);
  const to = Math.ceil(max / step - 1e-9);
  const ticks = Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
  let digits = 0;
  while (digits < 10 && Math.abs(step * 10 ** digits - Math.round(step * 10 ** digits)) > 1e-6) digits++;
  return { ticks, digits, min: ticks[0], max: ticks[ticks.length - 1] };
});
const tickText = (v: number) =>
  v >= 1e6 && scale.value.max - scale.value.min >= 4e6
    ? `${(v / 1e6).toLocaleString('en-US')}M`
    : formatValue(v, props.unit, scale.value.digits);
const left = computed(() => Math.max(...scale.value.ticks.map((t) => tickText(t).length + (props.unit === 'percent' ? 1 : 0))) * 7 + 12);
const step = computed(() => Math.max(0, width.value - left.value - 12) / Math.max(1, props.values.length - 1));
const x = (i: number) => (props.values.length > 1 ? left.value + step.value * i : (left.value + width.value) / 2);
const y = (v: number) =>
  TOP + (H.value - TOP - BOTTOM) * (1 - (v - scale.value.min) / (scale.value.max - scale.value.min));

// Runs of periods that have a value. The last period is still running and gets a dashed line.
const last = computed(() => props.values.length - 1);
const runs = computed(() => {
  const out: number[][] = [];
  props.values.forEach((v, i) => {
    if (v === null) return;
    const run = out[out.length - 1];
    if (run && run[run.length - 1] === i - 1) run.push(i);
    else out.push([i]);
  });
  return out;
});
const path = (run: number[]) => run.map((i) => `${x(i).toFixed(1)},${y(props.values[i]!).toFixed(1)}`).join(' ');
const solid = computed(() => runs.value.map((r) => r.filter((i) => i !== last.value)).filter((r) => r.length > 1));
const dashed = computed(() => runs.value.filter((r) => r.length > 1 && r.includes(last.value)).map((r) => r.slice(-2)));
const dots = computed(() => runs.value.filter((r) => r.length === 1).map((r) => r[0]));

const span = computed(() => props.buckets[last.value].end - props.buckets[0].start);
const size = computed(() => props.buckets[0].end - props.buckets[0].start);
const DAY = 24 * 3600e3;
const timeFormat = computed(() => {
  if (size.value >= DAY) return span.value > 300 * DAY ? 'DD MMM YY' : 'DD MMM';
  return span.value > 1.5 * DAY ? 'DD MMM HH:mm' : 'HH:mm';
});
const xLabels = computed(() => {
  const every = Math.max(1, Math.ceil((timeFormat.value.length * 8 + 24) / (step.value || 1)));
  return props.values.map((_, i) => i).filter((i) => i % every === 0);
});
const anchor = (i: number) => (x(i) < left.value + 20 ? 'start' : x(i) > width.value - 34 ? 'end' : 'middle');

const active = ref<number | null>(null);
function point(e: PointerEvent) {
  const rect = (e.currentTarget as Element).getBoundingClientRect();
  const i = Math.round((e.clientX - rect.left - left.value) / (step.value || 1));
  active.value = Math.min(last.value, Math.max(0, i));
}
function move(by: number) {
  active.value = Math.min(last.value, Math.max(0, (active.value ?? last.value + (by < 0 ? 1 : 0)) + by));
}
const period = (b: Bucket) =>
  size.value >= DAY
    ? dayjs(b.start).format('DD MMM YYYY') + (size.value > DAY ? ` – ${dayjs(b.end - 1).format('DD MMM')}` : '')
    : `${dayjs(b.start).format('DD MMM HH:mm')} – ${dayjs(b.end).format('HH:mm')}`;
defineExpose({ period });
</script>
<template>
  <div ref="box" class="relative" :style="{ height: `${H}px` }">
    <p v-if="!known.length" class="h-full flex items-center justify-center text-sm text-secondary">
      {{ $t('stats.no_data') }}
    </p>
    <template v-else-if="width">
      <svg
        class="block text-primary outline-offset-4"
        style="touch-action: pan-y"
        :width="width"
        :height="H"
        role="img"
        tabindex="0"
        :aria-label="label"
        @pointermove="point"
        @pointerdown="point"
        @pointerleave="active = null"
        @blur="active = null"
        @keydown.left.prevent="move(-1)"
        @keydown.right.prevent="move(1)"
      >
        <g v-for="t in scale.ticks" :key="t">
          <line :x1="left" :x2="width" :y1="y(t)" :y2="y(t)" stroke="var(--line)" />
          <text :x="left - 8" :y="y(t) + 4" text-anchor="end" class="axis">{{ tickText(t) }}</text>
        </g>
        <text v-for="i in xLabels" :key="i" :x="x(i)" :y="H - 6" :text-anchor="anchor(i)" class="axis">
          {{ dayjs(buckets[i].start).format(timeFormat) }}
        </text>
        <template v-if="zero">
          <polygon
            v-for="r in solid"
            :key="r[0]"
            :points="`${x(r[0])},${y(scale.min)} ${path(r)} ${x(r[r.length - 1])},${y(scale.min)}`"
            fill="currentColor"
            opacity=".1"
          />
        </template>
        <g fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
          <polyline v-for="r in solid" :key="r[0]" :points="path(r)" />
          <polyline v-for="r in dashed" :key="r[0]" :points="path(r)" stroke-dasharray="5 5" />
        </g>
        <circle v-for="i in dots" :key="i" :cx="x(i)" :cy="y(values[i]!)" r="4" fill="currentColor" />
        <template v-if="active !== null">
          <line :x1="x(active)" :x2="x(active)" :y1="TOP" :y2="H - BOTTOM" stroke="var(--text-secondary)" />
          <circle
            v-if="values[active] !== null"
            :cx="x(active)"
            :cy="y(values[active]!)"
            r="5"
            fill="currentColor"
            class="ring"
            stroke-width="2"
          />
        </template>
      </svg>
      <div
        v-if="active !== null"
        class="tip"
        role="status"
        :style="x(active) > width / 2 ? { right: `${width - x(active) + 12}px` } : { left: `${x(active) + 12}px` }"
      >
        <b class="block text-main text-sm">{{ values[active] === null ? '–' : formatValue(values[active]!, unit) }}</b>
        <span class="text-secondary">{{ period(buckets[active]) }}</span>
        <span v-if="active === last" class="block text-secondary">{{ $t('stats.incomplete') }}</span>
      </div>
    </template>
  </div>
</template>
<style scoped>
@reference '../../style.css';
.axis {
  font-size: 12px;
  fill: var(--text-secondary);
}
.ring {
  stroke: var(--color-base-100);
}
.tip {
  @apply absolute top-1 z-10 pointer-events-none whitespace-nowrap rounded-sm bg-base-100 border border-line px-3 py-2 text-xs shadow-lg;
}
</style>
