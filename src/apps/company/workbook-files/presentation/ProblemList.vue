<script setup lang="ts" generic="Problem extends WorkbookProblem<unknown>">
import { computed, ref } from 'vue'

import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'
import { companyLabelInWords } from '../../workbook/application/words'
import type { WorkbookProblem } from '../../workbook/domain/workbook'

/** The problems of the workbook's tabs, one line each, the first ten until Show all. `worded` words a line's reason in the page's language. */
const props = defineProps<{
  problems: readonly Problem[]
  worded: (reason: Problem['reason']) => string
  /** Leaves out the first column, for a list whose heading already says what each line is. */
  untagged?: boolean
}>()

defineSlots<{
  /** What the line's first column says, the file tab it came from unless the caller names a status. An untagged list has no such column. */
  tag?: (props: { problem: Problem }) => unknown
  action?: (props: { problem: Problem }) => unknown
}>()

const allShown = ref(false)
const listed = computed(() => (allShown.value ? props.problems : props.problems.slice(0, FIRST_SHOWN)))
</script>

<template>
  <div class="flex flex-col gap-3">
    <ul class="divide-y divide-default rounded-control border border-default type-body" data-testid="problem-list">
      <li v-for="(problem, index) in listed" :key="index" class="flex flex-col gap-0.5 px-3 py-2 sm:flex-row sm:items-center sm:gap-3">
        <span v-if="!untagged" class="shrink-0 type-caption sm:w-28"
          ><slot name="tag" :problem="problem"
            ><span class="identifier">{{ problem.tab }}</span></slot
          ></span
        >
        <span class="min-w-0 flex-1 text-toned"
          ><span class="text-highlighted">{{ companyLabelInWords(problem.label) }}</span
          >: {{ worded(problem.reason) }}</span
        >
        <slot name="action" :problem="problem" />
      </li>
    </ul>
    <ShowAllButton v-if="problems.length > FIRST_SHOWN" v-model:expanded="allShown" :total="problems.length" />
  </div>
</template>
