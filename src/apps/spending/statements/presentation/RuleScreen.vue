<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import { rowsDecidedBy } from '../domain/spendingCategorisation'
import { ruleGoesTo } from './ruleGoesTo'
import { conditionTestOf, ruleTestOf } from '../application/words'
import { words } from './words'
import EntriesCard from '../../entries/presentation/EntriesCard.vue'
import { categoryLink, editRuleLink, labelLink, ruleNamed, SPENDING_RULES_LINK } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { entriesAndSharedCosts } from '../../sharedCosts/domain/sharedCostEntries'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { inTryingOrder } from '../../../../shared/categorising/domain/ruleOrder'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'

/**
 * One Spending rule, named by its conditions: where it sits in the order the rules are tried, its conditions one to a line when it
 * has several, what it files under and labels, where its rows go besides their category, Stop here, and the entries it decides
 * today, newest first. Edit opens its edit page.
 */
const { state } = useSpendingBooks()
const rates = useRates()
const route = useRoute()

const rule = computed(() => (state.workbook === null ? null : ruleNamed(state.workbook.rules, route.query.rule)))
const pageState = computed(() => detailsStateOf(state, rule.value !== null))
const back = { to: SPENDING_RULES_LINK, label: words.rules.page.allRules }
const missing = { title: screenWords.rule, line: words.rules.page.missing, description: words.rules.page.missingHelp, icon: 'i-lucide-list-x' }

const accountName = (id: string): string => state.workbook?.accounts.find((account) => account.id === id)?.name ?? ''
const category = computed(() => state.workbook?.categories.find((held) => held.id === rule.value?.category) ?? null)
const title = computed(() => (rule.value === null ? '' : ruleTestOf(rule.value, accountName)))
/** Where the rule sits in the order the rules are tried. */
const description = computed(() => {
  const ordered = inTryingOrder(state.workbook?.rules ?? [])
  return rule.value === null ? '' : words.rules.page.place(ordered.indexOf(rule.value) + 1, ordered.length)
})

/** The conditions one to a line, which the title runs together. */
const conditions = computed(() => (rule.value?.conditions ?? []).map((condition) => conditionTestOf(condition, accountName)))

const facts = computed((): Fact[] => {
  const book = state.workbook
  const shown = rule.value
  if (book === null || shown === null) return []
  const labels = book.labels.filter((label) => shown.labels.includes(label.id))
  const goesTo = ruleGoesTo(shown, accountName)
  const filed = category.value
  return [
    filed === null
      ? { label: words.rules.page.filesUnder, value: words.rules.labelsOnly }
      : { label: words.rules.page.filesUnder, value: filed.name, links: [{ text: filed.name, to: categoryLink(filed) }] },
    ...(labels.length === 0
      ? []
      : [{ label: words.rules.form.labels, value: labels.map((label) => label.name).join(', '), links: labels.map((label) => ({ text: label.name, to: labelLink(label) })) }]),
    ...(goesTo === null ? [] : [{ label: shown.link === null ? words.rules.form.goesTo : words.rules.form.pays, value: goesTo, wide: true }]),
    ...(shown.stop ? [{ label: words.rules.stopHere, value: words.rules.form.stopHelp, wide: true }] : []),
  ]
})

const lines = computed(() => {
  const book = state.workbook
  const shown = rule.value
  if (book === null || shown === null) return []
  const decided = new Set(rowsDecidedBy(book, shown).map((row) => row.id))
  return entriesAndSharedCosts(book, everydayRates(rates.value)).filter((line) => line.kind === 'entry' && decided.has(line.row.transaction.id))
})
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="title" :description="description" :missing="missing" class="max-w-measure" data-testid="spending-rule-page">
    <template #actions>
      <UButton v-if="rule !== null" :to="editRuleLink(rule)" :label="words.rules.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="spending-rule-page-edit" />
    </template>
    <template v-if="rule !== null">
      <AppCard v-if="conditions.length > 1" :title="words.rules.form.conditions" :subtitle="words.rules.form.description" data-testid="spending-rule-conditions">
        <ol class="flex flex-col gap-2 px-4 pb-4 sm:px-5">
          <li v-for="condition in conditions" :key="condition" class="break-words type-body" data-testid="spending-rule-condition-line">{{ condition }}</li>
        </ol>
      </AppCard>
      <AppCard :title="words.rules.page.details" data-testid="spending-rule-details">
        <FactGrid :facts="facts" text class="px-4 pb-4 sm:px-5" />
      </AppCard>
      <EntriesCard
        :lines="lines"
        :title="rule.category === null ? words.rules.page.labelledEntries : words.rules.page.filedEntries"
        :empty="rule.category === null ? words.rules.page.noLabelled : words.rules.page.noFiled"
        data-testid="spending-rule-entries"
      />
    </template>
  </DetailsPage>
</template>
