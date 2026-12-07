import { computed } from 'vue'

import { sharedCostName } from './sharedCostNames'
import { words } from './words'
import { joinSharedCost } from '../application/sharedCostWrites'
import { joinRefusal } from '../domain/sharedCostMembers'
import type { JoinRefusal } from '../domain/sharedCostMembers'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { rowItemsOf } from '../../workbook/domain/rowItems'
import type { SharedCost } from '../../workbook/domain/sharedCost'
import type { Transaction } from '../../workbook/domain/transaction'
import { words as spendingWords } from '../../words'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { language } from '../../../../shared/text/language'

/** The sentence a screen shows for picked entries that cannot join a shared cost. */
export function joinRefusalLine(refusal: JoinRefusal): string {
  return refusal === 'move' ? words.dialog.transfer : words.dialog.linked
}

/** Puts the rows in a shared cost in one write with Undo, and says why they cannot join one, or null while they can. */
export function useSharedCostJoin(rows: () => readonly Transaction[]) {
  const store = useSpendingBooks()
  const writes = useRecordWrites(store)

  const refusal = computed(() => {
    const book = store.state.workbook
    const why = book === null ? null : joinRefusal(rows(), rowItemsOf(book))
    return why === null ? null : joinRefusalLine(why)
  })

  /** Resolves to whether the write went through. */
  function join(sharedCost: SharedCost): Promise<boolean> {
    const records = store.state.records
    const book = store.state.workbook
    const joining = rows()
    if (records === null || book === null || joining.length === 0 || refusal.value !== null) return Promise.resolve(false)
    return writes.write(words.joined, (unit) => void joinSharedCost(unit, records, book.categories, joining, sharedCost, language), {
      key: sharedCost.id,
      description: sharedCostName(sharedCost, book.categories),
      failedTitle: spendingWords.form.notSaved,
    })
  }

  return { refusal, join, writes }
}
