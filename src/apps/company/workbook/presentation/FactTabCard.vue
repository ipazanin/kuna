<script setup lang="ts" generic="R extends { readonly id: RecordId }">
import { computed } from 'vue'

import AppCard from '../../../../shared/ui/AppCard.vue'
import { useWorkbook } from '../application/workbookStore'
import { recordsOfKindIn } from '../domain/readWorkbook'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { NO_RECORDS } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { storedOf } from '../../../../shared/storage/domain/recordsRead'
import type { WriteRules } from '../../../../shared/storage/domain/writeRules'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { writeDrafts } from '../application/draftWrites'
import type { CompanyBookProblem } from '../domain/companyBookProblem'
import type { DraftFactory } from '../domain/recordDrafts'
import type { EditorColumn } from './factTabColumns'
import FactTabEditor from './FactTabEditor.vue'
import { words } from './words'

/** A kind a person keeps by hand, as a card with its editor, on the page that reads the kind. */
const props = withDefaults(
  defineProps<{
    rules: WriteRules<R, CompanyBookProblem>
    title: string
    /** What the kind holds, under the title. */
    description: string
    collapseId: string
    columns: readonly EditorColumn[]
    read(records: RecordsRead<R, CompanyBookProblem>): Reading<{ readonly id: RecordId }, CompanyBookProblem>
    make: DraftFactory<R>
    newRow?: () => Readonly<Record<string, string>>
    /** The toast once a save went through, such as "Assets saved". */
    savedTitle: string
    startCollapsed?: boolean
    /** True while a link points at the card, so it opens even when this device keeps it collapsed. */
    reveal?: boolean
    /** The name of the button that opens a kept record in its dialog. Without it a row opens nothing. */
    openLabel?: (record: R) => string
  }>(),
  { newRow: () => ({}), startCollapsed: false, reveal: false },
)

const emit = defineEmits<{
  open: [record: R]
}>()

const { state } = useWorkbook()
const writes = useRecordWrites(useWorkbook())

const records = computed(() => (state.records === null ? NO_RECORDS : recordsOfKindIn(state.records, props.rules.kind)))
const count = computed(() => records.value.records.length + records.value.refused.length)

function save(made: readonly { readonly saved: number | null; readonly record: R }[]): void {
  const stored = storedOf(records.value)
  void writes.write(props.savedTitle, (unit) => writeDrafts(unit.of(props.rules), stored, made), { failedTitle: words.factTab.notSaved })
}
</script>

<template>
  <AppCard :title="title" :collapse-id="collapseId" :summary="words.factTab.count(rules.kind.noun, count)" :start-collapsed="startCollapsed" :reveal="reveal">
    <template #subtitle>
      {{ description }}
    </template>
    <FactTabEditor
      :records="records"
      :columns="columns"
      :read="read"
      :make="make"
      :new-row="newRow"
      :noun="rules.kind.noun"
      :saving="writes.saving('save')"
      :refused="writes.refused.value"
      v-bind="openLabel === undefined ? {} : { openLabel }"
      @save="save"
      @open="emit('open', $event)"
    />
  </AppCard>
</template>
