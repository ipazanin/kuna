<script setup lang="ts">
import { computed } from 'vue'

import { today } from '../../../../shared/calendar/civilDate'
import { NO_RECORDS, recordWithId } from '../../../../shared/storage/domain/recordsRead'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { useWorkbook } from '../../workbook/application/workbookStore'
import type { CoverageKind, Dismissal } from '../../workbook/domain/dismissals'
import type { Transaction } from '../../workbook/domain/workbook'
import { DISMISSAL_WRITES, dismissalOfGroup } from '../application/dismissalWrites'
import type { CoverageGroup } from '../domain/ruleCoverage'
import DismissedSuggestions from './DismissedSuggestions.vue'
import RuleCoverage from './RuleCoverage.vue'
import RulesCard from './RulesCard.vue'
import { ledgerCoverage } from './ruleSource'
import { words } from './words'

/** The rules of Sorting: the Rules card, the rows a person filed that no rule repeats, and the suggestions dismissed. */
const store = useWorkbook()
const { state } = store
const writes = useRecordWrites(store)
const off = computed(() => writes.busy.value || writes.refused.value)

/** Sorting has no filters, so the rows no rule repeats come from the whole ledger. */
const coverage = computed(() => (state.workbook === null ? { coverage: { notCovered: [], exceptions: [] }, dismissed: [] } : ledgerCoverage(state.workbook)))
const hiddenGroups = computed(() => coverage.value.dismissed.filter((entry) => entry.group !== null).length)

function dismiss(kind: CoverageKind, group: CoverageGroup<Transaction>): void {
  void writes.write(words.suggestions.dismissed(group.name), (unit) => unit.of(DISMISSAL_WRITES).add(dismissalOfGroup(kind, group, today())), {
    failedTitle: words.suggestions.notDismissed,
    key: `dismiss-${group.name}`,
  })
}

function restore(dismissal: Dismissal): void {
  const stored = recordWithId(state.records?.dismissed ?? NO_RECORDS, dismissal.id)
  if (stored === null) return
  void writes.write(words.suggestions.restored, (unit) => unit.of(DISMISSAL_WRITES).remove(stored.record), { failedTitle: words.suggestions.notRestored, key: `restore-${dismissal.id}` })
}
</script>

<template>
  <div v-if="state.workbook" class="flex flex-col gap-6">
    <RulesCard />
    <RuleCoverage :coverage="coverage.coverage" :categories="state.workbook.categories" :off="off" :saving="writes.saving" :dismissed-count="hiddenGroups" @dismiss="dismiss" />
    <DismissedSuggestions v-if="coverage.dismissed.length" :dismissed="coverage.dismissed" :categories="state.workbook.categories" :off="off" :saving="writes.saving" @restore="restore" />
  </div>
</template>
