<script setup lang="ts" generic="Problem">
import { computed } from 'vue'
import UAlert from '@nuxt/ui/components/Alert.vue'

import type { RecordNoun } from '../domain/recordKind'
import type { RecordLabel } from '../domain/recordLabel'
import type { RecordProblem } from '../domain/recordsRead'
import { words } from './words'
import { TONE_ICONS } from '../../ui/toneText'

/**
 * The records an app's file holds that its reading leaves out or doubts, one line each, so the person can fix them in the file.
 * `worded` words a problem in the app's language, and `labelInWords` what names its record.
 */
const props = defineProps<{
  title: string
  problems: readonly (RecordProblem<Problem> & { readonly noun: RecordNoun })[]
  worded: (problem: Problem) => string
  labelInWords: (label: RecordLabel) => string
}>()

const lines = computed(() => props.problems.map((problem) => words.recordProblem(problem.noun, props.labelInWords(problem.label), props.worded(problem.reason))))
</script>

<template>
  <UAlert :icon="TONE_ICONS.warning" color="warning" variant="subtle" :title="title">
    <template #description>
      <ul class="flex flex-col gap-0.5">
        <li v-for="line in lines" :key="line">{{ line }}</li>
      </ul>
    </template>
  </UAlert>
</template>
