<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { eksWarning } from '../application/eksWarning'
import { newLoanScenario, removeScenario, saveScenario } from '../application/scenarioWrites'
import { blankChange, changeTextsOf, typedChange } from '../domain/changeTexts'
import type { ChangeRules, ChangeTexts } from '../domain/changeTexts'
import type { LoanChange, LoanScenario } from '../domain/loanScenario'
import { fillsMore, offerTexts, typedOffer, wrongInMore } from '../domain/offerTexts'
import type { OfferTexts } from '../domain/offerTexts'
import { moveDates, oldLoanDues, scenarioDues } from '../domain/scenarioDues'
import { offerBase } from '../domain/scenarioPlan'
import { MOST_COMPARED, slotsText, slotsWithAdded } from '../domain/scenarioSlots'
import { scenarioKey, workedScenario } from '../domain/workedScenario'
import ChangeBlock from './ChangeBlock.vue'
import OfferTermsFields from './OfferTermsFields.vue'
import { offerAutoName } from './offerName'
import { outcomeFacts, outcomeHeadline } from './offerOutcome'
import { refusalText } from './scenarioComparison'
import { scenarioMonths } from './scenarioMonths'
import { changeSummary } from './scenariosView'
import { changeErrors, offerErrors, words } from './words'
import { provideLoanWords } from '../../bankLoans/presentation/useLoanWords'
import { offerNamed, SCENARIO_EDIT_ROUTE, scenarioLink, SCENARIOS_ROUTE, scenariosQueryOf } from '../../overview/presentation/loanLinks'
import { useLoansBooks } from '../../workbook/application/loansStore'
import { words as loansWords } from '../../words'
import { today } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { typedCount } from '../../../../shared/text/typedCount'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import SparkLine from '../../../../shared/ui/SparkLine.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { TONE_ICONS } from '../../../../shared/ui/toneText'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds an offer you are weighing, or edits the one `?scenario=` names: its terms on one side and what they come to on the other,
 * worked out as you type. Its extra payments and later changes wait under More terms. Save writes the offer and its changes in one
 * write, so one Undo puts it back. A new offer goes back to Scenarios picked into a free slot. On a phone the outcome follows the
 * fields, and the foot repeats its headline beside Save.
 */
const store = useLoansBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')
const day = today()

/** The changes the Add row offers. A move a saved offer holds still opens. */
const ADDABLE = ['extra-payment', 'regular-extra-payment', 'rate-change'] as const

interface ScenarioForm {
  offer: OfferTexts
  blocks: ChangeTexts[]
}

const adding = computed(() => route.path !== SCENARIO_EDIT_ROUTE)
const named = computed(() => (adding.value || state.workbook === null ? null : offerNamed(state.workbook, route.query.scenario)))
let nextId = 0

const address = [adding, () => route.query.scenario]
const { form, opened, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address,
  found: () => adding.value || named.value !== null,
  compared: ({ offer, blocks }) => ({ offer, blocks: blocks.map(({ id: _id, ...block }) => block) }),
  fill: (): ScenarioForm => {
    const book = named.value
    const terms = book?.scenario.start.kind === 'offer' ? book.scenario.start.terms : null
    const { texts, later } = offerTexts(book?.scenario.name ?? '', terms, book?.changes ?? [], day)
    return { offer: texts, blocks: later.map((change) => changeTextsOf((nextId += 1), change)) }
  },
})
const openBlock = ref<number | null>(null)
/** Whether More terms is open as the person left it, or null to open it when the offer fills a field there or holds a change. */
const morePicked = ref<boolean | null>(null)
const moreOpen = computed({
  get: () => morePicked.value ?? (opened.value !== null && (fillsMore(opened.value.offer) || opened.value.blocks.length > 0)),
  set: (open) => (morePicked.value = open),
})
watch(address, () => {
  openBlock.value = null
  morePicked.value = null
})
/** The offer while the page shows it, held while a save or delete leaves, so its title and Delete stay until the page is gone. */
const { record: editing } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)
/** The comparison Scenarios had when New scenario was pressed, which Save and the link back keep. */
const comparison = computed(() => scenariosQueryOf(route.query))
const back = computed(() =>
  editing.value === null
    ? { to: { path: SCENARIOS_ROUTE, query: comparison.value }, label: words.page.allScenarios }
    : { to: scenarioLink(editing.value.scenario), label: editing.value.scenario.name },
)
const missing = { title: words.page.title, line: words.page.missing, icon: 'i-lucide-scale' }

/** The offer as typed, or a new one's before the page has filled it. */
const offer = computed(() => form.value?.offer ?? offerTexts('', null, [], day).texts)
const blocks = computed(() => form.value?.blocks ?? [])
const { tried, markTried } = useTried()

const loanWords = provideLoanWords(() => offer.value.repayment)

const typed = computed(() => typedOffer(offer.value))

const autoName = computed(() => offerAutoName(offer.value))
const name = computed(() => offer.value.name.trim() || autoName.value)

/** The offer's terms as a bank loan, which its changes apply to. */
const base = computed(() => (typed.value.terms === null ? null : offerBase(name.value, typed.value.terms)))

const dues = computed(() => {
  const loan = base.value?.loan ?? null
  if (loan === null) return []
  return scenarioDues(loan, Math.max(0, ...blocks.value.filter((block) => block.kind === 'move').map((block) => typedCount(block.instalments) ?? 0)))
})
const rules = computed((): ChangeRules | null => (base.value === null ? null : { drawdown: base.value.loan.drawdown, dues: new Set(dues.value.map((due) => due.date)) }))

const typedBlocks = computed(() => blocks.value.map((block) => (rules.value === null ? { change: null, faults: {} } : typedChange(block, rules.value))))

const changes = computed((): LoanChange[] => [...typed.value.rates, ...typedBlocks.value.flatMap(({ change }) => (change === null ? [] : [change]))])

const live = computed(() => (base.value === null ? null : workedScenario('draft', name.value, null, base.value, changes.value, null)))
const summaries = computed(() =>
  typedBlocks.value.map(({ change }) => (change === null ? null : changeSummary(change, loanWords.value.extraDialog.effects, change.kind === 'move' ? (live.value?.breakEven ?? null) : undefined))),
)

const oldDues = computed(() => (base.value === null ? null : oldLoanDues(base.value, changes.value)))
const movable = computed(() => (base.value === null ? null : moveDates(base.value, changes.value)))

/** The due dates a block can pick, and for a move only those it may fall on, keeping the one it holds. */
function dueItemsOf(block: ChangeTexts): { label: string; value: string }[] {
  const allowed = block.kind === 'move' ? movable.value : null
  return dues.value
    .filter((due) => due.date === block.due || allowed === null || allowed.has(due.date))
    .map((due) => ({ label: loanWords.value.ratePeriodDialog.dueDate(dayLabel(due.date), due.number), value: due.date }))
}

function leftAfterOf(block: ChangeTexts): number | null {
  return oldDues.value?.find((due) => due.date === block.due)?.left ?? null
}

function add(kind: (typeof ADDABLE)[number]): void {
  if (form.value === null) return
  const block = blankChange((nextId += 1), kind, dues.value[0]?.date ?? null, null)
  form.value.blocks = [...form.value.blocks, block]
  openBlock.value = block.id
}

function remove(id: number): void {
  if (form.value !== null) form.value.blocks = form.value.blocks.filter((block) => block.id !== id)
}

const facts = computed(() => {
  const outcome = live.value?.outcome ?? null
  if (outcome === null) return []
  const { instalment, rest } = outcomeFacts(outcome, live.value?.eks ?? null)
  return [instalment, ...rest]
})

const eksDiffers = computed(() => eksWarning(live.value?.eks ?? null, typed.value.terms?.bankEks ?? null))

const owed = computed(() => (live.value === null || 'refused' in live.value.plan ? [] : scenarioMonths(live.value.plan, null).map((month) => month.owed)))

const headline = computed(() => (live.value?.outcome ? outcomeHeadline(live.value.outcome) : null))

/** After a Save, whether a field or a change under More terms still stops it. */
const moreWrong = computed(
  () => tried.value && ((typed.value.terms === null && wrongInMore(typed.value.faults)) || (typed.value.terms !== null && typedBlocks.value.some(({ change }) => change === null))),
)

const refusal = computed(() => (live.value !== null && 'refused' in live.value.plan ? refusalText(live.value.plan) : null))

/** Scenarios as it was, with the new offer picked into a free slot unless the first offers already hold it. */
function scenariosWith(added: LoanScenario): { path: string; query: Record<string, string> } {
  const offers = (state.workbook?.scenarios ?? []).filter((book) => book.scenario.start.kind === 'offer').map((book) => scenarioKey(book.scenario))
  const key = scenarioKey(added)
  const slots = slotsWithAdded(comparison.value.compare ?? null, offers.includes(key) ? offers : [...offers, key], key, MOST_COMPARED)
  return { path: SCENARIOS_ROUTE, query: { ...comparison.value, ...(slots === null ? {} : { compare: slotsText(slots) }) } }
}

async function save(): Promise<void> {
  markTried()
  const records = store.state.records
  const terms = typed.value.terms
  if (terms === null) {
    if (wrongInMore(typed.value.faults)) moreOpen.value = true
    return
  }
  const unfinished = blocks.value.find((_, index) => typedBlocks.value[index]?.change === null)
  if (unfinished !== undefined) {
    moreOpen.value = true
    openBlock.value = unfinished.id
    return
  }
  const before = editing.value?.scenario ?? null
  if (records === null || name.value === '' || (!adding.value && before === null)) return
  const start = { kind: 'offer', terms } as const
  const scenario: LoanScenario = before === null ? newLoanScenario({ name: name.value, start }) : { ...before, name: name.value, start }
  const written = await writes.write(before === null ? words.editor.added : words.editor.saved, (unit) => saveScenario(unit, records, scenario, changes.value, before), {
    failedTitle: before === null ? loansWords.form.notAdded : loansWords.form.notSaved,
  })
  if (!written) return
  leaving.value = true
  if (before === null) page.value?.leaveTo(scenariosWith(scenario))
  else page.value?.leave(scenarioLink(scenario))
}

async function removeOffer(): Promise<void> {
  const shown = editing.value
  const records = store.state.records
  if (shown === null || records === null) return
  leaving.value = true
  if (await writes.write(words.list.deleted, (unit) => removeScenario(unit, records, shown.scenario), { key: 'delete', failedTitle: loansWords.form.notDeleted })) page.value?.leaveTo(SCENARIOS_ROUTE)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.editor.addTitle : words.editor.editTitle"
    :description="editing?.scenario.name ?? words.editor.description"
    :missing="missing"
    form-id="scenario-editor"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="scenario"
    class="max-w-measure"
    data-testid="scenario-edit-page"
    @save="save"
  >
    <div v-if="form !== null" class="grid gap-4 @2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] @2xl:items-start" data-testid="scenario-editor">
      <OfferTermsFields v-model="form.offer" v-model:more-open="moreOpen" :tried="tried" :errors="offerErrors(typed.faults)" :auto-name="autoName" :more-wrong="moreWrong" class="min-w-0">
        <template #more>
          <section class="flex flex-col gap-2">
            <h3 class="type-label">{{ words.editor.changes }}</h3>
            <ChangeBlock
              v-for="(block, index) in blocks"
              :key="block.id"
              :model-value="block"
              :open="openBlock === block.id"
              :tried="tried"
              :errors="changeErrors(typedBlocks[index]?.faults ?? {})"
              :due-items="dueItemsOf(block)"
              :summary="summaries[index] ?? null"
              :current-rate="typed.rates[0]?.rate ?? null"
              :left-after="leftAfterOf(block)"
              @update:open="openBlock = $event ? block.id : null"
              @remove="remove(block.id)"
            />
            <div class="flex flex-wrap gap-1.5">
              <UButton
                v-for="kind in ADDABLE"
                :key="kind"
                :label="words.editor.kinds[kind]"
                icon="i-lucide-plus"
                color="neutral"
                variant="outline"
                size="sm"
                :disabled="base === null"
                :data-testid="`scenario-add-${kind}`"
                @click="add(kind)"
              />
            </div>
          </section>
        </template>
      </OfferTermsFields>
      <section class="flex flex-col gap-3 border-t border-default pt-4 @2xl:border-s @2xl:border-t-0 @2xl:ps-4 @2xl:pt-0" aria-labelledby="scenario-outcome-title" data-testid="scenario-outcome">
        <header>
          <h2 id="scenario-outcome-title" class="type-card-title">{{ words.editor.outcome }}</h2>
          <p class="mt-0.5 type-aside">{{ words.editor.asYouType }}</p>
        </header>
        <UAlert v-if="refusal" :icon="TONE_ICONS.warning" color="warning" variant="subtle" :title="words.editor.refused" :description="refusal" />
        <template v-else-if="facts.length > 0">
          <SparkLine :points="owed" colour="var(--scenario-1)" fill :height="56" />
          <FactGrid :facts="facts" />
          <UAlert v-if="eksDiffers" :icon="TONE_ICONS.warning" color="warning" variant="subtle" :description="eksDiffers" data-testid="scenario-eks-differs" />
        </template>
        <p v-else class="type-caption">{{ words.editor.noPlan }}</p>
      </section>
    </div>
    <template #start>
      <p v-if="headline" class="basis-full type-caption @2xl:hidden" data-testid="scenario-headline">
        {{ headline }}
        <NoteLine v-if="eksDiffers" as="span" tone="warning" inline class="ms-1 font-medium" data-testid="scenario-eks-flag">{{ words.editor.eksFlag }}</NoteLine>
      </p>
      <UButton
        v-if="!adding && editing !== null"
        :label="words.editor.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="scenario-delete"
        @click="removeOffer"
      />
    </template>
  </EditPage>
</template>
