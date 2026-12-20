<script setup lang="ts">
import { computed } from 'vue'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import AppCard from '../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import { counterpartyGroupLink } from '../../counterparties/presentation/counterpartyLinks'
import type { CoverageGroup, RuleCoverage } from '../domain/ruleCoverage'
import CategoryChip from '../../transactions/presentation/CategoryChip.vue'
import { UNCLASSIFIED } from '../../workbook/domain/bucket'
import type { Bucket } from '../../workbook/domain/bucket'
import type { CoverageKind } from '../../workbook/domain/dismissals'
import type { Category, Transaction } from '../../workbook/domain/workbook'
import { plural } from '../../../../shared/text/translation'
import type { WriteSaving } from '../../../../shared/storage/presentation/useRecordWrites'
import { words as transactionWords } from '../../transactions/presentation/words'
import { newRuleLink, ruleLink } from '../../sorting/presentation/sortingLinks'
import { words } from './words'

/**
 * Rows a person filed that the rules would not file the same way, by counterparty. Rows no rule
 * settles may want a rule. Rows a rule settles in another category are exceptions to that rule,
 * and a new rule for them would file the rule's other rows wrongly. A group the person dismissed
 * is left out before it gets here.
 */
const props = defineProps<{
  coverage: RuleCoverage<Transaction>
  categories: readonly Category[]
  /** Writes are running or refused, so the row's buttons stay off. */
  off: boolean
  saving: WriteSaving
  /** How many of the groups the dismissed tab hides, for the summary. */
  dismissedCount: number
}>()

const emit = defineEmits<{
  dismiss: [kind: CoverageKind, group: CoverageGroup<Transaction>]
}>()

const bucketBySlug = computed(() => new Map(props.categories.map((category) => [category.slug, category.bucket])))

function bucketOf(category: string): Bucket {
  return bucketBySlug.value.get(category) ?? UNCLASSIFIED
}

const groupCount = computed(() => props.coverage.notCovered.length + props.coverage.exceptions.length)
const summary = computed(() => words.coverage.summary(groupCount.value, props.dismissedCount))

const rowCount = computed(() => [...props.coverage.notCovered, ...props.coverage.exceptions].reduce((total, group) => total + group.rows.length, 0))

function rowsInWords(count: number): string {
  return plural(transactionWords.rows(count), count)
}
</script>

<template>
  <AppCard :title="words.coverage.title" collapse-id="company-sorting.no-rule-repeats" :summary="summary" start-collapsed data-testid="rule-coverage">
    <template #subtitle>
      <template v-if="rowCount">{{ plural(words.coverage.filedDifferently(rowCount), rowCount) }}</template>
      <template v-else-if="dismissedCount > 0">{{ words.coverage.allSameApartFromDismissed }}</template>
      <template v-else>{{ words.coverage.allSame }}</template>
    </template>

    <template v-if="coverage.notCovered.length">
      <header class="group-heading">
        <UIcon name="i-lucide-list-plus" class="size-4 shrink-0 self-center text-muted" aria-hidden="true" />
        <h3 class="type-card-title">{{ words.coverage.notCovered }}</h3>
        <span class="figure type-aside">{{ coverage.notCovered.length }}</span>
        <p class="basis-full type-caption">{{ words.coverage.notCoveredHelp }}</p>
      </header>
      <ul class="border-t border-default" data-testid="coverage-not-covered">
        <RecordRow v-for="group in coverage.notCovered" :key="group.key" as="li" :to="counterpartyGroupLink(group)" class="coverage-row" data-testid="coverage-gap">
          <div class="min-w-0">
            <p class="flex flex-wrap items-baseline gap-x-2">
              <DrillLink kind="record" :to="counterpartyGroupLink(group)" class="font-medium text-highlighted" data-testid="coverage-counterparty">{{
                group.name || transactionWords.noCounterparty
              }}</DrillLink>
              <span class="figure type-caption">{{ rowsInWords(group.rows.length) }}</span>
              <UBadge v-if="group.categories.length > 1" :label="plural(words.coverage.categories(group.categories.length), group.categories.length)" color="warning" variant="subtle" size="sm" />
            </p>
            <p class="mt-0.5 flex items-center gap-1 type-caption">
              <UIcon :name="group.iban ? 'i-lucide-landmark' : 'i-lucide-store'" class="size-3.5 shrink-0" aria-hidden="true" />
              <span v-if="group.iban" class="identifier break-all">{{ group.iban }}</span>
              <span v-else>{{ words.coverage.byName }}</span>
            </p>
            <ul class="mt-2 flex flex-wrap gap-1.5">
              <li v-for="entry in group.categories" :key="entry.category" class="flex items-center gap-1">
                <CategoryChip :category="entry.category" :bucket="bucketOf(entry.category)" />
                <span v-if="group.categories.length > 1" class="figure type-caption">{{ entry.count }}</span>
              </li>
            </ul>
          </div>
          <div class="group-actions">
            <UButton
              :to="newRuleLink({ group: group.key })"
              :label="words.coverage.makeThisARule"
              icon="i-lucide-list-plus"
              color="neutral"
              variant="outline"
              size="sm"
              data-testid="coverage-make-rule"
            />
            <UButton
              :label="words.coverage.dismiss"
              icon="i-lucide-eye-off"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="words.coverage.dismissName(group.name)"
              :loading="saving(`dismiss-${group.name}`)"
              :disabled="off"
              data-testid="coverage-dismiss"
              @click="emit('dismiss', 'not-covered', group)"
            />
          </div>
        </RecordRow>
      </ul>
    </template>

    <template v-if="coverage.exceptions.length">
      <header class="group-heading">
        <UIcon name="i-lucide-split" class="size-4 shrink-0 self-center text-warning" aria-hidden="true" />
        <h3 class="type-card-title">{{ words.coverage.exceptions }}</h3>
        <span class="figure type-aside">{{ coverage.exceptions.length }}</span>
        <p class="basis-full type-caption">{{ words.coverage.exceptionsHelp }}</p>
      </header>
      <ul class="border-t border-default" data-testid="coverage-exceptions">
        <RecordRow v-for="group in coverage.exceptions" :key="group.key" as="li" :to="counterpartyGroupLink(group)" class="coverage-row" data-testid="coverage-exception">
          <div class="min-w-0">
            <p class="flex flex-wrap items-baseline gap-x-2">
              <DrillLink kind="record" :to="counterpartyGroupLink(group)" class="font-medium text-highlighted" data-testid="coverage-counterparty">{{
                group.name || transactionWords.noCounterparty
              }}</DrillLink>
              <span class="figure type-caption">{{ rowsInWords(group.rows.length) }}</span>
            </p>
            <p v-if="group.iban" class="mt-0.5 flex items-center gap-1 type-caption">
              <UIcon name="i-lucide-landmark" class="size-3.5 shrink-0" aria-hidden="true" />
              <span class="identifier break-all">{{ group.iban }}</span>
            </p>
            <p class="mt-2 flex flex-wrap items-center gap-1.5 type-caption">
              <span>{{ words.coverage.personFiled }}</span>
              <span v-for="entry in group.categories" :key="entry.category" class="flex items-center gap-1">
                <CategoryChip :category="entry.category" :bucket="bucketOf(entry.category)" />
                <span v-if="group.categories.length > 1" class="figure">{{ entry.count }}</span>
              </span>
            </p>
            <p class="mt-1.5 flex flex-wrap items-center gap-1.5 type-caption">
              <span
                ><span class="identifier text-toned">{{ group.ruleId }}</span> {{ words.coverage.filesThemAs }}</span
              >
              <CategoryChip :category="group.ruleCategory" :bucket="bucketOf(group.ruleCategory)" />
            </p>
          </div>
          <div class="group-actions">
            <UButton :label="words.coverage.openRule" icon="i-lucide-list-ordered" color="neutral" variant="outline" size="sm" :to="ruleLink(group.ruleId)" data-testid="coverage-open-rule" />
            <UButton
              :label="words.coverage.dismiss"
              icon="i-lucide-eye-off"
              color="neutral"
              variant="ghost"
              size="sm"
              :aria-label="words.coverage.dismissName(group.name)"
              :loading="saving(`dismiss-${group.name}`)"
              :disabled="off"
              data-testid="coverage-dismiss"
              @click="emit('dismiss', 'exception', group)"
            />
          </div>
        </RecordRow>
      </ul>
    </template>
    <div class="h-2" />
  </AppCard>
</template>

<style scoped>
.group-heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0.25rem 0.5rem;
  padding: 1rem 1rem 0.75rem;
}

/* The card's body already starts one gap under its header. */
.group-heading:first-child {
  padding-top: 0;
}

.coverage-row {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0.75rem 1rem;
  padding: 0.75rem 1rem;
}

.group-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 0.5rem;
}

@media (min-width: 640px) {
  .group-actions {
    flex-shrink: 0;
    flex-wrap: nowrap;
  }
}

.coverage-row + .coverage-row {
  border-top: 1px solid var(--border-default);
}

@media (min-width: 640px) {
  .group-heading {
    padding-inline: 1.25rem;
  }

  .coverage-row {
    flex-wrap: nowrap;
    padding-inline: 1.25rem;
  }
}
</style>
