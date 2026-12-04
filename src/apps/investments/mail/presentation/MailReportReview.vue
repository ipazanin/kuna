<script setup lang="ts">
import { computed } from 'vue'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { writeLeftOut } from '../application/mailReaderWrites'
import { useMailReports } from './useMailReports'
import { words } from './words'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import { plural } from '../../../../shared/text/translation'
import type { ReportReview } from '../../imports/presentation/reportReview'
import { useImportOpen } from '../../imports/presentation/waitingImport'
import WorkbookImportDialog from '../../imports/presentation/WorkbookImportDialog.vue'

/** What the last sync's report holds for the person, with the way into its review. Nothing shows while it holds nothing. */
const { reading, news, reader } = useMailReports()
const store = useInvestmentsBooks()
const reviewing = useImportOpen('mail-review')

const line = computed(() => {
  const counts = news.value
  if (counts === null) return ''
  const parts = [
    [counts.fresh, words.review.fresh],
    [counts.changed, words.review.changed],
    [counts.asked, words.review.asked],
  ] as const
  return parts.flatMap(([count, forms]) => (count === 0 ? [] : [plural(forms(count), count)])).join(' ')
})

const report = computed((): ReportReview | null => {
  const rows = reading.value
  const current = reader.value
  const book = store.state.workbook?.book ?? null
  if (rows === null || current === null || book === null) return null
  return {
    words: { title: words.review.title, description: words.review.description, accept: words.review.accept, accepted: words.review.accepted, notAccepted: words.review.notAccepted },
    fileName: words.card.title,
    reading: rows,
    writeLeftOut: (unit, keys) => writeLeftOut(unit, book, current, keys),
  }
})
</script>

<template>
  <UAlert v-if="line !== ''" icon="i-lucide-mail-check" color="info" variant="subtle" :title="line" data-testid="mail-report-review">
    <template #actions>
      <UButton :label="words.review.open" color="neutral" variant="outline" data-testid="mail-report-open" @click="reviewing = true" />
    </template>
  </UAlert>
  <WorkbookImportDialog v-if="report" v-model:open="reviewing" host="mail-review" :report="report" />
</template>
