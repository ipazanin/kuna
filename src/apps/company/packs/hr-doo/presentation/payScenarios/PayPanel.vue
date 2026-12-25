<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UPopover from '@nuxt/ui/components/Popover.vue'

import AskChatButton from '../../../../../../shared/ai/presentation/AskChatButton.vue'
import { chartTokens } from '../../../../../../shared/charts/chartTokens'
import { usePhoneLayout } from '../../../../../../shared/layout/viewport'
import { formatPercent } from '../../../../../../shared/money/moneyFormat'
import { shareFromPercent } from '../../../../../../shared/money/percent'
import AppCard from '../../../../../../shared/ui/AppCard.vue'
import ChartCard from '../../../../../../shared/ui/ChartCard.vue'
import ChartLegend from '../../../../../../shared/ui/ChartLegend.vue'
import ComparedFigure from '../../../../../../shared/ui/ComparedFigure.vue'
import MoneyText from '../../../../../../shared/ui/MoneyText.vue'
import AppDialog from '../../../../../../shared/ui/AppDialog.vue'
import EmptyState from '../../../../../../shared/ui/EmptyState.vue'
import ScenarioComparison from '../../../../../../shared/ui/ScenarioComparison.vue'
import ScenarioPicker from '../../../../../../shared/ui/ScenarioPicker.vue'
import { useFilters } from '../../../../filters/application/filterStore'
import type { HrDooWorkbook } from '../../domain/hrDooPart'
import type { PayoutOptionId } from '../../domain/dividend/dividendCapacity'
import { HUNDRED } from '../../domain/scenarios/marginalEuro'
import { scenarioGuards } from '../../domain/scenarios/scenarioGuards'
import { scenarioGuardInWords } from '../../application/guardWords'
import { language } from '../../../../../../shared/text/language'
import { scenarioName } from '../../domain/scenarios/startingScenarios'
import BuildUpButton from '../BuildUpButton.vue'
import FigureAsk from '../FigureAsk.vue'
import FigureDialog from '../FigureDialog.vue'
import DividendCard from '../forecast/DividendCard.vue'
import type { ForecastView } from '../forecast/forecastView'
import { figureDetail } from '../tracedFigureView'
import type { AskableDetail } from '../tracedFigureView'
import { comparedScenarios } from './payScenariosView'
import type { PayState, ScenarioColumn } from './payScenariosView'
import { scenarioBars } from './scenarioBars'
import ScenarioEditor from './ScenarioEditor.vue'
import { plural } from '../../../../../../shared/text/translation'
import { words } from './words'
import NoteLine from '../../../../../../shared/ui/NoteLine.vue'
import { TONE_ICONS } from '../../../../../../shared/ui/toneText'

/** Which owner pay mix leaves the owner the most, at what cost to the company and with what risk, and what the year can pay out. */
const props = defineProps<{
  workbook: HrDooWorkbook
  year: number
  pay: PayState
  /** Null while the year cannot be forecast. */
  dividend: ForecastView['dividend'] | null
}>()

/** At most this many scenarios sit side by side. */
const MOST_COMPARED = 4

const PAYOUTS: readonly PayoutOptionId[] = ['after-adoption', 'kept-now', 'interim', 'keep']

const { drillLocation } = useFilters()
const route = useRoute()
const router = useRouter()
const phone = usePhoneLayout()

const link = (drill: Parameters<typeof drillLocation>[0] | null) => (drill === null ? null : drillLocation(drill))

const yearScenarios = computed(() => props.workbook.payScenarios.filter((scenario) => scenario.year === props.year))
const taken = computed(() => props.workbook.payScenarios.map((scenario) => scenario.slug))

const ready = computed(() => (props.pay.state === 'ready' ? props.pay.figures : null))
const staffPay = computed(() => props.pay.state === 'ready' && props.pay.staffPay)
const workedOut = computed(() => ready.value?.entries.flatMap((entry) => (entry.kind === 'outcome' ? [entry.scenario] : [])) ?? [])
/** Guards need no company figures, so the editor shows why a scenario is stopped even before the settings are complete. */
const refusals = computed(
  () =>
    new Map(
      yearScenarios.value.flatMap((scenario) => {
        const reasons = scenarioGuards(scenario).map((guard) => scenarioGuardInWords(guard, language))
        return reasons.length === 0 ? [] : [[scenario.slug, reasons] as const]
      }),
    ),
)

/** The scenarios compared, the base and the payout option live in the address, so a reload or a shared link keeps them and nothing is written. */
const chosen = computed(() => {
  const available = workedOut.value.map((scenario) => scenario.slug)
  const asked = typeof route.query.compare === 'string' ? route.query.compare.split(',').filter((slug) => available.includes(slug)) : []
  return (asked.length > 0 ? asked : available).slice(0, MOST_COMPARED)
})
const base = computed(() => {
  const asked = typeof route.query.base === 'string' ? route.query.base : ''
  const seeded = `floor-salary-${props.year}`
  return chosen.value.includes(asked) ? asked : chosen.value.includes(seeded) ? seeded : (chosen.value[0] ?? '')
})
const payout = computed((): PayoutOptionId => PAYOUTS.find((id) => id === route.query.payout) ?? 'after-adoption')

function toggle(slug: string): void {
  const next = chosen.value.includes(slug) ? chosen.value.filter((entry) => entry !== slug) : [...chosen.value, slug]
  if (next.length === 0 || next.length > MOST_COMPARED) return
  void router.replace({ query: { ...route.query, compare: next.join(',') } })
}

function pickBase(slug: string): void {
  void router.replace({ query: { ...route.query, base: slug } })
}

function pickPayout(picked: PayoutOptionId): void {
  void router.replace({ query: { ...route.query, payout: picked === 'after-adoption' ? undefined : picked } })
}

const pickerOptions = computed(() => workedOut.value.map((scenario) => ({ value: scenario.slug, label: scenarioName(scenario) })))

const shown = computed(() => (ready.value === null ? null : comparedScenarios(ready.value, chosen.value, base.value, link, staffPay.value)))
const bars = computed(() => (shown.value === null ? null : scenarioBars(shown.value.splits, chartTokens(), phone.value)))

const companyLines = computed(() => {
  const figures = ready.value
  if (figures === null) return []
  const { company } = figures
  const subtitle = words.panel.startFromSubtitle(company.takenFrom)
  return [company.profitBeforeOwnerPay, company.ownerPayInForecast, company.cashBeforeOwnerPay, company.owedByOwner, company.retainedBroughtIn].map((figure) =>
    figureDetail(figure, subtitle, [String(company.takenFrom)], link, staffPay.value),
  )
})

const marginal = computed(() => ready.value?.marginal.map((route) => figureDetail(route.net, words.panel.nextHundredOf(HUNDRED, props.year), [String(props.year)], link)) ?? [])

/** Each scenario's warnings and notes behind one badge, which counts the warnings, or the notes when it has no warning. */
const warningRows = computed(() => (shown.value?.columns ?? []).map((column) => ({ column, badge: badgeOf(column) })))

function badgeOf(column: ScenarioColumn): { readonly label: string; readonly warns: boolean } | null {
  const warnings = column.warnings.length
  const notes = column.notes.length
  if (warnings > 0) return { label: plural(words.panel.warnings(warnings), warnings), warns: true }
  return notes === 0 ? null : { label: plural(words.panel.notes(notes), notes), warns: false }
}

function detailAt(lineKey: string, columnIndex: number): AskableDetail | null {
  return shown.value?.lines.find((line) => line.key === lineKey)?.cells[columnIndex]?.detail ?? null
}

function openCell(lineKey: string, columnKey: string): void {
  const detailOf = detailAt(lineKey, shown.value?.columns.findIndex((column) => column.key === columnKey) ?? -1)
  if (detailOf !== null) openDetail(detailOf)
}

const startingOpen = ref(false)
const detail = ref<AskableDetail | null>(null)
const detailOpen = ref(false)

function openDetail(opened: AskableDetail): void {
  startingOpen.value = false
  detail.value = opened
  detailOpen.value = true
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <EmptyState
      v-if="pay.state === 'needs'"
      icon="i-lucide-settings-2"
      :title="words.panel.figuresNeed(pay.need)"
      :description="words.panel.needsDescription(pay.why)"
      :actions="[{ label: pay.action.label, to: pay.action.to, color: 'neutral', variant: 'outline' }]"
      data-testid="scenarios-needs-setting"
    />
    <EmptyState v-else-if="pay.state === 'failed'" :title="words.panel.failed" :description="pay.failure" tone="error" />
    <div v-else-if="ready" class="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between">
      <ScenarioPicker
        v-if="workedOut.length > 1"
        :options="pickerOptions"
        :picked="chosen"
        :base="base"
        :most="MOST_COMPARED"
        :label="words.panel.toCompare(MOST_COMPARED)"
        :against-label="words.panel.compareAgainst"
        :full-note="words.panel.pickedFull(MOST_COMPARED)"
        class="min-w-0 flex-1"
        @toggle="toggle"
        @base="pickBase"
      />
      <UButton
        :label="words.panel.startFrom"
        icon="i-lucide-list-tree"
        color="neutral"
        variant="outline"
        size="sm"
        class="self-start sm:ms-auto"
        data-testid="open-starting-figures"
        @click="startingOpen = true"
      />
    </div>

    <DividendCard v-if="dividend" v-bind="dividend" :year="year" :chosen="payout" @choose="pickPayout" />

    <template v-if="ready && shown && bars">
      <EmptyState v-if="shown.columns.length === 0" icon="i-lucide-scale" :title="words.panel.noneToCompare(year)" :description="words.panel.noneToCompareDescription" data-testid="no-scenarios" />
      <template v-else>
        <ChartCard
          v-if="bars.drawn"
          :title="words.panel.whereProfitGoes(year)"
          :subtitle="words.panel.barsSubtitle"
          :definition="words.panel.barsDefinition"
          :option="bars.option"
          :description="bars.description"
          :format-value="(share: number) => formatPercent(shareFromPercent(share))"
          :height="Math.max(140, 56 * shown.splits.length + 48)"
        >
          <template #legend><ChartLegend :entries="bars.legend" /></template>
          <template #footer>
            <ul class="flex flex-col border-t border-default px-4 py-2 sm:px-5" :aria-label="words.panel.warningsAndNotes" data-testid="scenario-warnings">
              <li v-for="{ column, badge } in warningRows" :key="column.key" class="warning-row" :data-scenario-warnings="column.key">
                <span class="min-w-0 type-body">{{ column.label }}</span>
                <UPopover v-if="badge" :content="{ side: 'top', align: 'end', collisionPadding: 12 }">
                  <UButton
                    :label="badge.label"
                    :icon="badge.warns ? TONE_ICONS.warning : 'i-lucide-info'"
                    :color="badge.warns ? 'warning' : 'neutral'"
                    variant="soft"
                    size="xs"
                    class="shrink-0"
                    :aria-label="words.panel.openBadge(column.label, badge.label)"
                    data-testid="scenario-warning-badge"
                  />
                  <template #content>
                    <div class="flex max-w-80 flex-col gap-3 p-3" data-testid="scenario-warning-list">
                      <ul v-if="column.warnings.length > 0" class="flex flex-col gap-1.5">
                        <NoteLine v-for="warning in column.warnings" :key="warning" as="li" size="body" tone="warning">{{ warning }}</NoteLine>
                      </ul>
                      <ul v-if="column.notes.length > 0" class="flex flex-col gap-1">
                        <li v-for="note in column.notes" :key="note" class="type-caption">{{ note }}</li>
                      </ul>
                    </div>
                  </template>
                </UPopover>
                <NoteLine v-else as="span" tone="success" inline class="shrink-0">{{ words.panel.nothingToWarn }}</NoteLine>
              </li>
            </ul>
          </template>
        </ChartCard>

        <AppCard
          :title="words.panel.sideBySide"
          :subtitle="words.panel.sideBySideSubtitle"
          collapse-id="year.comparison"
          :summary="plural(words.panel.scenariosSummary(shown.columns.length, shown.lines.length), shown.columns.length)"
          start-collapsed
        >
          <div class="px-4 pb-4 sm:px-5">
            <ScenarioComparison
              :columns="shown.columns"
              :lines="shown.lines"
              :label="words.comparison.label"
              :base-note="words.comparison.base"
              :best-note="words.comparison.best"
              :line-heading="words.comparison.line"
              :open-label="words.comparison.openCell"
              openable
              @open="openCell"
            >
              <template #figure="{ line, cell, index, open, openLabel }">
                <FigureAsk v-slot="{ ask, askLabel, marked }" :detail="detailAt(line.key, index)">
                  <div class="flex items-center justify-end" v-bind="marked">
                    <button type="button" class="inline-flex" :aria-label="openLabel" @click="open">
                      <ComparedFigure :cell="cell" :total="line.total" :best-note="words.comparison.best" />
                    </button>
                    <AskChatButton v-if="askLabel" :label="askLabel" icon-only class="hidden shrink-0 @4xl:inline-flex" @ask="ask" />
                  </div>
                </FigureAsk>
              </template>
            </ScenarioComparison>
          </div>
        </AppCard>
      </template>

      <AppCard
        :title="words.panel.nextHundredOf(HUNDRED, year)"
        :subtitle="words.panel.marginalSubtitle(HUNDRED)"
        collapse-id="year.marginal"
        :summary="plural(words.panel.routes(marginal.length), marginal.length)"
        start-collapsed
        data-testid="marginal-euro"
      >
        <ul class="route-list flex flex-col px-4 pb-3 sm:px-5">
          <FigureAsk v-for="entry in marginal" :key="entry.title" v-slot="{ ask, askLabel, marked }" :detail="entry">
            <li class="flex items-center gap-1" v-bind="marked">
              <button type="button" class="route-row" :aria-label="words.panel.openRoute(entry.title)" @click="openDetail(entry)">
                <span class="min-w-0 text-start type-body">{{ entry.title }}</span>
                <MoneyText :cents="entry.cents" class="shrink-0 type-card-title" />
              </button>
              <AskChatButton v-if="askLabel" :label="askLabel" icon-only @ask="ask" />
            </li>
          </FigureAsk>
        </ul>
      </AppCard>
    </template>

    <ScenarioEditor :year="year" :scenarios="yearScenarios" :refusals="refusals" :grants="workbook.grants" :taken="taken" />

    <AppDialog v-model:open="startingOpen" :title="words.panel.startFrom" :description="ready ? words.panel.startingDescription(ready.company.takenFrom) : ''">
      <ul class="flex flex-col" data-testid="starting-figures">
        <li v-for="line in companyLines" :key="line.title" class="starting-row">
          <span class="min-w-0 type-body">{{ line.title }}</span>
          <BuildUpButton :cents="line.cents" :label="line.title" class="shrink-0 type-row-title" @open="openDetail(line)" />
        </li>
      </ul>
    </AppDialog>
    <FigureDialog v-model:open="detailOpen" :detail="detail" />
  </div>
</template>

<style scoped>
.warning-row,
.starting-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  min-height: 2.5rem;
  padding-block: 0.375rem;
}

.warning-row + .warning-row,
.starting-row + .starting-row {
  border-top: 1px solid var(--border-default);
}

.route-row {
  display: flex;
  min-width: 0;
  flex: 1;
  min-height: 2.75rem;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding-block: 0.75rem;
  border-radius: var(--radius-control);
}

/* The first route reaches up over its padding, so its words start where the list does and a hovered route keeps its padding like the others. */
.route-list > li:first-child {
  margin-top: -0.75rem;
}

.route-list > li + li {
  border-top: 1px solid var(--border-default);
}

.route-row:hover {
  background: var(--surface-elevated);
}
</style>
