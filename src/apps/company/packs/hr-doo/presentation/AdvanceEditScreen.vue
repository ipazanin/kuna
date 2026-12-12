<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'

import { parseCivilDate, today } from '../../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../../shared/calendar/civilDate'
import { rangeContains } from '../../../../../shared/calendar/dateRange'
import { dayLabel } from '../../../../../shared/calendar/dayLabel'
import { periodRange } from '../../../../../shared/calendar/period'
import { periodInWords } from '../../../../../shared/calendar/periodInWords'
import { formatMoney } from '../../../../../shared/money/moneyFormat'
import { amountForTyping, typedAmount } from '../../../../../shared/money/typedAmount'
import type { RecordId } from '../../../../../shared/storage/domain/recordId'
import { recordWithId } from '../../../../../shared/storage/domain/recordsRead'
import { useRecordWrites } from '../../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../../shared/ui/DayField.vue'
import EditPage from '../../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../../shared/ui/FormGrid.vue'
import LabelsSelect from '../../../../../shared/ui/LabelsSelect.vue'
import { detailsStateOf } from '../../../../../shared/ui/detailsPage'
import { useTried } from '../../../../../shared/ui/useTried'
import { useTypedLabels } from '../../../labels/presentation/useTypedLabels'
import { defaultShareOf, ownerShareText, takesOwnerShare, typedOwnerShare } from '../../../owner-share/domain/ownerShare'
import OwnerShareField from '../../../owner-share/presentation/OwnerShareField.vue'
import { useBookedWorkbook } from '../../../transactions/application/useBookedWorkbook'
import { useFilteredLedger } from '../../../transactions/application/useFilteredLedger'
import { useDisplayNames } from '../../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../../workbook/application/workbookStore'
import { recordsOfKindIn } from '../../../workbook/domain/readWorkbook'
import { storesItems } from '../../../workbook/domain/rowItems'
import { inPickingOrder, placedShares } from '../../../workbook/domain/rowPayments'
import { itemIdOfRow } from '../../../workbook/domain/splits'
import { ADVANCE_BUCKETS, newestBookingOf } from '../../../workbook/domain/workbook'
import PaymentsSelect from '../../../workbook/presentation/PaymentsSelect.vue'
import { ownerAdvanceOfDraft, writeOwnerAdvance } from '../application/ownerAdvanceWrites'
import { repaidMoreThanPaid, repaymentChoices } from '../domain/advanceRepayments'
import { OWNER_ADVANCE_RECORDS } from '../domain/hrDooKinds'
import { hrDooWorkbook } from '../domain/hrDooPart'
import { OWNER_ADVANCE_WRITES } from '../domain/hrDooWrites'
import { ownerAdvances, unaccountedCost } from '../domain/ownerAdvances'
import type { UnaccountedReimbursement } from '../domain/ownerAdvances'
import { advanceName } from './advanceName'
import { COMPANY_ADVANCE_NEW_ROUTE, OWED_LINK, advanceIdNamed, advanceLink, itemNamed } from './ownerLinks'
import { words } from './words'

/**
 * Adds a cost the owner paid privately, or edits the one `?advance=` names: its day, amount, category, the owner share of an
 * operating cost, what it was for, its labels and the payments to the owner that paid it back, saved in one write with Undo. A
 * `?payment=` from To review starts a new one as the cost that payment paid back. A saved cost, new or edited, dated outside the period in view says so in its toast, which opens its page.
 */
const store = useWorkbook()
const { state } = store
const booked = useBookedWorkbook()
const ledger = useFilteredLedger()
const writes = useRecordWrites(store)
const names = useDisplayNames()
const route = useRoute()
const router = useRouter()
const page = useTemplateRef('page')
const typed = useTypedLabels()

interface AdvanceForm {
  date: string
  amount: string
  description: string
  category: string
  /** The owner share as typed, blank for none. */
  ownerShare: string
  /** The items of the payments chosen under Paid back by. */
  paidBackBy: string[]
  labels: RecordId[]
}

const adding = computed(() => route.path === COMPANY_ADVANCE_NEW_ROUTE)
const id = computed(() => (adding.value ? null : advanceIdNamed(route.query.advance)))
/** The advance as the tab holds it, with the payments it names. */
const stored = computed(() => {
  const records = state.records
  return id.value === null || records === null || records === undefined ? null : (recordWithId(recordsOfKindIn(records, OWNER_ADVANCE_RECORDS), id.value)?.record ?? null)
})

const form = ref<AdvanceForm | null>(null)
/** The form as the page opened it, which tells what was changed since. */
const opened = ref<AdvanceForm | null>(null)
/** Holds the page on the advance while its delete leaves, since a deleted advance is gone from the books first. */
const leaving = ref(false)
const { tried, markTried } = useTried()

/** Whether the books keep labels, which books from before items do not. */
const labelled = computed(() => state.records !== null && state.records !== undefined && storesItems(state.records))

/** The payment to the owner with the item `payment` while no cost accounts for all of it. */
function unaccountedNamed(payment: RecordId | null): UnaccountedReimbursement | undefined {
  if (payment === null || booked.value === null) return undefined
  const books = hrDooWorkbook(booked.value)
  return ownerAdvances(books.ownerAdvances, books.transactions, books.categories, books.repaidBy).unaccounted.find((line) => itemIdOfRow(line.payment) === payment)
}

/** What a new advance starts on: the cost a payment to the owner from To review paid back, or a blank one on the newest booking. */
function startOfNew(): AdvanceForm {
  const line = unaccountedNamed(itemNamed(route.query.payment))
  if (line === undefined) return { date: newestBookingOf(booked.value?.transactions ?? []) ?? today(), amount: '', description: '', category: '', ownerShare: '', paidBackBy: [], labels: [] }
  const cost = unaccountedCost(line)
  return { date: cost.date, amount: amountForTyping(cost.amount), description: cost.description, category: '', ownerShare: '', paidBackBy: [cost.paidBackBy], labels: [] }
}

function fill(): void {
  if (booked.value === null || state.records === null || state.records === undefined) return
  const read = stored.value
  if (!adding.value && read === null) return
  const start =
    read === null
      ? startOfNew()
      : {
          date: read.date,
          amount: amountForTyping(read.amount),
          description: read.description,
          category: read.category,
          ownerShare: ownerShareText(read.ownerShare) ?? '',
          paidBackBy: [...(read.repaidBy ?? [])],
          labels: [...(read.labels ?? [])],
        }
  form.value = start
  opened.value = { ...start, paidBackBy: [...start.paidBackBy], labels: [...start.labels] }
  typed.forget()
}
watch([adding, id], () => {
  form.value = null
  fill()
})
watch([stored, booked], () => {
  if (form.value === null) fill()
})
fill()

const changed = computed(() => form.value !== null && !leaving.value && JSON.stringify(form.value) !== JSON.stringify(opened.value))
const pageState = computed(() => detailsStateOf(state, form.value !== null && (adding.value || stored.value !== null || leaving.value)))
const named = computed(() => (stored.value === null ? '' : advanceName(stored.value, names.value)))
const back = computed(() => (adding.value || stored.value === null ? { to: OWED_LINK, label: words.advancePage.allAdvances } : { to: advanceLink(stored.value), label: named.value }))
const missing = { title: words.advancePage.advance, line: words.advancePage.missing, description: words.advancePage.missingHelp, icon: 'i-lucide-receipt' }

/** Only the costs an advance can be: categories of the operating and taxes buckets. */
const categoryItems = computed(() =>
  (booked.value?.categories ?? [])
    .filter((candidate) => (ADVANCE_BUCKETS as readonly string[]).includes(candidate.bucket))
    .map((candidate) => ({ label: names.value.category(candidate.slug), value: candidate.slug, bucket: candidate.bucket })),
)

/** Whether the cost takes an owner share, as Transactions offers it: with the owner-pay module on, for an operating cost. */
const sharing = computed(() => {
  const bucket = categoryItems.value.find((item) => item.value === form.value?.category)?.bucket
  return booked.value?.settings.ownerPayModule === true && bucket !== undefined && takesOwnerShare(bucket)
})

/** Another category picked fills in its default share, as a category changed on any cost does, which the field then shows. */
function chooseCategory(category: string): void {
  if (form.value === null || form.value.category === category) return
  form.value.category = category
  form.value.ownerShare = ownerShareText(defaultShareOf(category, booked.value?.categories ?? [])) ?? ''
}

const parsedAmount = computed(() => {
  const cents = typedAmount(form.value?.amount ?? '')
  return cents !== null && cents > 0 ? cents : null
})

/** The payments that may have paid the cost back: those it names, and those no cost accounts for from its day on. None in books from before items. */
const choices = computed(() => {
  const workbook = booked.value
  const day = parseCivilDate(form.value?.date ?? '')
  return workbook === null || day === null ? [] : repaymentChoices(hrDooWorkbook(workbook), stored.value, day)
})

const paymentItems = computed(() =>
  inPickingOrder(choices.value).map((choice) => ({
    label: words.advanceForm.payment(dayLabel(choice.payment.date), formatMoney(choice.amount), choice.payment.description || choice.payment.counterparty || words.advanceForm.paymentToOwner),
    value: choice.item,
  })),
)

/** The payments chosen, in the order they were paid, among those on offer for the day typed. */
const chosen = computed(() => choices.value.filter((choice) => form.value?.paidBackBy.includes(choice.item) ?? false))

/** What of each chosen payment pays the cost back, or null while the amount is not a valid one. */
const applied = computed(() => (parsedAmount.value === null ? null : placedShares(parsedAmount.value, chosen.value)))

/** What the payments the advance names already add up to when the amount is lowered below them, or null. */
const repaidMore = computed(() => (parsedAmount.value === null || applied.value === null ? null : repaidMoreThanPaid(parsedAmount.value, applied.value)))

/** The first chosen payment the cost is paid back in full without, or null. */
const notNeeded = computed(() => {
  const placed = applied.value
  return placed === null ? null : (chosen.value.find((_, index) => placed[index]! <= 0) ?? null)
})

function amountError(): string | null {
  if (parsedAmount.value === null) return words.advanceForm.amountError
  return repaidMore.value === null ? null : words.advanceForm.repaidMore(formatMoney(repaidMore.value))
}

const errors = computed(() => ({
  date: parseCivilDate(form.value?.date ?? '') === null ? words.advanceForm.dateError : null,
  amount: amountError(),
  category: form.value?.category === '' ? words.advanceForm.categoryError : null,
  paidBackBy: notNeeded.value === null ? null : words.advanceForm.notNeeded(dayLabel(notNeeded.value.payment.date)),
}))

/** The share typed, null for none and undefined while it is not one. */
const typedShare = computed(() => typedOwnerShare(form.value?.ownerShare ?? ''))

const valid = computed(() => Object.values(errors.value).every((error) => error === null) && (!sharing.value || typedShare.value !== undefined))

/** Says that a saved cost dated outside the period the list shows is saved but not listed there. */
function outsideView(day: CivilDate): string {
  const current = ledger.value
  if (current === null) return ''
  const range = periodRange(current.filters.period, current.window)
  return range === null || rangeContains(range, day) ? '' : words.advanceForm.outside(periodInWords(current.filters.period, current.window))
}

async function save(): Promise<void> {
  markTried()
  const shown = form.value
  const records = state.records
  const day = parseCivilDate(shown?.date ?? '')
  if (shown === null || !valid.value || day === null || parsedAmount.value === null || records === null || records === undefined || booked.value === null) return
  const share = typedShare.value
  const draft = {
    date: day,
    amount: parsedAmount.value,
    description: shown.description,
    category: shown.category,
    ...(labelled.value ? { labels: shown.labels } : {}),
    ...(sharing.value && share !== undefined ? { ownerShare: share } : {}),
  }
  const before = stored.value
  const advance = ownerAdvanceOfDraft(draft, booked.value.categories, before)
  const outside = outsideView(advance.date)
  const written = await writes.write(
    before === null ? words.advanceForm.added : words.advanceForm.changed,
    (unit) => {
      typed.addCarried(unit, new Set(advance.labels ?? []))
      writeOwnerAdvance(unit, records, before, advance, chosen.value)
    },
    {
      description: `${words.advanceForm.asCategory(formatMoney(advance.amount), names.value.category(advance.category))}${outside}`,
      failedTitle: before === null ? words.advanceForm.notAdded : words.advanceForm.notChanged,
      ...(outside === '' ? {} : { follow: { label: words.advanceForm.openIt, icon: 'i-lucide-receipt', run: () => void router.push(advanceLink(advance)) } }),
    },
  )
  if (!written) return
  leaving.value = true
  page.value?.leave(before === null ? OWED_LINK : advanceLink(advance))
}

async function remove(): Promise<void> {
  const before = stored.value
  if (before === null) return
  leaving.value = true
  const removed = await writes.write(words.advanceForm.deleted, (unit) => unit.of(OWNER_ADVANCE_WRITES).remove(before), {
    description: words.advanceForm.asCategory(formatMoney(before.amount), names.value.category(before.category)),
    key: 'delete',
    failedTitle: words.advanceForm.notDeleted,
  })
  if (removed) page.value?.leaveTo(OWED_LINK)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.advanceForm.addTitle : words.advanceForm.editTitle"
    :description="adding ? words.advanceForm.addDescription : named"
    :missing="missing"
    form-id="advance-form"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="advance"
    class="max-w-measure"
    data-testid="advance-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="advance-form">
      <UFormField :label="words.advanceForm.date" :error="(tried && errors.date) || false">
        <DayField v-model="form.date" class="w-full" data-testid="advance-date" />
      </UFormField>
      <UFormField :label="words.advanceForm.amount" :error="(tried && errors.amount) || false">
        <UInput v-model="form.amount" inputmode="decimal" :placeholder="words.advanceForm.amountPlaceholder" class="w-full" data-testid="advance-amount-field" />
      </UFormField>
      <UFormField :label="words.advanceForm.category" :error="(tried && errors.category) || false" :help="words.advanceForm.categoryHelp" class="sm:col-span-2">
        <USelectMenu
          :model-value="form.category"
          data-testid="advance-category"
          :items="categoryItems"
          value-key="value"
          :placeholder="words.advanceForm.chooseCategory"
          :search-input="{ placeholder: words.advanceForm.searchCategories }"
          class="w-full"
          @update:model-value="chooseCategory"
        />
      </UFormField>
      <OwnerShareField v-if="sharing" v-model="form.ownerShare" :category="form.category" :amount="parsedAmount" :show-error="tried" class="sm:col-span-2" data-testid="advance-owner-share" />
      <UFormField :label="words.advanceForm.forWhat" class="sm:col-span-2">
        <UInput v-model="form.description" :placeholder="words.advanceForm.forWhatPlaceholder" class="w-full" data-testid="advance-description" />
      </UFormField>
      <UFormField v-if="labelled" :label="words.advanceForm.labels" :error="typed.refused.value ?? false" class="sm:col-span-2">
        <LabelsSelect
          v-model="form.labels"
          :labels="typed.choices.value"
          :name="words.advanceForm.labels"
          class="w-full"
          data-testid="advance-labels"
          @create="form.labels = [...typed.withTyped(form.labels, $event)]"
        />
      </UFormField>
      <UFormField v-if="paymentItems.length > 0" :label="words.advanceForm.paidBackBy" :help="words.advanceForm.paidBackHelp" :error="(tried && errors.paidBackBy) || false" class="sm:col-span-2">
        <PaymentsSelect v-model="form.paidBackBy" data-testid="advance-paid-back-by" :payments="paymentItems" :none="words.advanceForm.notPaidBack" :search="words.advanceForm.searchPayments" />
      </UFormField>
      <p class="type-aside sm:col-span-2">{{ words.advanceForm.splitInstead }}</p>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && stored !== null"
        :label="words.advanceForm.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="advance-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
