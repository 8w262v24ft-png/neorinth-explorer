<script lang="ts" setup>
import { computed } from 'vue';
import { renderMarkdown } from '@/libs/safe';

const props = defineProps<{ text: string }>();
const html = computed(() => renderMarkdown(props.text || ''));
</script>
<template>
  <div class="markdown" v-html="html"></div>
</template>

<style>
.markdown {
  /* nothing in here can be drawn outside of this box */
  position: relative;
  contain: paint;
  .h1,
  h1 {
    font-size: 2rem;
  }
  .h2,
  h2 {
    font-size: 1.5rem;
  }
  .h1,
  .h2,
  .h3,
  .h4,
  .h5,
  .h6,
  h1,
  h2,
  h3,
  h4,
  h5,
  h6 {
    margin-top: 0;
    margin-bottom: 0.5rem;
    font-weight: 500;
    line-height: 1.2;
  }
  ul {
    display: block;
    list-style-type: disc;
    margin-block-start: 1em;
    margin-block-end: 1em;
    margin-inline-start: 0px;
    margin-inline-end: 0px;
    padding-inline-start: 40px;
  }
  dl,
  ol,
  ul {
    margin-top: 0;
  }
  address,
  dl,
  ol,
  ul {
    margin-bottom: 1rem;
  }
  p {
    margin-top: 0;
    margin-bottom: 1rem;
  }
  overflow-wrap: anywhere;
  ol {
    list-style: decimal;
    padding-inline-start: 40px;
  }
  img {
    max-width: 100%;
  }
  pre,
  code {
    font-size: 0.875em;
    background: var(--color-base-200);
    border-radius: 0.375rem;
  }
  code {
    padding: 0.1em 0.3em;
  }
  pre {
    padding: 0.75rem;
    margin-bottom: 1rem;
    overflow-x: auto;
  }
  blockquote {
    border-left: 3px solid var(--line);
    padding-left: 1rem;
    margin-bottom: 1rem;
  }
  th,
  td {
    border: 1px solid var(--line);
    padding: 0.375rem 0.75rem;
  }
  table {
    margin-bottom: 1rem;
  }
  a {
    color: var(--color-primary) !important;
  }
  .h1 > a,
  .h2 > a,
  .h3 > a,
  .h4 > a,
  .h5 > a,
  .h6 > a,
  h1 > a,
  h2 > a,
  h3 > a,
  h4 > a,
  h5 > a,
  h6 > a {
    color: inherit !important;
  }
}
</style>
