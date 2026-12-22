<script setup lang="ts">
import { computed, ref, useId } from 'vue'

import { firstLinesOf } from './clampedText'
import ShowAllButton, { FIRST_SHOWN } from './ShowAllButton.vue'

/** How much of a text shows before Show all when its first lines are long, such as JSON written on one line, which wraps to about ten lines on a phone. */
const FIRST_CHARACTERS = 400

/** Raw text to read or copy, such as what a bank sends, cut to its first lines with Show all under it, so the page keeps one scroll. */
const props = defineProps<{
  text: string
}>()

const id = useId()
const expanded = ref(false)
const cut = computed(() => firstLinesOf(props.text, FIRST_SHOWN, FIRST_CHARACTERS))
</script>

<template>
  <div class="flex min-w-0 flex-col gap-2">
    <pre :id="id" class="rounded-control bg-elevated p-2 whitespace-pre-wrap wrap-anywhere type-caption">{{ expanded || cut === null ? text : `${cut}…` }}</pre>
    <ShowAllButton v-if="cut !== null" v-model:expanded="expanded" :controls="id" />
  </div>
</template>
