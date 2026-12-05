<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { eksWarning } from '../application/eksWarning'
import { copyScenario } from '../application/scenarioWrites'
import { changeDate } from '../domain/loanScenario'
import type { OfferTerms } from '../domain/loanScenario'
import { MOST_COMPARED } from '../domain/scenarioSlots'
import { scenarioKey, workedOffers } from '../domain/workedScenario'
import { outcomeFacts, rateShown } from './offerOutcome'
import { refusalText, spanOf } from './scenarioComparison'
import { changeSummary, costsText, offersComparison, slotted } from './scenariosView'
import { words } from './words'
import { wordsFor } from '../../bankLoans/presentation/words'
import { editScenarioLink, offerNamed, scenarioLink, SCENARIOS_ROUTE } from '../../overview/presentation/loanLinks'
import { useLoansBooks } from '../../workbook/application/loansStore'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../../../shared/ui/DetailsPage.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import ScenarioComparison from '../../../../shared/ui/ScenarioComparison.vue'
import { detailsStateOf } from '../../../../shared/ui/detailsPage'
import { TONE_ICONS } from '../../../../shared/ui/toneText'

/**
 * One offer you are weighing: its monthly instalment, its terms, what it comes to over the whole loan, its rates and changes, and how
 * it compares with your other offers, each of which opens its own page. Edit opens its edit page, and Copy keeps a copy beside it.
 */
const store = useLoansBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()

const named = computed(() => (state.workbook === null ? null : offerNamed(state.workbook, route.query.scenario)))
const terms = computed((): OfferTerms | null => (named.value?.scenario.start.kind === 'offer' ? named.value.scenario.start.terms : null))
const pageState = computed(() => detailsStateOf(state, terms.value !== null))
const back = { to: SCENARIOS_ROUTE, label: words.page.allScenarios }
const missing = { title: words.page.title, line: words.page.missing, icon: 'i-lucide-scale' }

const loanWords = computed(() => wordsFor(terms.value?.repayment ?? 'annuity'))
const description = computed(() => (terms.value === null ? '' : plural(words.summary.offer(formatMoney(terms.value.principal), terms.value.instalments), terms.value.instalments)))

const worked = computed(() => workedOffers((state.workbook?.scenarios ?? []).filter((book) => book.scenario.start.kind === 'offer')))
const key = computed(() => (named.value === null ? '' : scenarioKey(named.value.scenario)))
const shown = computed(() => worked.value.find((entry) => entry.key === key.value) ?? null)
const outcome = computed(() => shown.value?.outcome ?? null)
const figures = computed(() => (outcome.value === null ? null : outcomeFacts(outcome.value, shown.value?.eks ?? null, loanWords.value)))
const refusal = computed(() => (shown.value !== null && 'refused' in shown.value.plan ? refusalText(shown.value.plan) : null))
const eksDiffers = computed(() => eksWarning(shown.value?.eks ?? null, terms.value?.bankEks ?? null))

const offerFacts = computed((): Fact[] => {
  const offer = terms.value
  if (offer === null) return []
  const { loanDialog, plan, changes } = loanWords.value
  const costs = costsText(offer.costs)
  return [
    { label: loanDialog.principal, value: formatMoney(offer.principal) },
    { label: words.page.term, value: spanOf(offer.instalments), caption: plural(plan.instalments(offer.instalments), offer.instalments) },
    { label: loanDialog.repayment, value: loanDialog.repayments[offer.repayment] },
    ...(offer.lender === '' ? [] : [{ label: loanDialog.lender, value: offer.lender }]),
    { label: words.editor.payout, value: dayLabel(offer.drawdown) },
    { label: loanDialog.firstInstalment, value: dayLabel(offer.firstInstalment) },
    ...(offer.interimInterest === null ? [] : [{ label: loanDialog.interim, value: formatMoney(offer.interimInterest.amount), caption: dayLabel(offer.interimInterest.date) }]),
    ...(offer.subsidy === null
      ? []
      : [{ label: changes.subsidy, value: changes.subsidyMonthly(formatMoney(offer.subsidy.monthly)), ...(offer.subsidy.payer === '' ? {} : { caption: offer.subsidy.payer }) }]),
    ...(costs === '' ? [] : [{ label: words.lines.costs, value: costs }]),
    ...(offer.bankEks === null ? [] : [{ label: words.lines.bankEks, value: rateShown(offer.bankEks) }]),
  ]
})

/** Each rate and change in a sentence, in the order of their days. */
const changeLines = computed(() =>
  [...(named.value?.changes ?? [])]
    .sort((first, second) => changeDate(first).localeCompare(changeDate(second)))
    .map((change) => changeSummary(change, loanWords.value.extraDialog.effects, change.kind === 'move' ? (shown.value?.breakEven ?? null) : null)),
)

/** This offer as the base in the first column, then the other offers in the order Scenarios lists them, as many as a comparison holds. */
const others = computed(() => worked.value.filter((entry) => entry.key !== key.value))
const comparison = computed(() => {
  if (outcome.value === null) return null
  const picked = [{ key: key.value, slot: 1 }, ...others.value.slice(0, MOST_COMPARED - 1).map((entry, index) => ({ key: entry.key, slot: index + 2 }))]
  const compared = offersComparison(slotted(worked.value, picked), key.value, null)
  return compared.columns.length < 2 ? null : { columns: compared.columns.map((column) => ({ key: column.key, label: column.name, isBase: column.isBase })), lines: compared.lines }
})
const leftOut = computed(() => Math.max(0, others.value.length - (MOST_COMPARED - 1)))

function offerLink(column: string): RouteLocationRaw | null {
  const kept = worked.value.find((entry) => entry.key === column)?.kept ?? null
  return column === key.value || kept === null ? null : scenarioLink(kept.scenario)
}

async function copy(): Promise<void> {
  const book = named.value
  if (book === null) return
  await writes.write(words.list.copied, (unit) => void copyScenario(unit, book, words.list.copyName(book.scenario.name)), { failedTitle: words.list.notCopied, key: 'copy' })
}
</script>

<template>
  <DetailsPage :back="back" :state="pageState" :title="named?.scenario.name ?? ''" :description="description" :missing="missing" class="max-w-measure" data-testid="scenario-page">
    <template #actions>
      <template v-if="named !== null">
        <UButton :to="editScenarioLink(named.scenario)" :label="words.page.edit" icon="i-lucide-pencil" color="neutral" variant="outline" data-testid="scenario-page-edit" />
        <UButton
          :label="words.page.copy"
          icon="i-lucide-copy"
          color="neutral"
          variant="outline"
          :loading="writes.saving('copy')"
          :disabled="writes.refused.value"
          data-testid="scenario-page-copy"
          @click="copy"
        />
      </template>
    </template>
    <template v-if="terms !== null">
      <DashboardGrid v-if="figures !== null" layout="tiles">
        <KpiTile :label="figures.instalment.label" :value="figures.instalment.value ?? ''" :caption="figures.instalment.caption ?? ''" :to="null" data-testid="scenario-instalment" />
      </DashboardGrid>
      <AppCard :title="words.page.figures" :subtitle="words.page.figuresSubtitle" data-testid="scenario-figures">
        <div class="flex flex-col gap-3 px-4 pb-4 sm:px-5">
          <UAlert v-if="refusal" :icon="TONE_ICONS.warning" color="warning" variant="subtle" :title="words.editor.refused" :description="refusal" />
          <FactGrid v-if="figures !== null" :facts="figures.rest" />
          <UAlert v-if="eksDiffers" :icon="TONE_ICONS.warning" color="warning" variant="subtle" :description="eksDiffers" data-testid="scenario-eks-differs" />
        </div>
      </AppCard>
      <AppCard :title="words.page.offer" data-testid="scenario-details">
        <FactGrid :facts="offerFacts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard v-if="changeLines.length > 0" :title="words.page.changes" :subtitle="words.page.changesSubtitle" data-testid="scenario-changes">
        <ul class="flex flex-col px-4 pb-2 sm:px-5">
          <li v-for="(line, index) in changeLines" :key="index" class="border-t border-default py-2.5 type-body first:border-t-0">{{ line }}</li>
        </ul>
      </AppCard>
      <AppCard v-if="comparison !== null" :title="words.page.against" :subtitle="words.page.againstSubtitle" data-testid="scenario-against">
        <div class="flex flex-col gap-3 px-4 pb-4 sm:px-5">
          <ScenarioComparison
            :columns="comparison.columns"
            :lines="comparison.lines"
            :label="words.page.against"
            :base-note="words.table.baseNote"
            :best-note="words.table.best"
            :line-heading="words.table.lineHeading"
          >
            <template #column="{ column }">
              <DrillLink kind="record" :to="offerLink(column.key)">{{ column.label }}</DrillLink>
            </template>
          </ScenarioComparison>
          <p v-if="leftOut > 0" class="type-caption">{{ plural(words.page.leftOut(leftOut), leftOut) }}</p>
        </div>
      </AppCard>
    </template>
  </DetailsPage>
</template>
