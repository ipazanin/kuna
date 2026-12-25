<script setup lang="ts">
import { computed } from 'vue'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'

import AppCard from '../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import { textAround } from '../../../../shared/text/textAround'
import { accountLink } from '../../accounts/presentation/accountLinks'
import { REVIEW_LINK } from '../../transactions/presentation/transactionsLinks'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { needsReview } from '../../workbook/domain/needsReview'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import { writeImport } from '../application/importStatements'
import { companyBooksOf } from '../../workbook/domain/readWorkbook'
import { filedTitle, stillHeld } from '../application/statementSync'
import DryRunStatementCard from './DryRunStatementCard.vue'
import { passOverHeldStatement } from '../application/heldStatementWrites'
import type { DryRunStatement } from '../domain/importDryRun'
import { isHeldStatement, waitingStatements } from '../../workbook/domain/heldStatements'
import type { HeldStatement } from '../../workbook/domain/heldStatements'
import { today } from '../../../../shared/calendar/civilDate'
import { useDryRun } from './useDryRun'
import { useStatementSync } from './useStatementSync'
import { words } from './words'
import { statementInWords } from '../application/statementInWords'

const store = useWorkbook()
const statements = useStatementSync()
const writes = useRecordWrites(store)
const names = useDisplayNames()

const outcome = computed(() => statements.state.outcome)

const heldReadings = statements.waiting
// The held statements are the bank's own mail, so they go on an account the bank's statements fill, and an account named here takes them.
const starts = useDryRun(heldReadings, 'automation')
const { dryRun, started, typedOpenings, accountNames, accountNameProblems } = starts

const held = computed(() => dryRun.value?.statements.filter(stillHeld) ?? [])

/** The record that keeps a held statement in the books, while it waits. */
function recordOf(statement: DryRunStatement): HeldStatement | null {
  return waitingStatements(store.state.workbook?.heldStatements ?? []).find((record) => isHeldStatement(record, { attachment: statement.fileName, label: statement.label })) ?? null
}

/** Passes the statement over, so the card leaves it out and the mail search stops reaching back to it. Undo brings it back. */
async function passOver(statement: DryRunStatement): Promise<void> {
  const record = recordOf(statement)
  if (record === null) return
  await writes.write(words.mailed.passedOver(statementInWords(statement.label)), (unit) => passOverHeldStatement(unit, record, today()), {
    failedTitle: words.mailed.notPassedOver,
    key: `pass-over-${record.id}`,
  })
}

/** What the last sync filed that is on the ledger still, so Undo takes a statement off the list. */
const filed = computed(() => {
  const transactions = store.state.workbook?.transactions ?? []
  return (outcome.value?.filed ?? []).flatMap((statement) => {
    const references = new Set(statement.rows.filter((row) => row.verdict !== null).map((row) => row.reference))
    const rows = transactions.filter((row) => row.account === statement.account && references.has(row.reference))
    if (rows.length === 0) return []
    const waiting = rows.filter(needsReview).length
    const around = textAround((account) => words.mailed.filed(statementInWords(statement.label), account, rows.length, waiting))
    return [{ label: statement.label, account: statement.account, waiting, around }]
  })
})

const shows = computed(() => outcome.value?.problem || held.value.length > 0 || filed.value.length > 0)

const summary = computed(() => {
  const count = held.value.length
  if (count === 0) return ''
  const newRows = dryRun.value?.newRows ?? 0
  return [plural(words.mailed.held(count), count), newRows > 0 ? plural(words.mailed.confirming(newRows), newRows) : ''].filter((sentence) => sentence !== '').join(' ')
})

async function confirm(): Promise<void> {
  const run = dryRun.value
  if (run === null || run.newRows === 0) return
  const filing = run.statements.filter((statement) => statement.rows.some((row) => row.verdict !== null))
  await writes.write(filedTitle(filing, run.newRows), (unit) => writeImport(unit, run, companyBooksOf(store.state)), { failedTitle: words.mailed.notFiled })
}
</script>

<template>
  <section v-if="shows" class="flex flex-col gap-4" data-testid="mailed-statements">
    <AppCard :title="words.mailed.title" :subtitle="words.mailed.subtitle">
      <div class="flex flex-col gap-3 px-4 pb-4 sm:px-5">
        <UAlert v-if="outcome?.problem" icon="i-lucide-mail-x" color="error" variant="subtle" :title="outcome.problem" data-testid="mailed-statements-problem" />
        <div v-if="filed.length" class="flex flex-col gap-1" data-testid="mailed-statements-filed">
          <p class="type-card-title">{{ words.mailed.filedByLastSync }}</p>
          <ul class="flex flex-col gap-1 type-body">
            <li v-for="statement in filed" :key="`${statement.account}-${statement.label}`" class="flex items-start gap-2">
              <UIcon name="i-lucide-check" class="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true" />
              <span class="min-w-0 flex-1 break-words">
                {{ statement.around.before
                }}<DrillLink kind="record" :to="accountLink(statement.account)" in-prose data-testid="mailed-statements-account">{{ names.account(statement.account) }}</DrillLink
                >{{ statement.around.after }}
              </span>
            </li>
          </ul>
          <DrillLink v-if="filed.some((statement) => statement.waiting > 0)" kind="record" :to="REVIEW_LINK" class="type-card-title">{{ words.mailed.openReview }}</DrillLink>
        </div>
        <p v-if="summary" class="type-body" data-testid="mailed-statements-summary">{{ summary }}</p>
      </div>
    </AppCard>

    <DryRunStatementCard
      v-for="(statement, index) in held"
      :key="`${statement.fileName}-${statement.label}`"
      :statement="statement"
      :collapse-id="`import.mailed-statement-${index + 1}`"
      :started="started[statement.account] === true"
      :typed-opening="typedOpenings[statement.account] ?? ''"
      :account-name="statement.newAccount ? accountNames[statement.newAccount.iban] : undefined"
      :account-name-problem="statement.newAccount ? accountNameProblems[statement.newAccount.iban] : undefined"
      @update:started="starts.start(statement.account, $event)"
      @update:typed-opening="starts.typeOpening(statement.account, $event)"
      @update:account-name="statement.newAccount && starts.nameAccount(statement.newAccount.iban, $event)"
    >
      <template v-if="recordOf(statement)" #actions>
        <UButton
          :label="words.mailed.passOver"
          icon="i-lucide-eye-off"
          color="neutral"
          variant="ghost"
          size="sm"
          :loading="writes.saving(`pass-over-${recordOf(statement)!.id}`)"
          :disabled="writes.refused.value"
          :aria-label="words.mailed.passOverNamed(statementInWords(statement.label))"
          data-testid="mailed-statement-pass-over"
          @click="passOver(statement)"
        />
      </template>
    </DryRunStatementCard>

    <div v-if="held.length && (dryRun?.newRows ?? 0) > 0" class="flex justify-end">
      <UButton
        :label="words.mailed.confirm"
        icon="i-lucide-file-input"
        :loading="writes.saving('save')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="mailed-statements-confirm"
        @click="confirm"
      />
    </div>
  </section>
</template>
