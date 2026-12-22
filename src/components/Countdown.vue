<script lang="ts" setup>
import { computed, onUnmounted, ref, watch } from 'vue';

const props = defineProps({
  time: { type: Number },
  css: { type: String },
});

const left = ref(0);
let end = 0;
const tick = () => (left.value = Math.max(0, Math.round((end - Date.now()) / 1000)));
watch(
  () => props.time,
  (time) => {
    end = Date.now() + (time || 0);
    tick();
  },
  { immediate: true }
);
const timer = setInterval(tick, 1000);
onUnmounted(() => clearInterval(timer));

const days = computed(() => Math.floor(left.value / 86400));
const hours = computed(() => Math.floor(left.value / 3600) % 24);
const minutes = computed(() => Math.floor(left.value / 60) % 60);
const seconds = computed(() => left.value % 60);
</script>
<template>
  <div v-if="time" class="countdown-container justify-items-center">
    <span class="text-primary font-bold" :class="css">{{ days }}</span> {{ $t('ui.days') }}
    <span class="text-primary font-bold" :class="css">{{ hours }}</span> {{ $t('ui.hours') }}
    <span class="text-primary font-bold" :class="css">{{ minutes }}</span> {{ $t('ui.minutes') }}
    <span class="text-primary font-bold w-40" :class="css">
      <Transition name="slide-up">
        <span v-if="seconds % 2 === 0" class="countdown">{{ seconds }}</span>
        <span v-else class="countdown">{{ seconds }}</span>
      </Transition>
    </span>
    <span class="ml-10">{{ $t('ui.seconds') }}</span>
  </div>
</template>

<style>
.countdown-container {
  display: inline-flexbox;
  position: relative;
}

.countdown {
  position: absolute;
  width: 45%;
  text-align: right;
  float: right;
}
</style>
