import { hasDueLink, hasLiveLink } from '../domain/bankLinks'
import { loadLastFetch } from '../infrastructure/lastFetch'
import { bankHeldResult, bankStepResult } from './bankStepResult'
import { BANK_SYNC_SCOPE } from '../../../../shared/bank-sync/application/pageBankSync'
import { fetchAndImport } from './useBankSync'
import { words } from './words'
import { reviewCount } from '../../statements/domain/reviewQueue'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { today } from '../../../../shared/calendar/civilDate'
import type { SyncStep } from '../../../../shared/sync/application/sync'

const store = useSpendingBooks()

/**
 * The Spending sync's bank step while a link is live. It imports what is new, and leaves each bank alone for six hours
 * after it answered any device sharing the file, as many banks allow four background fetches a day. A run that asks now
 * fetches as Sync now on Settings does, as a person's fetch. The fake build of `npm run dev:real` can ask now on every run.
 */
export const BANK_SYNC_STEP: SyncStep = {
  id: 'bank-sync',
  label: words.step.label,
  scopes: () => [BANK_SYNC_SCOPE],
  startLine: words.step.start,
  leftOutWhenOff: true,
  on: () => store.state.workbook !== null && hasLiveLink(store.state.workbook, today()),
  async run(_report, _startedAt, asking) {
    const book = store.state.workbook
    const asksNow = asking === 'now' || (import.meta.env.VITE_FAKE_WORKBOOK === 'true' && import.meta.env.VITE_REAL_BANK_NOW === 'true')
    if (!asksNow && book !== null && !hasDueLink(book, today(), Date.now())) {
      const last = loadLastFetch()
      return bankHeldResult(last?.problems ?? [], last?.linked ?? [], book)
    }
    const outcome = await fetchAndImport(asksNow)
    const writeId = store.state.writes.find((written) => written.receipt === outcome.receipt)?.id ?? null
    return bankStepResult(outcome, store.state.workbook, writeId, store.state.workbook === null ? 0 : reviewCount(store.state.workbook))
  },
}
