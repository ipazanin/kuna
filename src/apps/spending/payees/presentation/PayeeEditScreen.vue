<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UTextarea from '@nuxt/ui/components/Textarea.vue'

import { words } from './words'
import { words as partyWords } from '../application/words'
import { clearPayee, mergePayees, savePayee } from '../application/payeeWrites'
import { editedPayee, keyOfPayee, mergedPayees, newPayee, payeeEditProblem, saysOnlyItsName, tidiedPayee } from '../domain/payeeDetails'
import type { PayeeProblem } from '../domain/payeeDetails'
import { payeeNamed } from '../domain/payeeDirectory'
import { payeeToMerge } from '../domain/payeeMerge'
import { periodNamed } from '../domain/payeePeriod'
import { knownPayees } from '../domain/knownPayees'
import { payeeKey } from '../domain/payeeKey'
import { payeeIbans, payeeSpellings } from '../domain/payeeSpellings'
import { countedRows } from '../../analytics/domain/countedRow'
import { payeePageLink, payeesLink } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { PAYEE_PARTIES } from '../../workbook/domain/payee'
import type { Payee, PayeeParty } from '../../workbook/domain/payee'
import { words as bookWords } from '../../workbook/application/words'
import { words as spendingWords } from '../../words'
import { useRates } from '../../../../shared/rates/application/pageRates'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { capitalised } from '../../../../shared/text/capitalised'
import { plural } from '../../../../shared/text/translation'
import { withFullStop } from '../../../../shared/text/withFullStop'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import IbanTagsField from '../../../../shared/ui/IbanTagsField.vue'
import OptionalSelect from '../../../../shared/ui/OptionalSelect.vue'
import RemovableChip from '../../../../shared/ui/RemovableChip.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * The details of the payee `?payee=` names: their name, the other spellings their entries count under and every detail you keep
 * of them, with another payee to join into this one. Save writes the lot in one write with one Undo, and Clear details takes off
 * every detail and keeps the names. No entry changes.
 */
const store = useSpendingBooks()
const { state } = store
const writes = useRecordWrites(store)
const rates = useRates()
const route = useRoute()
const page = useTemplateRef('page')

const named = computed(() => (state.workbook === null ? null : payeeNamed(state.workbook, route.query.payee)))

/** The payee's record you keep, or null for one only their entries spell. */
function recordOf(shown: { readonly key: string } | null): Payee | null {
  return state.workbook?.payees.find((held) => shown !== null && keyOfPayee(held) === shown.key) ?? null
}

/** The record the page edits: the one you keep, or a new one of the name the entries spell. */
function baseOf(shown: { readonly key: string; readonly name: string } | null): Payee {
  return recordOf(shown) ?? newPayee(shown?.name ?? '')
}

/** No party is said, which `ChoiceButtons` holds as a blank value. */
const NOT_SAID = ''

interface PayeeForm {
  name: string
  otherNames: string[]
  party: PayeeParty | typeof NOT_SAID
  ibans: string[]
  taxId: string
  website: string
  note: string
  sameAs: string
}

const { form, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address: [() => route.query.payee],
  found: () => named.value !== null,
  fill: (): PayeeForm => {
    const held = baseOf(named.value)
    return {
      name: held.names[0] ?? '',
      otherNames: held.names.slice(1),
      party: held.party ?? NOT_SAID,
      ibans: [...held.ibans],
      taxId: held.taxId,
      website: held.website,
      note: held.note,
      sameAs: '',
    }
  },
})
/** The payee as their page names them, held while a write leaves so a join or a rename shows no not-found state before the page is gone. */
const { record: payee } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)
const period = computed(() => periodNamed(route.query.period))
const back = computed(() => (payee.value === null ? { to: payeesLink(period.value), label: words.page.allPayees } : { to: payeePageLink(payee.value.key, period.value), label: payee.value.name }))
const missing = { title: screenWords.payee, line: words.page.missing.title, description: words.page.missing.description, icon: 'i-lucide-user-round-x' }

const record = computed(() => recordOf(payee.value))
const base = computed(() => baseOf(payee.value))

/** The form as typed, or the payee's before the page has filled it. */
const fields = computed((): PayeeForm => form.value ?? { name: '', otherNames: [], party: NOT_SAID, ibans: [], taxId: '', website: '', note: '', sameAs: '' })
const name = computed(() => fields.value.name)
const otherNames = computed(() => fields.value.otherNames)
const sameAs = computed(() => fields.value.sameAs)
const { tried, markTried } = useTried()

const partyOptions = [...PAYEE_PARTIES.map((value) => ({ value, label: partyWords.parties[value] })), { value: NOT_SAID, label: words.edit.notSaid }]

const counted = computed(() => {
  const book = state.workbook
  return book === null ? [] : countedRows(book, everydayRates(rates.value))
})

/** Each other spelling still kept, with how many entries stop counting under the payee when it is taken off. */
const spellings = computed(() => {
  const book = state.workbook
  const held = record.value
  if (book === null || held === null) return []
  return payeeSpellings(counted.value, book.payees, held).filter((spelling) => otherNames.value.includes(spelling.name))
})

/** How many entries stop counting under the payee when each IBAN it holds is taken off, by the IBAN. */
const ibansLeaving = computed(() => {
  const book = state.workbook
  const held = record.value
  if (book === null || held === null) return new Map<string, number>()
  return new Map(payeeIbans(counted.value, book.payees, held).map(({ iban, leaving }) => [iban, leaving]))
})

function entriesLeavingWith(iban: string): string | null {
  const leaving = ibansLeaving.value.get(iban)
  return leaving === undefined ? null : plural(words.entries(leaving), leaving)
}

function takeOff(spelling: string): void {
  if (form.value !== null) form.value.otherNames = form.value.otherNames.filter((kept) => kept !== spelling)
}

/** Every other payee, a record by its first name and another by the newest spelling of its entries, as the entry's edit page offers them. */
const others = computed(() => {
  const book = state.workbook
  if (book === null) return []
  const names = [...knownPayees(book.transactions, book.payees), ...book.payees.flatMap((held) => held.names.slice(0, 1))]
  return names
    .map((shown) => ({ label: shown, value: payeeKey(shown) }))
    .filter((choice, place, all) => choice.value !== payee.value?.key && all.findIndex((other) => other.value === choice.value) === place)
})
const joined = computed((): Payee | null => (sameAs.value === '' || state.workbook === null ? null : payeeToMerge(state.workbook, sameAs.value)))

const edited = computed(() =>
  editedPayee(base.value, {
    name: fields.value.name,
    otherNames: fields.value.otherNames,
    party: fields.value.party === NOT_SAID ? null : fields.value.party,
    ibans: fields.value.ibans,
    taxId: fields.value.taxId,
    website: fields.value.website,
    note: fields.value.note,
  }),
)
const kept = computed(() => (joined.value === null ? edited.value : mergedPayees(edited.value, [joined.value])))
const problem = computed(() => {
  const leaving = joined.value?.id
  return payeeEditProblem(kept.value, name.value, state.workbook?.payees.filter((held) => held.id !== leaving) ?? [])
})

/** The problem in the words a refused write uses, with the way out a merge offers when another payee holds the name or IBAN. */
function problemWords(found: PayeeProblem): string {
  const reason = bookWords.payeeProblem(found)
  if (found.kind === 'no-name') return bookWords.refusals.payeeRefused('', reason)
  const sentence = withFullStop(capitalised(reason))
  return found.kind === 'name-taken' || found.kind === 'iban-taken' ? `${sentence} ${words.edit.joinInstead(found.holder)}` : sentence
}

const errors = computed(() => {
  const found = problem.value
  const said = found === null ? null : problemWords(found)
  return {
    name: found?.kind === 'no-name' || found?.kind === 'name-taken' ? said : null,
    ibans: found?.kind === 'not-an-iban' || found?.kind === 'iban-taken' ? said : null,
    taxId: found?.kind === 'not-an-oib' ? said : null,
  }
})

/** Whether Save would leave the books as they are: the details unchanged, or a new payee that says only its name. */
const unchanged = computed(() => {
  if (joined.value !== null) return false
  const held = record.value
  return held === null ? saysOnlyItsName(edited.value) : JSON.stringify(tidiedPayee(held)) === JSON.stringify(edited.value)
})

const hasDetails = computed(() => record.value !== null && !saysOnlyItsName({ ...record.value, names: record.value.names.slice(0, 1) }))

/** Writes, holding the payee shown until the page leaves, and leaves for their page once the write lands. */
async function writeAndLeave(write: () => Promise<boolean>): Promise<void> {
  const shown = payee.value
  if (shown === null) return
  leaving.value = true
  if (await write()) page.value?.leave(payeePageLink(shown.key, period.value))
  else leaving.value = false
}

async function save(): Promise<void> {
  markTried()
  const records = state.records
  const shown = payee.value
  if (records === null || shown === null || problem.value !== null) return
  if (unchanged.value) {
    page.value?.leave(payeePageLink(shown.key, period.value))
    return
  }
  const edits = edited.value
  const other = joined.value
  await writeAndLeave(() =>
    other === null
      ? writes.write(words.edit.saved, (unit) => savePayee(unit, records, edits), { description: edits.names[0] ?? '', failedTitle: spendingWords.form.notSaved })
      : writes.write(words.edit.joined, (unit) => mergePayees(unit, records, edits, [other]), { description: kept.value.names.join(', '), failedTitle: spendingWords.form.notSaved }),
  )
}

async function clear(): Promise<void> {
  const records = state.records
  const held = record.value
  if (records === null || held === null) return
  await writeAndLeave(() => writes.write(words.edit.cleared, (unit) => clearPayee(unit, records, held), { key: 'clear', description: held.names[0] ?? '', failedTitle: spendingWords.form.notSaved }))
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="words.edit.title"
    :description="payee?.name ?? ''"
    :missing="missing"
    form-id="spending-payee"
    :changed="changed"
    :adding="false"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-payee"
    class="max-w-measure"
    data-testid="spending-payee-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null">
      <UFormField :label="words.edit.name" :error="(tried && errors.name) || false" class="sm:col-span-2">
        <UInput v-model="form.name" class="w-full" data-testid="spending-payee-name" />
      </UFormField>
      <UFormField v-if="base.names.length > 1" :label="words.edit.otherNames" :help="words.edit.otherNamesHelp" class="sm:col-span-2">
        <ul v-if="spellings.length > 0" class="flex flex-wrap gap-2" data-testid="spending-payee-other-names">
          <li v-for="spelling in spellings" :key="spelling.name">
            <RemovableChip
              :label="words.edit.spelling(spelling.name, plural(words.entries(spelling.leaving), spelling.leaving))"
              :remove-label="words.edit.takeOff(spelling.name)"
              :data-name="spelling.name"
              @remove="takeOff(spelling.name)"
            />
          </li>
        </ul>
        <p v-else class="type-caption">{{ words.edit.noOtherNames }}</p>
      </UFormField>
      <UFormField :label="words.edit.party" :help="words.edit.partyHelp" class="sm:col-span-2">
        <ChoiceButtons v-model="form.party" :options="partyOptions" :label="words.edit.party" data-testid="spending-payee-party" />
      </UFormField>
      <UFormField :label="words.page.ibans" :help="words.edit.ibansHelp" :error="(tried && errors.ibans) || false" class="sm:col-span-2">
        <IbanTagsField v-model="form.ibans" :note="entriesLeavingWith" class="w-full" data-testid="spending-payee-ibans" />
      </UFormField>
      <UFormField :label="words.page.taxId" :error="(tried && errors.taxId) || false">
        <UInput v-model="form.taxId" class="w-full identifier" data-testid="spending-payee-tax-id" />
      </UFormField>
      <UFormField :label="words.page.website">
        <UInput v-model="form.website" inputmode="url" class="w-full" data-testid="spending-payee-website" />
      </UFormField>
      <UFormField :label="spendingWords.form.note" class="sm:col-span-2">
        <UTextarea v-model="form.note" :rows="2" autoresize class="w-full" data-testid="spending-payee-note" />
      </UFormField>
      <UFormField :label="words.edit.sameAs" :help="joined === null ? words.edit.sameAsHelp : words.edit.joins(joined.names[0] ?? '')" class="sm:col-span-2">
        <OptionalSelect v-model="form.sameAs" :items="others" :none="words.edit.noOther" :search="words.edit.findPayee" class="w-full" data-testid="spending-payee-same-as" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="hasDetails"
        :label="words.edit.clear"
        icon="i-lucide-eraser"
        color="error"
        variant="ghost"
        :loading="writes.saving('clear')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-payee-clear"
        @click="clear"
      />
    </template>
  </EditPage>
</template>
