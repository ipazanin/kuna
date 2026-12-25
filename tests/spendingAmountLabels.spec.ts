import { afterEach, describe, expect, it } from 'vitest'

import type { Language } from '../src/shared/text/language'
import { pinLanguage, unpinLanguage } from './support/pinnedLanguage'

/** The words each Spending label with an amount reads as in a language: a part, a quick add part, a limit and a receipt. */
async function labelsIn(language: Language): Promise<Record<'part' | 'quickAddPart' | 'limit' | 'receipt', string>> {
  await pinLanguage(language)
  const { codecOfSpendingKind } = await import('../src/apps/spending/workbook/application/spendingCodecs')
  const { BUDGET_RECORDS, ITEM_RECORDS, RECEIPT_RECORDS, SHORTCUT_PART_RECORDS } = await import('../src/apps/spending/workbook/domain/spendingKinds')
  const { labelInWords } = await import('../src/shared/storage/application/words')
  const { storedFieldsOfValues } = await import('../src/shared/storage/domain/storedFields')
  return {
    part: labelInWords(codecOfSpendingKind(ITEM_RECORDS).label(storedFieldsOfValues({ note: 'Harbour bistro', amount: '-90' }))),
    quickAddPart: labelInWords(codecOfSpendingKind(SHORTCUT_PART_RECORDS).label(storedFieldsOfValues({ note: 'Bread', amount: '-90' }))),
    limit: labelInWords(codecOfSpendingKind(BUDGET_RECORDS).label(storedFieldsOfValues({ from: '2026-05', amount: '90' }))),
    receipt: labelInWords(codecOfSpendingKind(RECEIPT_RECORDS).label(storedFieldsOfValues({ issued_at: '2026-05-12', total: '90', merchant: 'Corner bakery' }))),
  }
}

describe('the labels of Spending records with an amount', () => {
  afterEach(() => {
    unpinLanguage()
  })

  it('write the amount of a part and a quick add part as English writes an account amount, with no currency', async () => {
    const labels = await labelsIn('en')

    expect(labels.part).toBe('Harbour bistro, −90.00')
    expect(labels.quickAddPart).toBe('Bread, −90.00')
  })

  it('write the amount of a part and a quick add part with the Croatian decimal comma in Croatian', async () => {
    const labels = await labelsIn('hr')

    expect(labels.part).toBe('Harbour bistro, −90,00')
    expect(labels.quickAddPart).toBe('Bread, −90,00')
  })

  it('keep the euros of a limit and a receipt as the file writes them in English', async () => {
    const labels = await labelsIn('en')

    expect(labels.limit).toBe('2026-05, 90')
    expect(labels.receipt).toBe('2026-05-12, 90, Corner bakery')
  })

  it('write the euros of a limit and a receipt as Croatian writes money', async () => {
    const labels = await labelsIn('hr')

    expect(labels.limit).toMatch(/^svibanj\s2026\., 90,00\s€$/)
    expect(labels.receipt).toMatch(/^2026-05-12, 90,00\s€, Corner bakery$/)
  })
})
