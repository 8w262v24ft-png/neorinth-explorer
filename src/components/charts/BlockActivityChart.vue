<script lang="ts" setup>
import { computed, ref } from 'vue';
import dayjs from 'dayjs';
import { useElementSize } from '@vueuse/core';
import { useBaseStore } from '@/stores';

const base = useBaseStore();
const tab = ref<'time' | 'txs'>('time');
const box = ref<HTMLElement | null>(null);
const { width } = useElementSize(box);
const H = 236;
const top = 26;
const bottom = 24;

const points = computed(() => {
  const b = base.recents.filter((x) => x?.block?.header?.height);
  if (tab.value === 'txs') return b.map((x) => ({ h: x.block.header.height, v: x.block.data.txs.length }));
  return b.slice(1).map((x, i) => {
    const prev = b[i].block.header;
    const blocks = Number(x.block.header.height) - Number(prev.height) || 1;
    return { h: x.block.header.height, v: dayjs(x.block.header.time).diff(prev.time) / 1000 / blocks };
  });
});
const max = computed(() => Math.max(...points.value.map((p) => p.v), 0));
const fmt = (v: number) => (tab.value === 'txs' ? String(v) : `${v.toFixed(2)} s`);
const y = (v: number) => top + (H - top - bottom) * (1 - v / (max.value * 1.1 || 1));
const step = computed(() => (width.value || 1) / Math.max(1, points.value.length));
const line = computed(() => points.value.map((p, i) => `${(step.value * (i + 0.5)).toFixed(1)},${y(p.v).toFixed(1)}`));
const area = computed(() => {
  const n = points.value.length;
  return `${step.value * 0.5},${H - bottom} ${line.value.join(' ')} ${step.value * (n - 0.5)},${H - bottom}`;
});
</script>
<template>
  <div>
    <div class="flex flex-wrap items-center justify-between gap-2 mb-2">
      <h2 class="text-lg font-semibold text-main">{{ $t('home.activity') }}</h2>
      <div class="flex p-1 rounded-md bg-base-200 text-sm font-medium">
        <button
          v-for="t in (['time', 'txs'] as const)"
          :key="t"
          type="button"
          class="px-3 h-9 rounded-sm"
          :class="tab === t ? 'bg-base-100 text-primary shadow' : 'text-secondary'"
          :aria-pressed="tab === t"
          @click="tab = t"
        >
          {{ $t(t === 'time' ? 'home.time_chart' : 'home.tx_chart') }}
        </button>
      </div>
    </div>
    <div ref="box">
      <svg
        v-if="points.length > 1"
        :viewBox="`0 0 ${width || 1} ${H}`"
        class="block w-full text-primary"
        :height="H"
        role="img"
        :aria-label="$t('home.activity')"
      >
        <line x1="0" :x2="width" :y1="H - bottom" :y2="H - bottom" stroke="var(--line)" />
        <template v-if="tab === 'time'">
          <polygon :points="area" fill="currentColor" opacity=".12" />
          <polyline :points="line.join(' ')" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        </template>
        <g v-for="(p, i) in points" :key="p.h">
          <rect
            v-if="tab === 'txs'"
            :x="step * (i + 0.2)"
            :y="y(p.v)"
            :width="step * 0.6"
            :height="H - bottom - y(p.v)"
            fill="currentColor"
          />
          <rect :x="step * i" y="0" :width="step" :height="H" fill="transparent">
            <title>#{{ p.h }}: {{ fmt(p.v) }}</title>
          </rect>
        </g>
        <g fill="var(--text-secondary)" font-size="12">
          <text x="0" y="13">max {{ fmt(max) }}</text>
          <text x="0" :y="H - 6">#{{ points[0].h }}</text>
          <text :x="width" :y="H - 6" text-anchor="end">#{{ points[points.length - 1].h }}</text>
        </g>
      </svg>
      <div v-else class="flex justify-center items-center" :style="{ height: `${H}px` }">
        <span class="loading loading-spinner text-primary"></span>
      </div>
    </div>
  </div>
</template>
