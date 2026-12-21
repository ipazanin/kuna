<script setup lang="ts">
import { computed, useId, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { MOVEMENT_WRITES, newMovement } from '../application/informalLoanWrites'
import { movementEntries, owningEntry } from '../application/movementEntries'
import { words as movementWords } from '../application/words'
import { MOVEMENT_KIND_NAMES } from './informalLoanView'
import { words } from './words'
import { informalLoanLink, informalLoanNamed, LOANS_OVERVIEW_ROUTE, MOVEMENT_EDIT_ROUTE, movementLink, movementNamed } from '../../overview/presentation/loanLinks'
import { useLoansBooks } from '../../workbook/application/loansStore'
import { beforeLoanStarts } from '../../workbook/domain/informalLoan'
import { MOVEMENT_KINDS } from '../../workbook/domain/movement'
import type { Movement, MovementKind } from '../../workbook/domain/movement'
import { words as loansWords } from '../../words'
import { civilDate, parseCivilDate, today } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { plainAmount } from '../../../../shared/money/money'
import { typedAmount } from '../../../../shared/money/typedAmount'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../shared/ui/DayField.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds a movement to the informal loan `?loan=` names, or edits the movement `?movement=` names: one dated change to what the
 * loan owes, more borrowed, in money or in kind, or some repaid or forgiven. A movement someone else paid for you keeps the date,
 * amount and kind of its entry in Spending and is deleted with that entry, so only its note changes here.
 */
const store = useLoansBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const KIND_HELP: Readonly<Record<MovementKind, string>> = words.movementForm.help
const KIND_ITEMS = MOVEMENT_KINDS.map((kind) => ({ label: MOVEMENT_KIND_NAMES[kind], value: kind }))

interface MovementForm {
  date: string
  kind: MovementKind
  amount: string
  note: string
}

function formOf(movement: Movement | null): MovementForm {
  return { date: movement?.date ?? today(), kind: movement?.kind ?? 'repaid', amount: movement === null ? '' : plainAmount(movement.amount), note: movement?.note ?? '' }
}

const adding = computed(() => route.path !== MOVEMENT_EDIT_ROUTE)
const named = computed(() => (adding.value || state.workbook === null ? null : movementNamed(state.workbook, route.query.movement)))
/** The loan a new movement goes on. */
const addedTo = computed(() => (!adding.value || state.workbook === null ? null : informalLoanNamed(state.workbook, route.query.loan)))
const { form, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address: [adding, () => route.query.loan, () => route.query.movement],
  found: () => (adding.value ? addedTo.value : named.value) !== null,
  fill: () => formOf(named.value?.movement ?? null),
})
/** The movement while the page shows it, held while a save or delete leaves, so its title and Delete stay until the page is gone. */
const { record: editing } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)
const owner = computed(() => (editing.value === null ? null : owningEntry(movementEntries(), editing.value.movement)))
const ownedNoteId = useId()
const ownedNote = computed(() => (owner.value === null ? undefined : ownedNoteId))
const loanBook = computed(() => (adding.value ? addedTo.value : (editing.value?.book ?? null)))
const back = computed(() => {
  if (editing.value !== null) return { to: movementLink(editing.value.movement), label: MOVEMENT_KIND_NAMES[editing.value.movement.kind] }
  return loanBook.value === null ? { to: LOANS_OVERVIEW_ROUTE, label: words.allLoans } : { to: informalLoanLink(loanBook.value.loan), label: loanBook.value.loan.name }
})
const description = computed(() => {
  if (editing.value !== null) return words.tiles.kindOn(MOVEMENT_KIND_NAMES[editing.value.movement.kind], dayLabel(editing.value.movement.date))
  return loanBook.value === null ? '' : words.movementForm.description(loanBook.value.loan.name)
})
const missing = computed(() =>
  adding.value
    ? { title: words.movementForm.addTitle, line: words.missing, icon: 'i-lucide-handshake' }
    : { title: words.movementPage.title, line: movementWords.movementMissing, icon: 'i-lucide-handshake' },
)

/** The form as typed, or a new movement's before the page has filled it. */
const typed = computed(() => form.value ?? formOf(null))
const { tried, markTried } = useTried()

const parsedAmount = computed(() => {
  const cents = typedAmount(typed.value.amount)
  return cents !== null && cents > 0 ? cents : null
})

const errors = computed(() => {
  if (owner.value !== null) return { date: null, amount: null }
  const day = parseCivilDate(typed.value.date)
  const loan = loanBook.value?.loan ?? null
  return {
    date: day === null ? loansWords.form.aDate(civilDate(2026, 10, 12)) : loan !== null && beforeLoanStarts(loan, day) ? words.movementForm.afterStart : null,
    amount: parsedAmount.value === null ? loansWords.form.anAmount : null,
  }
})

async function save(): Promise<void> {
  markTried()
  const day = parseCivilDate(typed.value.date)
  const loan = loanBook.value?.loan ?? null
  if (Object.values(errors.value).some((error) => error !== null) || day === null || parsedAmount.value === null || loan === null) return
  const movement = newMovement({ loan: loan.id, date: day, kind: typed.value.kind, amount: parsedAmount.value, note: typed.value.note })
  const before = editing.value?.movement ?? null
  if (before === null) {
    if (!(await writes.write(words.movementForm.added, (unit) => unit.of(MOVEMENT_WRITES).add(movement), { failedTitle: loansWords.form.notAdded }))) return
    leaving.value = true
    page.value?.leave(movementLink(movement))
    return
  }
  const after = owner.value === null ? { ...movement, id: before.id } : { ...before, note: movement.note }
  if (!(await writes.write(words.movementForm.saved, (unit) => unit.of(MOVEMENT_WRITES).change(before, after), { failedTitle: loansWords.form.notSaved }))) return
  leaving.value = true
  page.value?.leave(movementLink(before))
}

async function remove(): Promise<void> {
  const shown = editing.value
  if (shown === null) return
  leaving.value = true
  if (await writes.write(words.movementForm.deleted, (unit) => unit.of(MOVEMENT_WRITES).remove(shown.movement), { key: 'delete', failedTitle: loansWords.form.notDeleted }))
    page.value?.leaveTo(informalLoanLink(shown.book.loan))
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.movementForm.addTitle : words.movementForm.changeTitle"
    :description="description"
    :missing="missing"
    form-id="movement"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="movement"
    class="max-w-measure"
    data-testid="movement-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="movement-form">
      <NoteLine v-if="owner !== null" :id="ownedNoteId" tone="info" class="max-w-prose sm:col-span-2" data-testid="movement-owned-by-entry">{{
        words.movementForm.ownedByEntry(owner.payee)
      }}</NoteLine>
      <UFormField :label="words.movementForm.date" :error="(tried && errors.date) || false">
        <DayField v-model="form.date" :disabled="owner !== null" :aria-describedby="ownedNote" class="w-full" data-testid="movement-date" />
      </UFormField>
      <UFormField :label="words.movementForm.amount" :error="(tried && errors.amount) || false">
        <MoneyInput v-model="form.amount" :placeholder="loansWords.form.amountPlaceholder" :disabled="owner !== null" :aria-describedby="ownedNote" class="w-full" data-testid="movement-amount" />
      </UFormField>
      <UFormField :label="words.movementForm.kind" :help="KIND_HELP[form.kind]" class="sm:col-span-2">
        <USelect v-model="form.kind" :items="KIND_ITEMS" :disabled="owner !== null" :aria-describedby="ownedNote" class="w-full" data-testid="movement-kind" />
      </UFormField>
      <UFormField :label="loansWords.form.note" :help="words.movementForm.noteHelp" class="sm:col-span-2">
        <UInput v-model="form.note" class="w-full" data-testid="movement-note" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton v-if="owner !== null" :to="owner.to" :label="words.movementForm.openEntry" trailing-icon="i-lucide-arrow-right" color="neutral" variant="ghost" data-testid="movement-open-entry" />
      <UButton
        v-else-if="!adding && editing !== null"
        :label="words.movementForm.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="movement-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
