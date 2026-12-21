<script setup lang="ts">
import { computed, ref, useId } from 'vue'

import ShowAllButton, { FIRST_SHOWN } from './ShowAllButton.vue'

/** How much of a text shows before Show all when its first lines are long, such as JSON written on one line, which wraps to about ten lines on a phone. */
const FIRST_CHARACTERS = 400

/** Raw text to read or copy, such as what a bank sends, cut to its first lines with Show all under it, so the page keeps one scroll. */
const props = defineProps<{
  text: string
}>()

const id = useId()
const expanded = ref(false)
const cut = computed(() => Array.from(props.text.split('\n').slice(0, FIRST_SHOWN).join('\n')).slice(0, FIRST_CHARACTERS).join(''))
const long = computed(() => cut.value.length < props.text.length)
</script>

<template>
  <div class="flex min-w-0 flex-col gap-2">
    <pre :id="id" class="rounded-control bg-elevated p-2 whitespace-pre-wrap wrap-anywhere type-caption">{{ expanded || !long ? text : `${cut}…` }}</pre>
    <ShowAllButton v-if="long" v-model:expanded="expanded" :controls="id" />
  </div>
</template>
