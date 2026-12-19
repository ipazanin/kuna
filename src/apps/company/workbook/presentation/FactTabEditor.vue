<script setup lang="ts" generic="R extends { readonly id: RecordId }">
import { computed, ref, watch } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { ibanListOf } from '../../../../shared/text/iban'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordNoun } from '../../../../shared/storage/domain/recordKind'
import type { Reading, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { draftOutcomes, draftsOfRecords, draftsOverReload, fieldsOfDrafts, kindOfColumn, madeOfDrafts } from '../domain/recordDrafts'
import { storedOf } from '../../../../shared/storage/domain/recordsRead'
import DayField from '../../../../shared/ui/DayField.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import OptionalSelect from '../../../../shared/ui/OptionalSelect.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import type { DraftFieldKind, DraftFactory, FieldReader, RecordDraft } from '../domain/recordDrafts'
import { words as bookWords } from '../application/words'
import type { CompanyBookProblem } from '../domain/companyBookProblem'
import type { ChoiceItem, EditorColumn } from './factTabColumns'
import IbanTagsField from '../../../../shared/ui/IbanTagsField.vue'
import { words } from './words'

const props = defineProps<{
  /** The records as stored, refused ones included, so they can be fixed here. */
  records: RecordsRead<R, CompanyBookProblem>
  columns: readonly EditorColumn[]
  /** The kind's own reader, so the editor reports exactly what reading the workbook would. */
  read(records: RecordsRead<R, CompanyBookProblem>): Reading<{ readonly id: RecordId }, CompanyBookProblem>
  /** The kind's factory, which makes a record of a draft's fields or refuses them. */
  make: DraftFactory<R>
  /** This form's save is running, which spins its Save. */
  saving: boolean
  /** The file takes no changes, which switches its Save off. */
  refused: boolean
  /** What a row is called, for "Add asset" and "Save assets". */
  noun: RecordNoun
  /** The fields a new record starts with. */
  newRow: () => Readonly<Record<string, string>>
  /** The page of a kept record, which its row opens. Without it a row opens nothing. */
  openTo?: (record: R) => RouteLocationRaw
  /** The page that adds a record, which Add opens in place of a new row. */
  addTo?: RouteLocationRaw
}>()

const emit = defineEmits<{
  save: [made: readonly { readonly saved: number | null; readonly record: R }[]]
}>()

const stored = computed(() => storedOf(props.records))
const drafts = ref<RecordDraft[]>(draftsOfRecords(stored.value, props.columns))
watch(stored, (after, before) => {
  drafts.value = draftsOverReload(drafts.value, before, after, draftsOfRecords(after, props.columns))
})

const dirty = computed(() => JSON.stringify(drafts.value) !== JSON.stringify(draftsOfRecords(stored.value, props.columns)))

const made = computed(() => {
  const fields = fieldsOfDrafts(drafts.value, props.columns, stored.value)
  return { fields, made: madeOfDrafts<R, CompanyBookProblem>(drafts.value, fields, stored.value, props.make) }
})

/** What the reader says of each draft, by position, the drafts read as the records they would be saved as. */
const reading = computed(() => draftOutcomes(made.value.made, made.value.fields, (records) => props.read(records), bookWords.bookProblem))

const leftOut = computed(() => reading.value.some((outcome) => !outcome.kept))

function fieldReader(draft: RecordDraft): FieldReader {
  return (column) => (draft.fields[column] ?? '').trim().toLowerCase()
}

function kindOf(column: EditorColumn, draft: RecordDraft): DraftFieldKind {
  return kindOfColumn(column, fieldReader(draft))
}

/** The select's items, with the blank choice first when the column allows it, and a value the list lacks kept so it shows. */
function choicesOf(column: EditorColumn, draft: RecordDraft): ChoiceItem[] | null {
  const choices = column.choicesOf?.(fieldReader(draft)) ?? column.choices ?? null
  if (choices === null) return null
  const current = draft.fields[column.name] ?? ''
  const unknown = current !== '' && !choices.some((choice) => choice.value === current) ? [{ value: current, label: current }] : []
  return [...choices, ...unknown]
}

/**
 * The page each draft's row opens, while the editor opens rows. A new or refused record opens nothing, so it stays fixable
 * in its cells. The page shows what is stored, so no row opens while the grid holds changes leaving would lose.
 */
const pages = computed(() =>
  drafts.value.map((draft) => {
    const record = props.openTo === undefined || draft.saved === null ? null : (props.records.records[draft.saved]?.record ?? null)
    return record === null ? null : (props.openTo?.(record) ?? null)
  }),
)

function opened(index: number): RouteLocationRaw | null {
  return dirty.value ? null : (pages.value[index] ?? null)
}

function update(index: number, column: string, text: string): void {
  drafts.value = drafts.value.map((draft, position) => (position === index ? { ...draft, fields: { ...draft.fields, [column]: text } } : draft))
}

function addRow(): void {
  drafts.value = [...drafts.value, { saved: null, fields: props.newRow() }]
}

function removeRow(index: number): void {
  drafts.value = drafts.value.filter((_, position) => position !== index)
}

function save(): void {
  const records = made.value.made.flatMap((draft) => ('record' in draft ? [draft] : []))
  if (records.length === made.value.made.length) emit('save', records)
}
</script>

<template>
  <div class="relative overflow-x-auto px-1 pt-2 pb-2 sm:px-2">
    <table class="data-table editor-table w-full">
      <thead>
        <tr>
          <th v-for="column in columns" :key="column.name" scope="col" class="text-start">{{ column.label }}</th>
          <th scope="col">
            <span class="sr-only">{{ words.factTab.delete }}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="drafts.length === 0">
          <td :colspan="columns.length + 1" class="text-muted">{{ words.factTab.none(noun) }}</td>
        </tr>
        <template v-for="(draft, index) in drafts" :key="draft.saved ?? `new-${index}`">
          <RecordRow :to="opened(index)" data-testid="fact-row">
            <td v-for="(column, place) in columns" :key="column.name">
              <span v-if="place === 0 && pages[index]" class="inline-flex min-h-8 items-center" :class="column.width">
                <DrillLink kind="record" :to="opened(index)" marked in-cell class="font-medium text-highlighted" data-testid="open-row">{{ draft.fields[column.name] }}</DrillLink>
              </span>
              <OptionalSelect
                v-else-if="choicesOf(column, draft) && column.blankLabel !== undefined"
                :model-value="draft.fields[column.name] ?? ''"
                :items="choicesOf(column, draft) ?? []"
                :none="column.blankLabel"
                :search="false"
                :aria-label="column.label"
                size="sm"
                :class="column.width"
                @update:model-value="update(index, column.name, $event)"
              />
              <USelect
                v-else-if="choicesOf(column, draft)"
                :model-value="draft.fields[column.name] ?? ''"
                :items="choicesOf(column, draft) ?? []"
                :placeholder="column.placeholderOf?.(fieldReader(draft)) || words.factTab.choose"
                :aria-label="column.label"
                size="sm"
                :class="column.width"
                @update:model-value="update(index, column.name, String($event ?? ''))"
              />
              <UCheckbox
                v-else-if="kindOf(column, draft) === 'flag'"
                :model-value="draft.fields[column.name] === 'TRUE'"
                :label="column.label"
                :class="column.width"
                @update:model-value="update(index, column.name, $event === true ? 'TRUE' : '')"
              />
              <IbanTagsField
                v-else-if="kindOf(column, draft) === 'iban-list'"
                :model-value="ibanListOf(draft.fields[column.name] ?? '')"
                :aria-label="column.label"
                size="sm"
                :class="column.width"
                @update:model-value="update(index, column.name, $event.join(', '))"
              />
              <DayField
                v-else-if="kindOf(column, draft) === 'date'"
                :model-value="draft.fields[column.name] ?? ''"
                :aria-label="column.label"
                size="sm"
                :class="column.width"
                @update:model-value="update(index, column.name, $event)"
              />
              <UInput
                v-else
                :model-value="draft.fields[column.name] ?? ''"
                :inputmode="['amount', 'whole-number', 'percent'].includes(kindOf(column, draft)) ? 'decimal' : undefined"
                :placeholder="column.placeholderOf?.(fieldReader(draft)) ?? ''"
                :aria-label="column.label"
                size="sm"
                :class="column.width"
                @update:model-value="update(index, column.name, String($event ?? ''))"
              >
                <template v-if="kindOf(column, draft) === 'percent'" #trailing>
                  <span class="type-caption">%</span>
                </template>
              </UInput>
            </td>
            <td>
              <UButton
                icon="i-lucide-trash-2"
                color="neutral"
                variant="ghost"
                size="xs"
                :aria-label="draft.saved === null ? words.factTab.removeNew(noun) : words.factTab.deleteOne(noun)"
                data-testid="remove-row"
                @click="removeRow(index)"
              />
            </td>
          </RecordRow>
          <tr v-if="reading[index]!.reasons.length > 0" class="problem-row">
            <td :colspan="columns.length + 1">
              <p v-for="reason in reading[index]!.reasons" :key="reason" :class="reading[index]!.kept ? 'row-warning' : 'row-error'">
                {{ reading[index]!.kept ? reason : words.factTab.leftOut(reason) }}
              </p>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
  <div class="flex flex-wrap items-center gap-2 px-4 pb-4 sm:px-5">
    <UButton v-if="addTo !== undefined" :to="addTo" :label="words.factTab.add(noun)" icon="i-lucide-plus" color="neutral" variant="outline" size="sm" data-testid="add-row" />
    <UButton v-else :label="words.factTab.add(noun)" icon="i-lucide-plus" color="neutral" variant="outline" size="sm" data-testid="add-row" @click="addRow" />
    <span class="flex-1" />
    <UButton :label="words.factTab.discard" color="neutral" variant="ghost" size="sm" :disabled="!dirty || saving || refused" @click="drafts = draftsOfRecords(stored, columns)" />
    <UButton :label="words.factTab.save(noun)" icon="i-lucide-save" size="sm" :loading="saving" :disabled="!dirty || leftOut || saving || refused" data-testid="save-rows" @click="save" />
  </div>
</template>

<style scoped>
.editor-table td {
  vertical-align: top;
}

.problem-row td {
  padding-top: 0;
  white-space: normal;
  font-size: 0.75rem;
}

/* The table scrolls sideways on a phone, and the message stays where the row starts. */
.problem-row p {
  position: sticky;
  left: 0.75rem;
  max-width: min(40rem, calc(100vw - 4rem));
}

.row-error {
  color: var(--tone-negative);
}

.row-warning {
  color: var(--tone-warning);
}
</style>
