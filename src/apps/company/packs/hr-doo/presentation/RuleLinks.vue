<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/** A rule a figure rests on, with the page that opens it. */
export interface RuleChip {
  readonly id: string
  readonly title: string
  readonly to: RouteLocationRaw
}
</script>

<script setup lang="ts">
import { computed } from 'vue'
import DrillLink from '../../../../../shared/ui/DrillLink.vue'
import { words } from './words'

/** The rules behind a figure, each a marked link to its page. The caller's class gives the list its text role. With `named`, only that many show and a count stands for the rest. */
const props = defineProps<{
  rules: readonly RuleChip[]
  named?: number
}>()

const shown = computed(() => (props.named === undefined ? props.rules : props.rules.slice(0, props.named)))
const unnamed = computed(() => props.rules.length - shown.value.length)
</script>

<template>
  <ul v-if="rules.length > 0" class="flex flex-wrap items-baseline gap-x-4 gap-y-1" :aria-label="words.figure.rules">
    <li v-for="rule in shown" :key="rule.id">
      <DrillLink kind="record" :to="rule.to" :label="words.figure.openRule(rule.title)" marked>{{ rule.title }}</DrillLink>
    </li>
    <li v-if="unnamed > 0" class="type-caption">{{ words.figure.moreRules(unnamed) }}</li>
  </ul>
</template>
