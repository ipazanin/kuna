<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UTextarea from '@nuxt/ui/components/Textarea.vue'

import { words } from './words'
import { clearPayee, mergePayees, savePayee } from '../application/payeeWrites'
import { editedPayee, keyOfPayee, mergedPayees, newPayee, payeeEditProblem, saysOnlyItsName, tidiedPayee } from '../domain/payeeDetails'
import type { PayeeProblem } from '../domain/payeeDetails'
import { payeeNamed } from '../domain/payeeDirectory'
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
import { payeeReason, words as bookWords } from '../../workbook/domain/words'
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
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'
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

const writing = ref(false)
/** The payee as their page names them, held while a write runs so a join or a rename shows no not-found state before the page leaves. */
const { record: payee } = useHeldRecord(
  () => (state.workbook === null ? null : payeeNamed(state.workbook, route.query.payee)),
  () => writing.value,
)
const period = computed(() => periodNamed(route.query.period))
const pageState = computed(() => detailsStateOf(state, payee.value !== null))
const back = computed(() => (payee.value === null ? { to: payeesLink(period.value), label: words.page.allPayees } : { to: payeePageLink(payee.value.key, period.value), label: payee.value.name }))
const missing = { title: screenWords.payee, line: words.page.missing.title, description: words.page.missing.description, icon: 'i-lucide-user-round-x' }

const record = computed(() => state.workbook?.payees.find((held) => payee.value !== null && keyOfPayee(held) === payee.value.key) ?? null)
/** The record the page edits: the one you keep, or a new one of the name the entries spell. */
const base = computed(() => record.value ?? newPayee(payee.value?.name ?? ''))

/** No party is said, which `ChoiceButtons` holds as a blank value. */
const NOT_SAID = ''
const name = ref('')
const otherNames = ref<string[]>([])
const party = ref<PayeeParty | typeof NOT_SAID>(NOT_SAID)
const ibans = ref<string[]>([])
const taxId = ref('')
const website = ref('')
const note = ref('')
const sameAs = ref('')
const { tried, markTried } = useTried()

const typed = computed(() => JSON.stringify([name.value, otherNames.value, party.value, ibans.value, taxId.value, website.value, note.value, sameAs.value]))
/** The fields as the page filled them, which `changed` compares against. */
const filled = ref('')

/** Fills the fields once the books are read, and again for another payee, never over what the person typed. */
watch(
  () => [state.workbook !== null, payee.value?.key] as const,
  ([read]) => {
    if (!read || writing.value) return
    const held = base.value
    name.value = held.names[0] ?? ''
    otherNames.value = held.names.slice(1)
    party.value = held.party ?? NOT_SAID
    ibans.value = [...held.ibans]
    taxId.value = held.taxId
    website.value = held.website
    note.value = held.note
    sameAs.value = ''
    filled.value = typed.value
  },
  { immediate: true },
)
const changed = computed(() => typed.value !== filled.value)

const partyOptions = [...PAYEE_PARTIES.map((value) => ({ value, label: value === 'person' ? words.person : words.page.business })), { value: NOT_SAID, label: words.dialog.notSaid }]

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
  otherNames.value = otherNames.value.filter((kept) => kept !== spelling)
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
const joined = computed((): Payee | null => {
  const key = sameAs.value
  if (key === '') return null
  const held = state.workbook?.payees.find((other) => keyOfPayee(other) === key)
  return held ?? newPayee(others.value.find((choice) => choice.value === key)?.label ?? key)
})

const edited = computed(() =>
  editedPayee(base.value, {
    name: name.value,
    otherNames: otherNames.value,
    party: party.value === NOT_SAID ? null : party.value,
    ibans: ibans.value,
    taxId: taxId.value,
    website: website.value,
    note: note.value,
  }),
)
const kept = computed(() => (joined.value === null ? edited.value : mergedPayees(edited.value, joined.value)))
const problem = computed(() => {
  const leaving = joined.value?.id
  return payeeEditProblem(kept.value, name.value, state.workbook?.payees.filter((held) => held.id !== leaving) ?? [])
})

/** The problem in the words a refused write uses, with the way out a merge offers when another payee holds the name or IBAN. */
function problemWords(found: PayeeProblem): string {
  const reason = payeeReason(found)
  if (found.kind === 'no-name') return bookWords.payeeRefused('', reason)
  const sentence = withFullStop(capitalised(reason))
  return found.kind === 'name-taken' || found.kind === 'iban-taken' ? `${sentence} ${words.dialog.joinInstead(found.holder)}` : sentence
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
  writing.value = true
  if (await write()) page.value?.leave(payeePageLink(shown.key, period.value))
  else writing.value = false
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
      ? writes.write(words.dialog.saved, (unit) => savePayee(unit, records, edits), { description: edits.names[0] ?? '', failedTitle: spendingWords.form.notSaved })
      : writes.write(words.dialog.joined, (unit) => mergePayees(unit, records, edits, other), { description: kept.value.names.join(', '), failedTitle: spendingWords.form.notSaved }),
  )
}

async function clear(): Promise<void> {
  const records = state.records
  const held = record.value
  if (records === null || held === null) return
  await writeAndLeave(() => writes.write(words.dialog.cleared, (unit) => clearPayee(unit, records, held), { key: 'clear', description: held.names[0] ?? '', failedTitle: spendingWords.form.notSaved }))
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="words.dialog.title"
    :description="payee?.name ?? ''"
    :missing="missing"
    form-id="spending-payee"
    :changed="changed && !writing"
    :save-label="words.dialog.save"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-payee"
    class="max-w-measure"
    data-testid="spending-payee-edit-page"
    @save="save"
  >
    <FormGrid>
      <UFormField :label="words.dialog.name" :error="(tried && errors.name) || false" class="sm:col-span-2">
        <UInput v-model="name" class="w-full" data-testid="spending-payee-name" />
      </UFormField>
      <UFormField v-if="base.names.length > 1" :label="words.dialog.otherNames" :help="words.dialog.otherNamesHelp" class="sm:col-span-2">
        <ul v-if="spellings.length > 0" class="flex flex-wrap gap-2" data-testid="spending-payee-other-names">
          <li v-for="spelling in spellings" :key="spelling.name">
            <RemovableChip
              :label="words.dialog.spelling(spelling.name, plural(words.entries(spelling.leaving), spelling.leaving))"
              :remove-label="words.dialog.takeOff(spelling.name)"
              :data-name="spelling.name"
              @remove="takeOff(spelling.name)"
            />
          </li>
        </ul>
        <p v-else class="type-caption">{{ words.dialog.noOtherNames }}</p>
      </UFormField>
      <UFormField :label="words.dialog.party" :help="words.dialog.partyHelp" class="sm:col-span-2">
        <ChoiceButtons v-model="party" :options="partyOptions" :label="words.dialog.party" data-testid="spending-payee-party" />
      </UFormField>
      <UFormField :label="words.page.ibans" :help="words.dialog.ibansHelp" :error="(tried && errors.ibans) || false" class="sm:col-span-2">
        <IbanTagsField v-model="ibans" :note="entriesLeavingWith" class="w-full" data-testid="spending-payee-ibans" />
      </UFormField>
      <UFormField :label="words.page.taxId" :error="(tried && errors.taxId) || false">
        <UInput v-model="taxId" class="w-full identifier" data-testid="spending-payee-tax-id" />
      </UFormField>
      <UFormField :label="words.page.website">
        <UInput v-model="website" inputmode="url" class="w-full" data-testid="spending-payee-website" />
      </UFormField>
      <UFormField :label="words.page.note" class="sm:col-span-2">
        <UTextarea v-model="note" :rows="2" autoresize class="w-full" data-testid="spending-payee-note" />
      </UFormField>
      <UFormField :label="words.dialog.sameAs" :help="joined === null ? words.dialog.sameAsHelp : words.dialog.joins(joined.names[0] ?? '')" class="sm:col-span-2">
        <OptionalSelect v-model="sameAs" :items="others" :none="words.dialog.noOther" :search="words.dialog.findPayee" class="w-full" data-testid="spending-payee-same-as" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="hasDetails"
        :label="words.dialog.clear"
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
