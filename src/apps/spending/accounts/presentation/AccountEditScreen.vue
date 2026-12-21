<script setup lang="ts">
import { computed, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import { words } from './words'
import { ACCOUNT_WRITES, changeAccount, newAccount } from '../application/accountWrites'
import { cutoverWords } from './startDayMoveWords'
import { handoverWords } from './sourceHandoverWords'
import SourcePeriodsField from './SourcePeriodsField.vue'
import { periodFieldId } from './periodFieldId'
import { draftsOf, periodsOfDrafts } from '../domain/periodDrafts'
import type { PeriodDraft, PeriodDraftProblem } from '../domain/periodDrafts'
import { sourceHandover } from '../domain/sourceHandover'
import { deletesRecords, startDayMove } from '../domain/startDayMove'
import { accountLink, accountNamed, accountPeriodNamed, newAccountStartNamed, SPENDING_ACCOUNT_EDIT_ROUTE, SPENDING_ACCOUNTS_ROUTE } from '../../overview/presentation/spendingLinks'
import type { NewAccountStart } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { ACCOUNT_KINDS, BY_HAND_SOURCES, NEW_ACCOUNT_DEFAULTS, SPENDING_SOURCES, bankLinkOffered, cardsOfText, cardsText, periodsSince, sourcesRefusal } from '../../workbook/domain/account'
import type { AccountKind, SpendingSource } from '../../workbook/domain/account'
import { bankNamesOf } from '../domain/bankNames'
import { words as spendingWords } from '../../words'
import { civilDate, parseCivilDate, today } from '../../../../shared/calendar/civilDate'
import { absAccountMoney, negateAccountMoney, typedAccountAmount, ZERO_ACCOUNT_MONEY } from '../../../../shared/money/accountMoney'
import type { AccountMoney } from '../../../../shared/money/accountMoney'
import { CURRENCY_CODES, EURO } from '../../../../shared/money/currencyCode'
import { amountForTyping } from '../../../../shared/money/typedAmount'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import BankNameField from '../../../../shared/ui/BankNameField.vue'
import CurrencySelect from '../../../../shared/ui/CurrencySelect.vue'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import SourceHandoverAlert from '../../../../shared/ui/SourceHandoverAlert.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'
import { TONE_ICONS } from '../../../../shared/ui/toneText'

/**
 * Adds an account, starting as the address asks, or edits the one `?account=` names: its name, kind, bank, where its rows come
 * from on which days, what it held on the day you start counting from, its IBAN and the cards that pay from it. One with entries
 * is closed rather than deleted. `?period=` opens the page at that period's first day, the start day for the first.
 */
const store = useSpendingBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const adding = computed(() => route.path !== SPENDING_ACCOUNT_EDIT_ROUTE)
const named = computed(() => (adding.value || state.workbook === null ? null : accountNamed(state.workbook.accounts, route.query.account)))

/** The account's fields, or a new one's from what the address starts it with. The opening is typed as an amount of zero or more, since a phone's number pad has no minus, and `overdrawn` says it was below zero. */
function fillAccount(): AccountForm {
  const shown = named.value
  const start: NewAccountStart = adding.value ? newAccountStartNamed(route.query) : {}
  return {
    name: shown?.name ?? '',
    kind: shown?.kind ?? start.kind ?? 'bank',
    bank: shown?.bank ?? '',
    currency: shown?.currency ?? start.currency ?? EURO,
    ...openingFields(shown?.opening ?? null),
    openedOn: shown?.openedOn ?? start.day ?? today(),
    iban: shown?.iban ?? '',
    cards: cardsText(shown?.cards ?? NEW_ACCOUNT_DEFAULTS.cards),
    periods: shown === null ? [{ source: start.source ?? 'by-hand', from: '' }] : draftsOf(shown.sources),
  }
}

interface AccountForm {
  name: string
  kind: AccountKind
  bank: string
  currency: string
  opening: string
  overdrawn: boolean
  openedOn: string
  iban: string
  cards: string
  periods: readonly PeriodDraft[]
}

/** The opening as its field and switch show it, blank for a new account. */
function openingFields(amount: AccountMoney | null): { opening: string; overdrawn: boolean } {
  return amount === null ? { opening: '', overdrawn: false } : { opening: amountForTyping(absAccountMoney(amount)), overdrawn: amount < 0 }
}

const { form, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address: [adding, () => route.query.account],
  found: () => adding.value || named.value !== null,
  fill: fillAccount,
})
/** The account while the page shows it, held while a save or delete leaves, so its title and Delete stay until the page is gone. */
const { record: account } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)
const back = computed(() => (adding.value || account.value === null ? { to: SPENDING_ACCOUNTS_ROUTE, label: words.allAccounts } : { to: accountLink(account.value), label: account.value.name }))
const missing = { title: screenWords.account, line: words.missing, icon: 'i-lucide-landmark' }
const focus = computed(() => {
  const period = adding.value ? null : accountPeriodNamed(route.query.period)
  return period === null ? undefined : periodFieldId(period)
})

const KIND_OPTIONS = ACCOUNT_KINDS.map((kind) => ({ value: kind, label: words.kinds[kind] }))

/** The form as typed, or a new account's before the page has filled it. */
const fields = computed(() => form.value ?? fillAccount())
const kind = computed(() => fields.value.kind)
const periods = computed(() => fields.value.periods)
const { tried, markTried } = useTried()

/** The banks the book's accounts and saved recipes name, which the bank field suggests. */
const banks = computed(() => bankNamesOf([...(state.workbook?.accounts ?? []), ...(state.workbook?.recipes ?? [])]))

/** An account that entries name keeps its currency, since their amounts are in it. */
const hasEntries = computed(() => account.value !== null && (state.workbook?.transactions ?? []).some((row) => row.account === account.value?.id))

const openingAmount = computed(() => {
  const amount = fields.value.opening.trim() === '' ? ZERO_ACCOUNT_MONEY : typedAccountAmount(fields.value.opening)
  return amount !== null && fields.value.overdrawn ? negateAccountMoney(amount) : amount
})
const openedDay = computed(() => parseCivilDate(fields.value.openedOn))
/** What moving the start day to the day typed does, or null for a new account and for the day it starts on now. */
const move = computed(() => {
  const book = state.workbook
  return account.value === null || book === null || openedDay.value === null ? null : startDayMove(book, account.value, openedDay.value)
})
const cutover = computed(() => (move.value?.direction === 'later' && deletesRecords(move.value) ? move.value : null))

/** Kuna fills in the opening that keeps today's balance whenever the start day moves, and the person may type over it. */
watch(
  () => move.value?.opening ?? null,
  (worked) => {
    if (account.value !== null && form.value !== null) Object.assign(form.value, openingFields(worked ?? account.value.opening))
  },
)

const shownCutover = computed(() => {
  const book = state.workbook
  return cutover.value === null || book === null ? null : cutoverWords(cutover.value, book)
})
const earlierFromBank = computed(() => move.value?.direction === 'earlier' && kind.value !== 'cash')

const settings = computed(() => state.workbook?.settings ?? { bankSyncApplication: '' })
const offersBankLink = computed(() => bankLinkOffered(kind.value, account.value, settings.value))
/** The sources a person may pick: none but by hand on cash, and the bank link only where it is offered. */
const sourceOptions = computed<readonly SpendingSource[]>(() => (kind.value === 'cash' ? ['by-hand'] : SPENDING_SOURCES.filter((source) => source !== 'bank-link' || offersBankLink.value)))
const typedPeriods = computed(() => periodsOfDrafts(kind.value === 'cash' ? BY_HAND_SOURCES.map((period) => ({ source: period.source, from: '' })) : periods.value, openedDay.value))
/** The periods as typed from the start day typed, or null while one cannot be kept. */
const pickedSources = computed(() => {
  const periodsTyped = typedPeriods.value.periods
  return periodsTyped === null ? null : periodsSince(periodsTyped, openedDay.value ?? today())
})
const PERIOD_PROBLEMS: Readonly<Record<PeriodDraftProblem, string>> = {
  'day-needed': words.rowsFromChoice.dayNeeded,
  'after-earlier': words.rowsFromChoice.afterEarlier,
  'same-as-earlier': words.rowsFromChoice.sameAsEarlier,
}
const periodErrors = computed(() => typedPeriods.value.problems.map((problem) => (tried.value && problem !== null ? PERIOD_PROBLEMS[problem] : null)))
/** The help for where the last source's rows come from, and how the periods follow one another when there are several. */
const sourcesHelp = computed(() => {
  const last = periods.value[periods.value.length - 1]?.source ?? 'by-hand'
  const own = last === 'bank-link' ? words.rowsFromChoice.bankLinkHelp(words.form.openedOn) : last === 'provider-file' ? words.rowsFromChoice.statementFileHelp : words.rowsFromChoice.byHandHelp
  return periods.value.length > 1 ? `${words.rowsFromChoice.periodsHelp} ${own}` : own
})
/** What giving days to another source deletes, past what moving the start day later already does. */
const handover = computed(() => {
  const book = state.workbook
  const sources = pickedSources.value
  if (account.value === null || book === null || sources === null) return null
  const goneBefore = new Set((move.value?.direction === 'later' ? move.value.rows : []).map((row) => row.id))
  return sourceHandover({ ...book, transactions: book.transactions.filter((row) => !goneBefore.has(row.id)) }, account.value, sources)
})
const shownHandover = computed(() => {
  const book = state.workbook
  return handover.value === null || book === null ? null : handoverWords(handover.value, book, today())
})
/** Whether saving deletes rows, so its button says so. */
const deletes = computed(() => cutover.value !== null || shownHandover.value !== null)

/** None on cash, which no card pays from. */
const typedCards = computed(() => (kind.value === 'cash' ? NEW_ACCOUNT_DEFAULTS.cards : cardsOfText(fields.value.cards)))

const pickedCurrency = computed(() => CURRENCY_CODES.find((code) => code === fields.value.currency) ?? null)

const errors = computed(() => ({
  name: fields.value.name.trim() === '' ? words.form.nameError : null,
  opening: openingAmount.value === null ? words.form.anAmount : null,
  openedOn: openedDay.value === null ? spendingWords.form.aDate(civilDate(2026, 1, 1)) : null,
  cards: typedCards.value === null ? words.form.cardsError : null,
  iban: sourcesRefusal({ kind: kind.value, iban: fields.value.iban, sources: pickedSources.value ?? BY_HAND_SOURCES }, account.value, settings.value) === null ? null : words.rowsFromChoice.ibanNeeded,
  periods: pickedSources.value === null ? words.rowsFromChoice.dayNeeded : null,
}))

async function save(): Promise<void> {
  markTried()
  const amount = openingAmount.value
  const day = openedDay.value
  const code = pickedCurrency.value
  const typedCardList = typedCards.value
  const sources = pickedSources.value
  if (Object.values(errors.value).some((error) => error !== null) || amount === null || day === null || code === null || typedCardList === null || sources === null) return
  const before = account.value
  const typed = fields.value
  const saved = newAccount({
    name: typed.name,
    kind: typed.kind,
    bank: typed.bank.trim() === '' ? null : typed.bank.trim(),
    currency: code,
    opening: amount,
    openedOn: day,
    iban: typed.iban,
    cards: typedCardList,
    sources,
    closed: before?.closed ?? NEW_ACCOUNT_DEFAULTS.closed,
  })
  const records = state.records
  if (before !== null && records === null) return
  const written =
    before === null || records === null
      ? await writes.write(words.form.added, (unit) => unit.of(ACCOUNT_WRITES).add(saved), { failedTitle: spendingWords.form.notAdded })
      : await writes.write(words.form.saved, (unit) => changeAccount(unit, records, before, { ...saved, id: before.id }, move.value, handover.value), { failedTitle: spendingWords.form.notSaved })
  if (!written) return
  leaving.value = true
  page.value?.leave(before === null ? SPENDING_ACCOUNTS_ROUTE : accountLink(before))
}

async function closeOrReopen(): Promise<void> {
  const before = account.value
  if (before === null) return
  const title = before.closed ? words.form.reopened : words.form.closedToast
  if (!(await writes.write(title, (unit) => unit.of(ACCOUNT_WRITES).change(before, { ...before, closed: !before.closed }), { key: 'close', failedTitle: spendingWords.form.notSaved }))) return
  leaving.value = true
  page.value?.leave(accountLink(before))
}

async function remove(): Promise<void> {
  const before = account.value
  if (before === null) return
  leaving.value = true
  if (await writes.write(words.form.deleted, (unit) => unit.of(ACCOUNT_WRITES).remove(before), { key: 'delete', failedTitle: spendingWords.form.notDeleted }))
    page.value?.leaveTo(SPENDING_ACCOUNTS_ROUTE)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.form.addTitle : words.form.editTitle"
    :description="adding ? words.form.description : (account?.name ?? '')"
    :missing="missing"
    form-id="spending-account"
    :changed="changed"
    :adding="adding"
    :other-save="!adding && deletes ? { label: words.form.cutover.save, icon: 'i-lucide-trash-2', color: 'error' } : null"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-account"
    :focus="focus"
    class="max-w-measure"
    data-testid="spending-account-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null">
      <UFormField :label="words.form.name" :error="(tried && errors.name) || false" class="sm:col-span-2">
        <UInput v-model="form.name" :placeholder="words.form.namePlaceholder" class="w-full" data-testid="spending-account-name" />
      </UFormField>
      <UFormField :label="words.form.kind" class="sm:col-span-2">
        <ChoiceButtons v-model="form.kind" :options="KIND_OPTIONS" :label="words.form.kind" data-testid="spending-account-kind" />
      </UFormField>
      <UFormField v-if="form.kind !== 'cash'" :label="words.rowsFromChoice.label" :help="sourcesHelp" class="sm:col-span-2">
        <SourcePeriodsField v-model="form.periods" :options="sourceOptions" :errors="periodErrors" />
      </UFormField>
      <UFormField v-if="form.kind !== 'cash'" :label="words.form.iban" :error="(tried && errors.iban) || false" class="sm:col-span-2">
        <UInput v-model="form.iban" autocomplete="off" spellcheck="false" class="w-full" data-testid="spending-account-iban" />
      </UFormField>
      <UFormField v-if="form.kind !== 'cash'" :label="words.form.cards" :help="words.form.cardsHelp" :error="(tried && errors.cards) || false" class="sm:col-span-2">
        <UInput v-model="form.cards" autocomplete="off" spellcheck="false" class="w-full" data-testid="spending-account-cards" />
      </UFormField>
      <UFormField v-if="form.kind !== 'cash'" :label="words.form.bank">
        <BankNameField v-model="form.bank" :banks="banks" :iban="form.iban" data-testid="spending-account-bank" />
      </UFormField>
      <UFormField :label="words.form.currency" v-bind="hasEntries ? { help: words.form.currencyKept } : {}">
        <CurrencySelect v-model="form.currency" :search="words.form.findCurrency" :disabled="hasEntries" class="w-full" data-testid="spending-account-currency" />
      </UFormField>
      <div class="flex flex-col gap-2">
        <UFormField :label="words.form.opening" :help="words.form.openingHelp" :error="(tried && errors.opening) || false">
          <MoneyInput v-model="form.opening" :placeholder="spendingWords.form.amountPlaceholder" class="w-full" data-testid="spending-account-opening" />
        </UFormField>
        <USwitch v-model="form.overdrawn" :label="words.form.overdrawn" class="min-h-11" data-testid="spending-account-overdrawn" />
      </div>
      <UFormField :id="periodFieldId(0)" :label="words.form.openedOn" :error="(tried && errors.openedOn) || false" v-bind="earlierFromBank ? { help: words.form.earlierStart } : {}">
        <DayField v-model="form.openedOn" class="w-full" data-testid="spending-account-opened-on" />
      </UFormField>
      <UAlert v-if="shownCutover !== null" :icon="TONE_ICONS.warning" color="warning" variant="subtle" :title="shownCutover.title" data-testid="spending-account-cutover">
        <template #description>
          <ul v-if="shownCutover.goes.length > 1" class="list-disc ps-5">
            <li v-for="line in shownCutover.goes" :key="line">{{ line }}</li>
          </ul>
          <p v-else>{{ shownCutover.goes[0] }}</p>
          <p v-if="shownCutover.loneLegs !== null" class="mt-2">{{ shownCutover.loneLegs }}</p>
          <p class="mt-2">{{ shownCutover.opening }}</p>
        </template>
      </UAlert>
      <SourceHandoverAlert v-if="shownHandover !== null" :handover="shownHandover" class="sm:col-span-2" data-testid="spending-account-handover" />
      <p v-if="account !== null && hasEntries" class="type-caption sm:col-span-2" data-testid="spending-account-has-entries">{{ words.form.hasEntries }}</p>
    </FormGrid>
    <template #start>
      <UButton
        v-if="account !== null && !hasEntries"
        :label="words.form.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-account-delete"
        @click="remove"
      />
      <UButton
        v-if="account !== null && (hasEntries || account.closed)"
        :label="account.closed ? words.form.reopen : words.form.close"
        :icon="account.closed ? 'i-lucide-archive-restore' : 'i-lucide-archive'"
        color="neutral"
        variant="ghost"
        :loading="writes.saving('close')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-account-close"
        @click="closeOrReopen"
      />
    </template>
  </EditPage>
</template>
