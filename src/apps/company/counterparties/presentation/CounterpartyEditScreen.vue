<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UTextarea from '@nuxt/ui/components/Textarea.vue'

import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { capitalised } from '../../../../shared/text/capitalised'
import { groupedIban } from '../../../../shared/text/iban'
import { listInWords } from '../../../../shared/text/listInWords'
import { plural } from '../../../../shared/text/translation'
import { withFullStop } from '../../../../shared/text/withFullStop'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import IbanTagsField from '../../../../shared/ui/IbanTagsField.vue'
import OptionalSelect from '../../../../shared/ui/OptionalSelect.vue'
import RemovableChip from '../../../../shared/ui/RemovableChip.vue'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'
import { COMPANY_TRANSACTIONS_ROUTE } from '../../transactions/presentation/transactionsLinks'
import { words as bookWords } from '../../workbook/application/words'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { mergeCounterparties, saveCounterparty, unmergeCounterparty } from '../application/counterpartyWrites'
import { counterpartyReadingOf, ownKeysOf } from '../domain/counterpartyIdentity'
import { counterpartyToEdit, counterpartyToMerge, otherCounterparties } from '../domain/counterpartyMerge'
import { counterpartyEditProblem, editedCounterparty, mergedCounterparties } from '../domain/counterpartyRecords'
import type { CounterpartyProblem } from '../domain/counterpartyRecords'
import { rowsByOwnKey, rowsOfIban, rowsOfSpelling } from '../domain/counterpartySpellings'
import { counterpartyKeyNamed, counterpartyLink } from './counterpartyLinks'
import { words } from './words'

/**
 * The counterparty `?counterparty=` names, as its rows read under it: its name, the other spellings and the IBANs its rows count
 * under it by, a note, and another counterparty to join into this one. Save writes one merged counterparty with one Undo, and
 * Unmerge takes it out so each spelling and IBAN reads on its own again. No row changes.
 */
const store = useWorkbook()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const reading = computed(() => (state.workbook === null ? null : counterpartyReadingOf(state.workbook)))
const bankRows = computed(() => state.workbook?.transactions ?? [])

interface CounterpartyForm {
  name: string
  otherNames: string[]
  ibans: string[]
  note: string
  sameAs: string
}

const {
  record: counterparty,
  form,
  leaving,
  changed,
  pageState,
} = useEditPageForm({
  books: state,
  address: [() => route.query.counterparty],
  adding: () => false,
  named: () => {
    const key = counterpartyKeyNamed(route.query.counterparty)
    return reading.value === null || key === null ? null : counterpartyToEdit(bankRows.value, reading.value, key)
  },
  fill: (shown): CounterpartyForm => ({
    name: shown?.record.names[0] ?? '',
    otherNames: shown?.record.names.slice(1) ?? [],
    ibans: [...(shown?.record.ibans ?? [])],
    note: shown?.record.note ?? '',
    sameAs: '',
  }),
})

const back = computed(() =>
  counterparty.value === null ? { to: COMPANY_TRANSACTIONS_ROUTE, label: words.page.allTransactions } : { to: counterpartyLink(counterparty.value.key), label: counterparty.value.name },
)
const missing = { title: words.page.counterparty, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-search-x' }

const fields = computed((): CounterpartyForm => form.value ?? { name: '', otherNames: [], ibans: [], note: '', sameAs: '' })
const { tried, markTried } = useTried()

const counts = computed(() => (reading.value === null ? new Map<string, number>() : rowsByOwnKey(bankRows.value, reading.value.cardSettlementIbans)))

function rowsInWords(count: number): string {
  return plural(words.edit.rows(count), count)
}

function rowsFromIban(iban: string): string | null {
  return rowsInWords(rowsOfIban(counts.value, iban))
}

function takeOff(spelling: string): void {
  if (form.value !== null) form.value.otherNames = form.value.otherNames.filter((kept) => kept !== spelling)
}

const others = computed(() =>
  reading.value === null || counterparty.value === null
    ? []
    : otherCounterparties(bankRows.value, reading.value, counterparty.value.key).map((other) => ({
        label: other.label === '' ? groupedIban(other.iban) : other.label,
        value: other.key,
        ...(other.iban === '' || other.label === '' ? {} : { description: groupedIban(other.iban) }),
      })),
)
const joined = computed(() => (fields.value.sameAs === '' || reading.value === null ? null : counterpartyToMerge(bankRows.value, reading.value, fields.value.sameAs)))
/** The picked counterparty as the list names it, which the help line says Save joins. */
const joining = computed(() => others.value.find((other) => other.value === fields.value.sameAs)?.label ?? null)

const edited = computed(() => {
  const shown = counterparty.value
  return shown === null ? null : editedCounterparty(shown.record, fields.value)
})
const kept = computed(() => (edited.value === null || joined.value === null ? edited.value : mergedCounterparties(edited.value, joined.value)))

const problem = computed((): CounterpartyProblem | null => {
  const book = state.workbook
  if (book === null || kept.value === null || reading.value === null) return null
  const joinedId = joined.value?.id
  return counterpartyEditProblem(
    kept.value,
    fields.value.name,
    book.counterparties.filter((held) => held.id !== joinedId),
    reading.value.cardSettlementIbans,
  )
})

/** The problem as the books' reading words it, with the way out a merge offers when another counterparty holds the spelling or IBAN. */
function problemWords(found: CounterpartyProblem): string {
  if (found.kind === 'no-name') return words.edit.noName
  const sentence = withFullStop(capitalised(bookWords.bookProblem({ kind: 'counterparty', problem: found })))
  return found.kind === 'name-taken' || found.kind === 'iban-taken' ? `${sentence} ${words.edit.joinInstead(found.holder)}` : sentence
}

const errors = computed(() => {
  const found = problem.value
  const said = found === null ? null : problemWords(found)
  return {
    name: found?.kind === 'no-name' || found?.kind === 'name-taken' ? said : null,
    ibans: found?.kind === 'not-an-iban' || found?.kind === 'iban-taken' || found?.kind === 'card-settlement-iban' ? said : null,
  }
})

async function save(): Promise<void> {
  markTried()
  const records = state.records
  const shown = counterparty.value
  const saved = edited.value
  const merged = kept.value
  if (records === null || shown === null || saved === null || merged === null || problem.value !== null) return
  if (!changed.value) {
    page.value?.leave(counterpartyLink(shown.key))
    return
  }
  const other = joined.value
  const options = { description: listInWords([merged.names[0] ?? '', ...(joining.value === null ? [] : [joining.value])]), failedTitle: words.edit.notSaved }
  leaving.value = true
  const done =
    other === null
      ? await writes.write(words.edit.saved, (unit) => saveCounterparty(unit, records.counterparties, saved), options)
      : await writes.write(words.edit.joined, (unit) => mergeCounterparties(unit, records.counterparties, saved, other), options)
  if (done) page.value?.leave(counterpartyLink(merged.id))
  else leaving.value = false
}

/** The page of the first spelling or IBAN that still has rows once the merge is gone, else Transactions. */
const afterUnmerge = computed(() => {
  const shown = counterparty.value
  const first = shown === null ? undefined : ownKeysOf(shown.record).find((key) => (counts.value.get(key) ?? 0) > 0)
  return first === undefined ? COMPANY_TRANSACTIONS_ROUTE : counterpartyLink(first)
})

/** Unmerge drops what is typed, so with a change not saved it asks first. */
function unmerge(): void {
  page.value?.askBeforeDropping(words.edit.unmerge, () => void writeUnmerge())
}

async function writeUnmerge(): Promise<void> {
  const records = state.records
  const shown = counterparty.value
  if (records === null || shown === null || !shown.stored) return
  const to = afterUnmerge.value
  leaving.value = true
  const options = { key: 'unmerge', description: shown.name, failedTitle: words.edit.notSaved }
  if (await writes.write(words.edit.unmerged, (unit) => unmergeCounterparty(unit, records.counterparties, shown.record), options)) page.value?.leaveTo(to)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="words.edit.title"
    :description="counterparty?.name ?? ''"
    :missing="missing"
    form-id="company-counterparty"
    :changed="changed"
    :adding="false"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="company-counterparty"
    class="max-w-measure"
    data-testid="company-counterparty-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null">
      <UFormField :label="words.edit.name" :error="(tried && errors.name) || false" class="sm:col-span-2">
        <UInput v-model="form.name" class="w-full" data-testid="company-counterparty-name" />
      </UFormField>
      <UFormField v-if="(counterparty?.record.names.length ?? 0) > 1" :label="words.edit.otherNames" :help="words.edit.otherNamesHelp" class="sm:col-span-2">
        <ul v-if="form.otherNames.length > 0" class="flex flex-wrap gap-2" data-testid="company-counterparty-other-names">
          <li v-for="spelling in form.otherNames" :key="spelling">
            <RemovableChip
              :label="words.edit.spelling(spelling, rowsInWords(rowsOfSpelling(counts, spelling)))"
              :remove-label="words.edit.takeOff(spelling)"
              :data-name="spelling"
              @remove="takeOff(spelling)"
            />
          </li>
        </ul>
        <p v-else class="type-caption">{{ words.edit.noOtherNames }}</p>
      </UFormField>
      <UFormField :label="words.page.ibans" :help="words.edit.ibansHelp" :error="(tried && errors.ibans) || false" class="sm:col-span-2">
        <IbanTagsField v-model="form.ibans" :note="rowsFromIban" class="w-full" data-testid="company-counterparty-ibans" />
      </UFormField>
      <UFormField :label="words.page.note" class="sm:col-span-2">
        <UTextarea v-model="form.note" :rows="2" autoresize class="w-full" data-testid="company-counterparty-note" />
      </UFormField>
      <UFormField :label="words.edit.sameAs" :help="joining === null ? words.edit.sameAsHelp : words.edit.joins(joining)" class="sm:col-span-2">
        <OptionalSelect
          v-model="form.sameAs"
          :items="others"
          :none="words.edit.noOther"
          :search="words.edit.find"
          :filter-fields="['label', 'description']"
          wide
          class="w-full"
          data-testid="company-counterparty-same-as"
        />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="counterparty?.stored"
        :label="words.edit.unmerge"
        icon="i-lucide-split"
        color="error"
        variant="ghost"
        :loading="writes.saving('unmerge')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="company-counterparty-unmerge"
        @click="unmerge"
      />
    </template>
  </EditPage>
</template>
