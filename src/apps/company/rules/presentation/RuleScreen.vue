<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { categorisationContextOf } from '../domain/categorisationContext'
import { rowsDecidedBy } from '../domain/categorise'
import { conditionInWords } from '../domain/ruleSummary'
import { words } from './words'
import { categoryLink, editRuleLink, labelLink, RULES_LINK, ruleNamed } from '../../sorting/presentation/sortingLinks'
import { listedRows } from '../../transactions/domain/listedRows'
import LedgerRowsCard from '../../transactions/presentation/LedgerRowsCard.vue'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * One Company rule: whether it settles rows or sends them to review, its conditions, what it files them as and the labels it puts
 * on, whether it is switched on, its order and its note, and the bank rows it decides today, newest first, each opening its page.
 * Edit opens its edit page.
 */
const { state } = useWorkbook()
const names = useDisplayNames()
const route = useRoute()

const rule = computed(() => (state.workbook === null ? null : ruleNamed(state.workbook.rules, route.query.rule)))
const pageState = computed(() => detailsStateOf(state, rule.value !== null))
const back = { to: RULES_LINK, label: words.page.allRules }
const missing = { title: words.page.rule, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-list-x' }

const description = computed(() => (rule.value?.confidence === 'review' ? words.tab.waitsForReview : words.tab.settles))

const rows = computed(() => {
  const workbook = state.workbook
  const shown = rule.value
  if (workbook === null || shown === null) return []
  return listedRows(rowsDecidedBy(workbook.transactions, workbook.rules, categorisationContextOf(workbook), shown.id), [])
})

const facts = computed((): Fact[] => {
  const shown = rule.value
  const workbook = state.workbook
  if (shown === null || workbook === null) return []
  const labels = workbook.labels.filter((label) => shown.labels?.includes(label.id) === true)
  const category = shown.category === '' ? null : names.value.category(shown.category)
  return [
    ...(category === null ? [] : [{ label: words.form.filesAs, value: category, links: [{ text: category, to: categoryLink(shown.category) }] }]),
    ...(labels.length === 0 ? [] : [{ label: words.form.labels, value: labels.map((label) => label.name).join(', '), links: labels.map((label) => ({ text: label.name, to: labelLink(label) })) }]),
    { label: words.page.switched, value: shown.enabled ? words.tab.on : words.tab.off },
    { label: words.page.order, value: String(shown.order) },
    { label: words.page.decides, value: plural(words.page.rowCount(rows.value.length), rows.value.length) },
    ...(shown.note === '' ? [] : [{ label: words.form.note, value: shown.note, wide: true }]),
  ]
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="rule?.id ?? ''" :description="description" :missing="missing" class="max-w-measure" data-testid="company-rule-page">
    <template #actions>
      <UButton v-if="rule !== null" :to="editRuleLink(rule.id)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="company-rule-page-edit" />
    </template>
    <template v-if="rule !== null">
      <AppCard :title="words.form.conditions" :subtitle="words.form.conditionsHelp" data-testid="company-rule-conditions">
        <ol v-if="rule.conditions.length > 0" class="flex flex-col gap-2 px-4 pt-3 pb-4 sm:px-5">
          <li v-for="condition in rule.conditions" :key="condition.column" class="break-words type-body">{{ conditionInWords(condition) }}</li>
        </ol>
        <EmptyState v-else line :title="words.form.noCondition" />
      </AppCard>
      <AppCard :title="words.page.details" data-testid="company-rule-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <EmptyState v-if="rows.length === 0" icon="i-lucide-list" :title="words.page.noRows" data-testid="company-rule-no-rows" />
      <LedgerRowsCard
        v-else
        :rows="rows"
        :title="words.page.rows"
        :subtitle="words.page.newestFirst"
        :caption="(row) => dayLabel(row.date)"
        row-test-id="company-rule-row-open"
        data-testid="company-rule-rows"
      />
    </template>
  </DetailsPage>
</template>
