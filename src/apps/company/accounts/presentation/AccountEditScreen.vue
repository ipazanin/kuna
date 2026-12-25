<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { COMPANY_ACCOUNT_EDIT_ROUTE, COMPANY_ACCOUNTS_ROUTE, accountCopyNamed, accountLink, accountPeriodNamed, accountSlugNamed, editAccountLink } from './accountLinks'
import { handoverWords } from './sourceHandoverWords'
import { unreadInWords } from './unreadInWords'
import { words } from './words'
import { installedPack } from '../../packs/packContribution'
import { accountUses, periodsRefusalText, writeAccount } from '../application/accountWrites'
import { SOURCE_NAMES } from '../application/sourcesInWords'
import { words as refusalWords } from '../application/words'
import { NEW_ACCOUNT_DRAFT, accountDraftErrors, accountDraftsOf, accountsOfDrafts, sourcesOfDraft, storedAccountAt, unreadAccounts } from '../domain/accountDrafts'
import type { AccountDraft, AccountFieldProblem } from '../domain/accountDrafts'
import { accountChangeRefusals } from '../domain/accountGuards'
import { sourceHandover } from '../domain/sourceHandover'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { words as bookWords } from '../../workbook/application/words'
import { sharedBanks, accountBankNames } from '../../workbook/domain/accountBanks'
import type { AccountRecord } from '../../workbook/domain/accountsReading'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'
import { datedOriginsOf } from '../../workbook/domain/accountSources'
import { companyBooksOf, recordsOfKindIn } from '../../workbook/domain/readWorkbook'
import type { RecordsOfKind } from '../../workbook/domain/readWorkbook'
import { draftErrorsInWords, keepsUsedName } from '../../workbook/domain/recordDrafts'
import { storedItemsOfRow } from '../../workbook/domain/rowItems'
import { slugInWords } from '../../workbook/domain/slugInWords'
import { COMPANY_SOURCES } from '../../workbook/domain/workbook'
import type { CompanySource } from '../../workbook/domain/workbook'
import { periodsChangeRefusal } from '../../../../shared/app/accountSource'
import type { PeriodDraft } from '../../../../shared/app/periodDrafts'
import { today } from '../../../../shared/calendar/civilDate'
import { NO_RECORDS, storedOf } from '../../../../shared/storage/domain/recordsRead'
import type { StoredRecord } from '../../../../shared/storage/domain/recordsRead'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { capitalised } from '../../../../shared/text/capitalised'
import { listInWords } from '../../../../shared/text/listInWords'
import { normaliseIban } from '../../../../shared/text/fold'
import { plural } from '../../../../shared/text/translation'
import BankNameField from '../../../../shared/ui/BankNameField.vue'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import CurrencySelect from '../../../../shared/ui/CurrencySelect.vue'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'
import SourceHandoverAlert from '../../../../shared/ui/SourceHandoverAlert.vue'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds a bank account of the company, starting with the short name `?account=` gives, or edits the one `?account=` and `?copy=` name,
 * refused ones and the later of two that share a name included so they can be fixed: the name its ledger rows use, what the screens
 * call it, its IBAN, currency and bank, and where its rows come from on which days. It is checked against every other account, and
 * saving writes it alone, over the row as the page filled from it. `?period=` opens the page at that source's first day.
 */
const store = useWorkbook()
const { state } = store
const writes = useRecordWrites(store)
const names = useDisplayNames()
const route = useRoute()
const page = useTemplateRef('page')
const { tried, markTried } = useTried()

const SOURCE_OPTIONS: readonly { readonly value: CompanySource; readonly label: string }[] = COMPANY_SOURCES.map((source) => ({ value: source, label: SOURCE_NAMES[source] }))

const adding = computed(() => route.path !== COMPANY_ACCOUNT_EDIT_ROUTE)
const slug = computed(() => accountSlugNamed(route.query.account) ?? '')
const copy = computed(() => accountCopyNamed(route.query.copy))

/** The accounts as stored, refused ones included, so a refused one can be fixed here. */
const stored = computed(() => storedOf(state.records?.accounts ?? NO_RECORDS))
const savedDrafts = computed(() => accountDraftsOf(stored.value, state.workbook?.accounts ?? []))

/** Where the account stands among the saved drafts, or null for a new one or one the books do not hold. */
const place = computed(() => (adding.value ? null : storedAccountAt(stored.value, slug.value, copy.value)))

/**
 * The accounts as stored when the page filled, which the draft's place points into. A sync may add or take out rows while the page
 * is open, so Save and Delete write over the row as it was read here, and the write refuses when that row is gone or changed since.
 */
const filledRows = shallowRef<readonly StoredRecord<AccountRecord, CompanyBookProblem>[]>([])
/** Why the kind refuses the account as typed, said under its name, once Save tried it. */
const kindRefusal = ref<string | null>(null)

const {
  form: draft,
  opened,
  leaving,
  changed,
  pageState,
} = useEditPageForm({
  books: state,
  address: [adding, slug, copy],
  adding: () => adding.value,
  named: () => (place.value === null ? null : savedDrafts.value[place.value]!),
  fill: (saved) => saved ?? { ...NEW_ACCOUNT_DRAFT, account: slug.value },
})
watch(
  opened,
  () => {
    filledRows.value = stored.value
    kindRefusal.value = null
  },
  { immediate: true },
)
const back = computed(() =>
  adding.value || place.value === null ? { to: COMPANY_ACCOUNTS_ROUTE, label: words.allAccounts } : { to: accountLink(slug.value, copy.value), label: names.value.account(slug.value) },
)
const missing = { title: words.account, line: words.missing, description: words.missingHelp, icon: 'i-lucide-landmark' }
const focus = computed(() => {
  const period = adding.value ? null : accountPeriodNamed(route.query.period)
  return period === null ? undefined : periodFieldId(period)
})

/** The draft as typed, or a new one before the page has filled it. */
const typed = computed(() => draft.value ?? NEW_ACCOUNT_DRAFT)

/** Every account with this one as typed, which the checks across accounts read. */
const drafts = computed(() => (place.value === null ? [...savedDrafts.value, typed.value] : savedDrafts.value.map((saved, at) => (at === place.value ? typed.value : saved))))
const index = computed(() => place.value ?? savedDrafts.value.length)

const recordsOnScreen: RecordsOfKind = (kind) => (state.records === null ? NO_RECORDS : recordsOfKindIn(state.records, kind))
const uses = computed(() => accountUses(recordsOnScreen))
const usedNames = computed(() => new Set(uses.value.keys()))
const savedName = computed(() => typed.value.savedName.trim().toLowerCase())
/** An account ledger rows name keeps its name, and the words that say what uses it. */
const inUse = computed(() => (keepsUsedName(typed.value, drafts.value, usedNames.value) ? words.page.inUse(listInWords((uses.value.get(savedName.value) ?? []).map(refusalWords.accountUse))) : null))

const banks = computed(() => accountBankNames(state.workbook?.accounts ?? []))
const booksCurrency = computed(() => state.workbook?.settings.currency ?? '')

const typedPeriods = computed(() => sourcesOfDraft(typed.value))

/**
 * What saving the account's new periods does: why the write would refuse them, or the rows it takes out of the ledger for the new
 * source to bring again. The write takes those rows out with the periods, so only a filed day refuses.
 */
const periodsCheck = computed(() => {
  const workbook = state.workbook
  const after = typedPeriods.value.periods
  const was = workbook?.accounts.find((account) => account.slug === savedName.value)
  if (workbook === null || after === null || was === undefined || typed.value.saved === null) return { fault: null, warning: null }
  const handover = sourceHandover(was, after, workbook.transactions)
  const going = new Set(handover?.rows.map((row) => row.id) ?? [])
  const left = workbook.transactions.filter((row) => !going.has(row.id))
  const refusal = periodsChangeRefusal(was.sources, after, datedOriginsOf(was, was.sources, left), installedPack().firstOpenDay(today()))
  if (refusal !== null) return { fault: periodsRefusalText(refusal, false), warning: null }
  const items = state.records?.items ?? NO_RECORDS
  return { fault: null, warning: handover === null ? null : handoverWords(handover, (row) => storedItemsOfRow(items, row).some((item) => item.invoice !== null)) }
})

/** Why the write would refuse the IBAN as typed: not one, kept while ledger rows name the account, or another account's or a client's. */
const ibanRefusal = computed(() => {
  const cells = (account: AccountDraft) => ({ slug: account.account.trim().toLowerCase(), iban: normaliseIban(account.iban) })
  const before = place.value === null ? null : { slug: savedName.value, iban: normaliseIban(savedDrafts.value[place.value]!.iban) }
  const others = drafts.value.filter((_, at) => at !== index.value).map(cells)
  const clientIbans = new Map((state.workbook?.clients ?? []).flatMap((client) => client.ibans.map((iban) => [iban, client.slug] as const)))
  const refusal = accountChangeRefusals([{ before, after: cells(typed.value) }], others, { named: uses.value, clientIbans }).find((found) => found.kind !== 'name')
  return refusal === undefined ? null : refusalWords.accountRefusal(refusal)
})

/**
 * While the books read the saved account's short name as another account's too, they count neither in cash, which the name field
 * warns of before Save on either copy. A name typed over it is checked on Save instead.
 */
const namedTwice = computed(() => {
  if (place.value === null || typed.value.account.trim().toLowerCase() !== savedName.value) return null
  const problem = unreadAccounts(state.records?.accounts ?? NO_RECORDS).find((row) => row.slug === slug.value && row.copy === copy.value)?.problem
  return problem?.kind === 'account-named-twice' ? unreadInWords(problem) : null
})

const errors = computed(() => {
  const worded = (problem: AccountFieldProblem): string => (problem.kind === 'used-above' ? words.page.nameTaken(typed.value.account.trim().toLowerCase()) : refusalWords.accountField(problem))
  const found = draftErrorsInWords(accountDraftErrors(drafts.value, usedNames.value), worded).get(index.value) ?? {}
  // A period's own problem is said under that period, so the field as a whole says only why the write would refuse the periods.
  return { account: found.account ?? null, currency: found.currency ?? null, iban: ibanRefusal.value, sources: periodsCheck.value.fault }
})

const periodErrors = computed(() => typedPeriods.value.problems.map((problem) => (tried.value && problem !== null ? words.fields.period[problem] : null)))

/** Beside the bank, when another account shares its bank and currency as typed, why a recipe for that bank would refuse its files. */
const sharedBankLine = computed(() => {
  const shared = sharedBanks(
    drafts.value.map((account) => ({ bank: account.bank.trim(), currency: account.currency.trim() })),
    booksCurrency.value,
  )[index.value]
  return shared === null || shared === undefined ? null : plural(words.sharedBank(shared.bank, shared.currency, shared.accounts), shared.accounts)
})

/** A save that takes rows out of the ledger for the new source to bring again says so in red. */
const takingOut = computed(() => (periodsCheck.value.warning === null ? null : { label: words.page.saveTakingOut, icon: 'i-lucide-trash-2', color: 'error' as const }))

function change<Field extends 'account' | 'label' | 'iban' | 'currency' | 'bank' | 'periods'>(field: Field, value: AccountDraft[Field]): void {
  if (draft.value !== null) draft.value = { ...draft.value, [field]: value }
}

function changePeriod(at: number, changed: Partial<PeriodDraft<CompanySource>>): void {
  change(
    'periods',
    typed.value.periods.map((period, where) => (where === at ? { ...period, ...changed } : period)),
  )
}

function addPeriod(): void {
  const last = typed.value.periods[typed.value.periods.length - 1]
  const source = COMPANY_SOURCES.find((option) => option !== last?.source) ?? 'by-hand'
  change('periods', [...typed.value.periods, { source, from: '' }])
}

function removePeriod(at: number): void {
  change(
    'periods',
    typed.value.periods.filter((_period, where) => where !== at),
  )
}

/** The id of a source's first day, which a Change about that source on the account's page opens at. */
function periodFieldId(at: number): string {
  return `company-account-period-${at}`
}

async function save(): Promise<void> {
  markTried()
  kindRefusal.value = null
  if (Object.values(errors.value).some((error) => error !== null) || typedPeriods.value.periods === null) return
  const books = companyBooksOf(state)
  if (books === null) return
  const [made] = accountsOfDrafts(filledRows.value, [typed.value])
  if (made === undefined) return
  if ('refused' in made) {
    kindRefusal.value = capitalised(bookWords.bookProblem(made.refused))
    return
  }
  const before = filledRow()
  leaving.value = true
  const written = await writes.write(before === null ? words.page.added : words.page.saved, (unit) => writeAccount(unit, books, before, made.record), {
    failedTitle: before === null ? words.page.notAdded : words.page.notSaved,
  })
  if (!written) {
    leaving.value = false
    return
  }
  if (adding.value) page.value?.leave(COMPANY_ACCOUNTS_ROUTE)
  // A new short name leaves the page the person came from naming no account, so the renamed account's page takes its place.
  else if (made.record.slug !== slug.value) page.value?.leaveTo(accountLink(made.record.slug))
  else page.value?.leave(accountLink(made.record.slug, copy.value))
}

/** The row the draft was read from, as the page filled from it, or null for a new account. */
function filledRow(): StoredRecord<AccountRecord, CompanyBookProblem> | null {
  return typed.value.saved === null ? null : (filledRows.value[typed.value.saved] ?? null)
}

async function remove(): Promise<void> {
  const books = companyBooksOf(state)
  const before = filledRow()
  if (books === null || before === null) return
  leaving.value = true
  if (await writes.write(words.page.deleted, (unit) => writeAccount(unit, books, before, null), { key: 'delete', failedTitle: words.page.notDeleted })) page.value?.leaveTo(COMPANY_ACCOUNTS_ROUTE)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.page.addTitle : words.page.editTitle"
    :description="adding ? words.page.description : names.account(slug)"
    :missing="missing"
    form-id="company-account"
    :changed="changed"
    :adding="adding"
    :other-save="takingOut"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="company-account"
    :focus="focus"
    class="max-w-measure"
    data-testid="company-account-edit-page"
    @save="save"
  >
    <FormGrid v-if="draft !== null">
      <UFormField :label="words.page.name" :help="inUse ?? words.page.nameHelp" :error="(tried && (errors.account ?? kindRefusal)) || false">
        <UInput
          :model-value="draft.account"
          :disabled="inUse !== null"
          autocomplete="off"
          spellcheck="false"
          class="w-full"
          data-testid="company-account-name"
          @update:model-value="change('account', String($event))"
        />
        <NoteLine v-if="namedTwice !== null" tone="warning" class="mt-1" data-testid="company-account-named-twice">
          {{ namedTwice }}
          <RouterLink v-if="copy === 1" :to="editAccountLink(slug, null, 2)" class="quiet-link inline-target" data-testid="company-account-rename-other">{{ words.page.renameOther }}</RouterLink>
        </NoteLine>
      </UFormField>
      <UFormField :label="words.page.label">
        <UInput :model-value="draft.label" :placeholder="slugInWords(draft.account)" class="w-full" data-testid="company-account-label" @update:model-value="change('label', String($event))" />
      </UFormField>
      <UFormField :label="words.page.iban" :error="(tried && errors.iban) || false" class="sm:col-span-2">
        <UInput :model-value="draft.iban" autocomplete="off" spellcheck="false" class="identifier w-full" data-testid="company-account-iban" @update:model-value="change('iban', String($event))" />
      </UFormField>
      <UFormField :label="words.page.currency" :error="(tried && errors.currency) || false">
        <CurrencySelect
          :model-value="draft.currency"
          :search="words.page.findCurrency"
          :first="[booksCurrency]"
          :blank-choice="words.page.booksCurrency(booksCurrency)"
          class="w-full"
          data-testid="company-account-currency"
          @update:model-value="change('currency', $event)"
        />
      </UFormField>
      <UFormField :label="words.page.bank">
        <BankNameField :model-value="draft.bank" :banks="banks" :iban="draft.iban" data-testid="company-account-bank" @update:model-value="change('bank', $event)" />
        <NoteLine v-if="sharedBankLine !== null" tone="warning" class="mt-1" data-testid="company-account-shared-bank">{{ sharedBankLine }}</NoteLine>
      </UFormField>
      <UFormField :label="words.page.rowsFrom" :help="words.page.sourcesHelp" :error="(tried && errors.sources) || false" class="sm:col-span-2">
        <div class="flex flex-col gap-3" data-testid="company-account-sources">
          <div v-for="(source, at) in draft.periods" :key="at" class="flex flex-col gap-2" role="group" :aria-label="words.page.sourceOf(at + 1)">
            <UFormField v-bind="at === 0 ? {} : { label: words.page.sourceOf(at + 1) }">
              <ChoiceButtons
                :model-value="source.source"
                :options="SOURCE_OPTIONS"
                :label="words.page.sourceOf(at + 1)"
                :data-testid="at === 0 ? 'company-account-rows-from' : 'company-account-source'"
                @update:model-value="changePeriod(at, { source: $event })"
              />
            </UFormField>
            <UFormField
              :id="periodFieldId(at)"
              :label="at === 0 ? words.page.firstFrom : words.page.startsOn"
              v-bind="at === 0 ? { help: words.page.firstFromHelp } : {}"
              :error="periodErrors[at] ?? false"
            >
              <div class="flex items-center gap-2">
                <DayField
                  :model-value="source.from"
                  class="min-w-0 flex-1"
                  :data-testid="at === 0 ? 'company-account-starts-on' : 'company-account-source-from'"
                  @update:model-value="changePeriod(at, { from: $event })"
                />
                <UButton
                  v-if="at > 0"
                  icon="i-lucide-x"
                  color="neutral"
                  variant="ghost"
                  class="min-h-11 min-w-11 shrink-0 justify-center"
                  :aria-label="words.page.removeSource"
                  data-testid="company-account-source-remove"
                  @click="removePeriod(at)"
                />
              </div>
            </UFormField>
          </div>
          <UButton :label="words.page.addSource" icon="i-lucide-plus" color="neutral" variant="outline" size="sm" class="self-start" data-testid="company-account-source-add" @click="addPeriod" />
          <SourceHandoverAlert v-if="periodsCheck.warning !== null" :handover="periodsCheck.warning" data-testid="company-account-handover" />
        </div>
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && draft !== null && draft.saved !== null && inUse === null"
        :label="words.page.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="company-account-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
