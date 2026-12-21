<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { ACCOUNT_EDIT_ROUTE, accountLink, accountNamed, ACCOUNTS_LINK } from './accountLinks'
import { words as accountWords } from './words'
import { INVESTMENT_ACCOUNT_WRITES } from '../../holdings/application/holdingWrites'
import { accountHandover, writeInvestmentAccount } from '../../holdings/application/accountSourceWrites'
import { sourcesRefusalText } from '../../holdings/application/intakeRefusals'
import { accountSources, landingRecords, proposedMailStart, sourcesRefusal } from '../../imports/domain/accountIntake'
import { ibkrMailReader } from '../../mail/domain/ibkrFlexRecipe'
import { handoverWords } from '../../settings/presentation/sourceHandoverWords'
import { words } from '../../settings/presentation/words'
import { firstUnfiledDay } from '../../tax/domain/taxDeadlines'
import { pickedFieldOf, pickForTransaction, useHeldTransactionPage } from '../../transactions/presentation/heldTransaction'
import { TRANSACTIONS_ROUTE } from '../../transactions/domain/transactionLinks'
import { words as transactionWords } from '../../transactions/presentation/words'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import { BY_HAND_SOURCES, INVESTMENT_SOURCES } from '../../workbook/domain/investmentAccount'
import type { InvestmentAccount, InvestmentSource } from '../../workbook/domain/investmentAccount'
import { INVESTMENT_ACCOUNT_RECORDS } from '../../workbook/domain/investmentKinds'
import { draftsOfPeriods, periodsOfDrafts } from '../../../../shared/app/periodDrafts'
import type { PeriodDraft } from '../../../../shared/app/periodDrafts'
import { today } from '../../../../shared/calendar/civilDate'
import { newRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import SourceHandoverAlert from '../../../../shared/ui/SourceHandoverAlert.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds an account at a broker, or edits the one `?account=` names, with where its rows come from on which days. Added for a
 * transaction's field, Save goes back to the transaction with the account picked. Save and Delete each write once with Undo.
 */
const store = useInvestmentsBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')
const text = words.accountForm
const SOURCE_OPTIONS = INVESTMENT_SOURCES.map((source) => ({ value: source, label: text.rowsFromOptions[source] }))

const book = computed(() => state.workbook?.book ?? null)
const adding = computed(() => route.path !== ACCOUNT_EDIT_ROUTE)
const picked = computed(() => (adding.value ? pickedFieldOf(route.query) : null))
const transactionPage = useHeldTransactionPage()
const named = computed(() => (adding.value || book.value === null ? null : accountNamed(book.value.accounts, route.query.account)))

/** Where an account's rows come from now, as the file says or, for one that does not say, as Kuna reads it. Null for a new one. */
function sourcesOf(shown: InvestmentAccount | null): InvestmentAccount['sources'] {
  return shown === null || book.value === null ? null : (accountSources(book.value).get(shown.id) ?? null)
}

interface AccountForm {
  name: string
  note: string
  periods: readonly PeriodDraft<InvestmentSource>[]
}

const { form, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address: [adding, () => route.query.account],
  found: () => adding.value || named.value !== null,
  fill: (): AccountForm => ({ name: named.value?.name ?? '', note: named.value?.note ?? '', periods: draftsOfPeriods(sourcesOf(named.value) ?? BY_HAND_SOURCES) }),
})
/** The account while the page shows it, held while a save or delete leaves, so its title and Delete stay until the page is gone. */
const { record: account } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)
const back = computed(() => {
  if (picked.value !== null) return { to: transactionPage ?? TRANSACTIONS_ROUTE, label: transactionWords.page.backToTransaction }
  return account.value === null ? { to: ACCOUNTS_LINK, label: accountWords.page.allAccounts } : { to: accountLink(account.value), label: account.value.name }
})
const missing = { title: accountWords.page.title, line: accountWords.page.missing, icon: 'i-lucide-wallet' }

const sourcesBefore = computed(() => sourcesOf(account.value))
/** The id the account is checked and written under: its own, or one made for a new account as the page opens. */
const newId = recordIdOf(INVESTMENT_ACCOUNT_RECORDS, newRecordId())
const accountId = computed(() => account.value?.id ?? newId)

/** The form as typed, or a new account's before the page has filled it. */
const fields = computed((): AccountForm => form.value ?? { name: '', note: '', periods: draftsOfPeriods(BY_HAND_SOURCES) })
const { tried, markTried } = useTried()

const nameError = computed(() => (fields.value.name.trim() === '' ? text.nameError : null))
const typed = computed(() => periodsOfDrafts(fields.value.periods, ['mail']))
/** Why each period cannot be kept, said under it once Save is pressed. */
const periodErrors = computed(() => typed.value.problems.map((problem) => (tried.value && problem !== null ? text.period[problem] : null)))
/** The record as typed, or null while its periods cannot be kept. */
const record = computed((): InvestmentAccount | null =>
  typed.value.periods === null ? null : { id: accountId.value, name: fields.value.name.trim(), note: fields.value.note.trim(), sources: typed.value.periods },
)
/** Why the write would refuse the periods, said under them. Rows the change gives another source go with the write, so only a filed tax year refuses. */
const sourcesError = computed(() => {
  const after = record.value
  const current = book.value
  if (after === null || after.sources === null || current === null) return null
  const going = new Set(accountHandover(current, account.value, after)?.records ?? [])
  const kept = landingRecords(current).filter((landing) => !going.has(landing.id))
  const refusal = sourcesRefusal(accountId.value, sourcesBefore.value ?? BY_HAND_SOURCES, after.sources, { kept, back: [] }, firstUnfiledDay(today()))
  return refusal === null ? null : sourcesRefusalText(refusal, false)
})
const readerOff = computed(() => fields.value.periods.some((period) => period.source === 'mail') && ibkrMailReader(book.value)?.on !== true)

/** What saving takes out of the book, in words, or null when it takes nothing out or the save is refused. */
const handover = computed(() => {
  const after = record.value
  const current = book.value
  if (after === null || current === null || sourcesError.value !== null) return null
  const taken = accountHandover(current, account.value, after)
  return taken === null ? null : handoverWords(taken, after.id, current)
})

function changePeriod(place: number, change: Partial<PeriodDraft<InvestmentSource>>): void {
  const shown = form.value
  if (shown === null) return
  const first = place === 0 && change.source === 'mail' && shown.periods[0]?.from === ''
  // A first period of the mail starts on the day after the account's last row by hand, as the mail search starts there.
  const from = first ? proposedMailStart(accountId.value, book.value === null ? [] : landingRecords(book.value), today()) : undefined
  shown.periods = shown.periods.map((period, at) => (at === place ? { ...period, ...change, ...(from === undefined ? {} : { from }) } : period))
}

function addPeriod(): void {
  const shown = form.value
  if (shown === null) return
  const last = shown.periods[shown.periods.length - 1]
  const source = INVESTMENT_SOURCES.find((option) => option !== last?.source) ?? 'by-hand'
  shown.periods = [...shown.periods, { source, from: '' }]
}

function removePeriod(place: number): void {
  if (form.value !== null) form.value.periods = form.value.periods.filter((_period, at) => at !== place)
}

async function save(): Promise<void> {
  markTried()
  const after = record.value
  const current = book.value
  if (nameError.value !== null || sourcesError.value !== null || after === null || current === null) return
  const before = account.value
  const written = await writes.write(before === null ? text.added : text.saved, (unit) => writeInvestmentAccount(unit, current, before, after), {
    failedTitle: before === null ? text.notAdded : text.notSaved,
  })
  if (!written) return
  leaving.value = true
  if (picked.value !== null) pickForTransaction(picked.value, after.id)
  page.value?.leave(picked.value !== null ? (transactionPage ?? TRANSACTIONS_ROUTE) : accountLink(after))
}

async function remove(): Promise<void> {
  const before = account.value
  if (before === null) return
  leaving.value = true
  if (await writes.write(text.deleted, (unit) => unit.of(INVESTMENT_ACCOUNT_WRITES).remove(before), { key: 'delete', failedTitle: text.notDeleted })) page.value?.leaveTo(ACCOUNTS_LINK)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? text.addTitle : text.editTitle"
    :description="account?.name ?? text.description"
    :missing="missing"
    form-id="investment-account"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="account"
    class="max-w-measure"
    data-testid="account-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="account-form">
      <UFormField :label="text.name" :help="text.nameHelp" :error="(tried && nameError) || false" class="sm:col-span-2">
        <UInput v-model="form.name" class="w-full" data-testid="account-name" />
      </UFormField>
      <UFormField :label="text.note" class="sm:col-span-2">
        <UInput v-model="form.note" class="w-full" data-testid="account-note" />
      </UFormField>
      <UFormField :label="text.rowsFrom" :help="form.periods.length > 1 || form.periods[0]?.source !== 'by-hand' ? text.periodsHelp : text.byHandHelp" class="sm:col-span-2">
        <div class="flex flex-col gap-3" data-testid="account-sources">
          <div v-for="(period, place) in form.periods" :key="place" class="flex flex-col gap-2" role="group" :aria-label="text.sourceOf(place + 1)">
            <p v-if="place > 0" class="type-label" aria-hidden="true">{{ text.sourceOf(place + 1) }}</p>
            <ChoiceButtons
              :model-value="period.source"
              :options="SOURCE_OPTIONS"
              :label="text.sourceOf(place + 1)"
              :data-testid="place === 0 ? 'account-rows-from' : 'account-source'"
              @update:model-value="changePeriod(place, { source: $event })"
            />
            <UFormField :label="place === 0 ? text.firstFrom : text.startsOn" :error="periodErrors[place] ?? (place === form.periods.length - 1 && tried && sourcesError) ?? false">
              <div class="flex items-center gap-2">
                <DayField
                  :model-value="period.from"
                  class="min-w-0 flex-1"
                  :data-testid="place === 0 ? 'account-starts-on' : 'account-source-from'"
                  @update:model-value="changePeriod(place, { from: $event })"
                />
                <UButton
                  v-if="place > 0"
                  icon="i-lucide-x"
                  color="neutral"
                  variant="ghost"
                  class="min-h-11 min-w-11 shrink-0 justify-center"
                  :aria-label="text.removeSource"
                  data-testid="account-source-remove"
                  @click="removePeriod(place)"
                />
              </div>
            </UFormField>
          </div>
          <UButton :label="text.addSource" icon="i-lucide-plus" color="neutral" variant="outline" size="sm" class="self-start" data-testid="account-source-add" @click="addPeriod" />
          <NoteLine v-if="readerOff" tone="warning" data-testid="account-reader-off">{{ text.readerOff }}</NoteLine>
          <SourceHandoverAlert v-if="handover !== null" :handover="handover" data-testid="account-handover" />
        </div>
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && account !== null"
        :label="text.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="account-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
