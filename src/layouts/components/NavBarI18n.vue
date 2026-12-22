<script lang="ts" setup>
import { ref, watch } from 'vue';
import { Icon } from '@iconify/vue';
import { useI18n } from 'vue-i18n';

const i18nLangs: Array<{ label: string; i18nLang: string }> = [
  {
    label: 'English',
    i18nLang: 'en',
  },
  {
    label: 'Deutsch',
    i18nLang: 'de',
  },
];

let locale = ref(useI18n({ useScope: 'global' }).locale);
watch(locale, (val) => {
  document.documentElement.setAttribute('lang', val as string);
});

let currentLang = ref(String(locale.value));

watch(currentLang, (val: string) => {
  document.documentElement.setAttribute('lang', val as string);
});

const handleLangChange = (lang: string) => {
  locale.value = lang;
  currentLang.value = lang;
  localStorage.setItem('lang', lang);
};
</script>

<template>
  <div class="dropdown dropdown-bottom dropdown-end">
    <label tabindex="0" class="btn btn-ghost btn-circle btn-sm mx-1">
      <Icon icon="mdi-translate" class="text-2xl text-base-content/70" />
    </label>
    <ul tabindex="0" class="dropdown-content menu p-2 shadow bg-base-100 rounded-box w-40">
      <li v-for="lang in i18nLangs" :key="lang.i18nLang">
        <a
          class="hover:bg-active"
          :class="{ 'text-primary': currentLang === lang.i18nLang }"
          @click="handleLangChange(lang.i18nLang)"
          >{{ lang.label }}</a
        >
      </li>
    </ul>
  </div>
</template>
