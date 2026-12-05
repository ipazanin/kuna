<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'

import AskChatButton from '../../../../../../shared/ai/presentation/AskChatButton.vue'
import AppCard from '../../../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../../../shared/ui/DrillLink.vue'
import FigureAsk from '../FigureAsk.vue'
import type { AskableDetail } from '../tracedFigureView'
import type { ProblemView } from './salariesView'
import { words } from './words'
import NoteLine from '../../../../../../shared/ui/NoteLine.vue'
import { TONE_ICONS } from '../../../../../../shared/ui/toneText'

/** What the app and the bank do not agree on, or what is missing, each with what to open to resolve it. */
defineProps<{
  problems: readonly ProblemView[]
  /** The payday, such as "Sep 2026". */
  label: string
}>()

defineEmits<{
  open: [detail: AskableDetail]
}>()
</script>

<template>
  <AppCard id="salary-problems" :title="words.problemList.title" :subtitle="words.problemList.subtitle(label)" data-testid="salaries-problems">
    <NoteLine v-if="problems.length === 0" size="body" tone="success" class="px-4 pt-1 pb-4 sm:px-5">{{ words.problemList.allAgree }}</NoteLine>
    <ul v-else class="flex flex-col px-4 pb-3 sm:px-5">
      <FigureAsk v-for="problem in problems" :key="problem.key" v-slot="{ ask, askLabel, marked }" :detail="problem.detail">
        <li class="problem-row" data-testid="salaries-problem" v-bind="marked">
          <UIcon :name="TONE_ICONS.warning" class="mt-0.5 size-4 shrink-0 text-warning" aria-hidden="true" />
          <div class="flex min-w-0 flex-1 flex-col gap-1">
            <p class="type-body">{{ problem.text }}</p>
            <div v-if="problem.detail || problem.rows || problem.fact" class="flex flex-wrap items-center gap-x-4 gap-y-1 type-caption">
              <span v-if="problem.detail" class="inline-flex items-center gap-0.5">
                <button type="button" class="problem-action text-highlighted" @click="$emit('open', problem.detail)">{{ words.problemList.howWorkedOut }}</button>
                <AskChatButton v-if="askLabel" :label="askLabel" icon-only @ask="ask" />
              </span>
              <DrillLink v-if="problem.rows" kind="rows" :to="problem.rows" class="text-highlighted">{{ words.problemList.viewRows }}</DrillLink>
              <DrillLink v-if="problem.fact" kind="record" :to="problem.fact.to" marked class="text-highlighted" data-testid="salaries-problem-fact">{{ problem.fact.label }}</DrillLink>
            </div>
          </div>
        </li>
      </FigureAsk>
    </ul>
  </AppCard>
</template>

<style scoped>
.problem-row {
  display: flex;
  align-items: flex-start;
  gap: 0.5rem;
  padding-block: 0.625rem;
  border-bottom: 1px solid var(--border-default);
}

.problem-row:last-child {
  border-bottom: 0;
}

.problem-action {
  text-decoration-line: underline;
  text-decoration-style: dotted;
  text-decoration-color: var(--border-strong);
  text-underline-offset: 3px;
}

.problem-action:hover {
  text-decoration-color: var(--accent);
}

.problem-action:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
</style>
