import { describe, expect, it } from 'vitest'

import type { Asset } from '../src/apps/company/packs/hr-doo/domain/assets/assets'
import type { Category, Transaction } from '../src/apps/company/workbook/domain/workbook'
import { assetCostsOf, assetPaymentProblems, assetRegister } from '../src/apps/company/packs/hr-doo/domain/assets/assetRegister'
import { depreciationSchedule, netCostOf } from '../src/apps/company/packs/hr-doo/domain/assets/depreciationSchedule'
import { ownerShareOf } from '../src/apps/company/owner-share/domain/ownerShare'
import { DEFAULT_SETTINGS } from '../src/apps/company/settings/domain/settings'
import { hrDooWorkbook } from '../src/apps/company/packs/hr-doo/domain/hrDooPart'
import { fakeWorkbookSnapshot } from './fixtures/fakeBooks'
import { readSnapshot } from '../src/apps/company/workbook/infrastructure/spreadsheetTab'
import { sheetRowsFromValues } from '../src/apps/company/workbook/infrastructure/workbookSnapshot'
import type { CellValue, WorkbookSnapshot } from '../src/apps/company/workbook/infrastructure/workbookSnapshot'
import { serialFromCivilDate } from '../src/shared/calendar/civilDate'
import { PACK_CATEGORIES } from './fixtures/hrDooCategories'
import { civil, euros, ledger } from './fixtures/ledger'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { ASSET_RECORDS } from '../src/apps/company/packs/hr-doo/domain/hrDooKinds'
import { BUCKET_COLOUR } from '../src/apps/company/workbook/domain/categoryColour'
import { companyLabelInWords, en as companyBookWords } from '../src/apps/company/workbook/application/words'

const EQUIPMENT: Category = {
  slug: 'equipment',
  family: 'operating',
  bucket: 'operating',
  colour: BUCKET_COLOUR,
  roles: ['capital-purchase'],
  vat: 'deductible-25',
  ownerShare: null,
}

const CATEGORIES = [...PACK_CATEGORIES, EQUIPMENT]

function asset(name: string, cost: number, bought: string, ledgerReference = ''): Asset {
  return {
    name,
    bought: civil(bought),
    inUse: civil(bought),
    costNet: euros(cost),
    group: 'computers',
    doubledRate: false,
    disposed: null,
    fundedBy: '',
    ledgerReference,
    rowId: null,
    note: '',
    id: recordIdOf(ASSET_RECORDS, 'row-2'),
  }
}

describe('assetRegister', () => {
  it('matches a ledger reference against the row reference, then inside the description', () => {
    // The fixture gives the second row the reference REF-2.
    const transactions = ledger([
      { date: '2025-07-01', amount: 20000, category: 'revenue' },
      { date: '2025-07-14', amount: -1250, category: 'equipment' },
      { date: '2025-07-15', amount: -1500, category: 'office-supplies', description: 'Order  4410-25 web shop' },
    ])
    const register = assetRegister([asset('Example laptop', 1000, '2025-07-14', 'REF-2'), asset('Example monitor', 1200, '2025-07-20', 'order 4410-25')], transactions, CATEGORIES)

    expect(register.assets.map((entry) => [entry.asset.name, entry.payment?.matchedBy, entry.payment?.row.amount])).toEqual([
      ['Example laptop', 'reference', euros(-1250)],
      ['Example monitor', 'description', euros(-1500)],
    ])
    expect(register.assets[0]?.payment?.drill.filters.amount).toEqual({ min: euros(-1250), max: euros(-1250) })
  })

  it('matches an asset without a reference by its cost with or without VAT, nearest the day it was bought', () => {
    // 800.00 net is 1,000.00 with VAT at the standard 25%.
    const transactions = ledger([
      { date: '2025-02-01', amount: -1000, category: 'equipment', description: 'Early order' },
      { date: '2025-05-02', amount: -1000, category: 'equipment', description: 'Laptop order' },
      { date: '2025-05-03', amount: -700, category: 'equipment', description: 'Foreign tablet' },
    ])
    const register = assetRegister([asset('Example laptop', 800, '2025-05-06'), asset('Example tablet', 700, '2025-05-03')], transactions, CATEGORIES)

    expect(register.assets.map((entry) => [entry.payment?.matchedBy, entry.payment?.row.description])).toEqual([
      ['date-and-amount', 'Laptop order'],
      ['date-and-amount', 'Foreign tablet'],
    ])
    expect(register.unmatchedPurchases.map((purchase) => purchase.row.description)).toEqual(['Early order'])
  })

  it('takes the debit an asset is linked to by its row id, whatever its reference or amount, and keeps it out of the amount match', () => {
    const rows = ledger([
      { date: '2025-05-02', amount: -1000, category: 'equipment', description: 'Order 77' },
      { date: '2025-05-02', amount: -1000, category: 'equipment', description: 'Order 78' },
    ])
    const transactions = rows.map((row) => (row.description === 'Order 78' ? { ...row, rowId: 'row-78' } : row))
    const register = assetRegister([{ ...asset('Example laptop', 650, '2025-05-02', 'Order 77'), rowId: 'row-78' }, asset('Example dock', 800, '2025-05-02')], transactions, CATEGORIES)

    expect(register.assets.map((entry) => [entry.payment?.matchedBy, entry.payment?.row.description])).toEqual([
      ['row', 'Order 78'],
      ['date-and-amount', 'Order 77'],
    ])
    expect(register.mismatchedPayments).toEqual([])
  })

  it('leaves an asset whose row id no debit carries without a payment, and says why', () => {
    const transactions = ledger([{ date: '2025-05-02', amount: -1000, category: 'equipment', description: 'Order 77' }])
    const linked = { ...asset('Example laptop', 800, '2025-05-02', 'Order 77'), rowId: 'row-gone' }

    expect(assetRegister([linked], transactions, CATEGORIES).assets[0]?.payment).toBeNull()
    expect(assetPaymentProblems([linked], transactions, CATEGORIES).map((problem) => [companyLabelInWords(problem.label), companyBookWords.bookProblem(problem.reason)])).toEqual([
      ['Example laptop', 'no payment on the ledger carries its row_id row-gone, so it claims no bank row'],
    ])
  })

  it('keeps a row claimed by reference out of the amount match', () => {
    const transactions = ledger([{ date: '2025-05-02', amount: -1000, category: 'equipment', description: 'Order 77' }])
    const register = assetRegister([asset('Example laptop', 800, '2025-05-02'), asset('Example dock', 800, '2025-05-02', 'Order 77')], transactions, CATEGORIES)

    expect(register.assets[0]?.payment).toBeNull()
    expect(register.assets[1]?.payment?.matchedBy).toBe('description')
  })

  it('reports assets with no payment and capital purchases with no asset, and ignores credits', () => {
    const transactions = ledger([
      { date: '2025-04-01', amount: -120, category: 'equipment', description: 'Headphones' },
      { date: '2025-04-03', amount: 120, category: 'equipment', description: 'Headphones returned' },
      { date: '2025-04-05', amount: -60, category: 'office-supplies', description: 'Paper' },
    ])
    const register = assetRegister([asset('Example phone', 900, '2025-04-02', 'Order 999')], transactions, CATEGORIES)

    expect(register.assets[0]?.payment).toBeNull()
    expect(register.unmatchedPurchases.map((purchase) => purchase.row.description)).toEqual(['Headphones'])
    expect(register.capitalPurchaseCategories).toEqual(['equipment'])
  })

  it('names no capital-purchase category when no category carries the role', () => {
    const transactions = ledger([{ date: '2025-05-02', amount: -1000, category: 'equipment' }])
    const register = assetRegister([asset('Example laptop', 800, '2025-05-02')], transactions, PACK_CATEGORIES)

    expect(register.capitalPurchaseCategories).toEqual([])
    expect(register.assets[0]?.payment).toBeNull()
    expect(register.unmatchedPurchases).toEqual([])
  })

  it('reports a payment found by reference that the claiming assets do not add up to, with or without VAT', () => {
    const transactions = ledger([
      { date: '2025-07-22', amount: -1100, category: 'equipment', description: 'Invoice 55/1 phone and mouse' },
      { date: '2025-07-23', amount: -900, category: 'equipment', description: 'Invoice 56/1 monitor' },
    ])
    // The phone and the mouse cost 880.00 together, which is 1,100.00 with VAT. The monitor's 760.00 is neither 900.00 nor 950.00.
    const register = assetRegister(
      [asset('Example phone', 800, '2025-07-22', 'Invoice 55/1'), asset('Example mouse', 80, '2025-07-22', 'Invoice 55/1'), asset('Example monitor', 760, '2025-07-23', 'Invoice 56/1')],
      transactions,
      CATEGORIES,
    )

    expect(register.mismatchedPayments.map((payment) => [payment.row.description, payment.assets.map((claiming) => claiming.name), payment.costNet])).toEqual([
      ['Invoice 56/1 monitor', ['Example monitor'], euros(760)],
    ])
    expect(register.mismatchedPayments[0]?.drill.filters.amount).toEqual({ min: euros(-900), max: euros(-900) })
  })

  it('leaves a row dated before the ruleset knows a VAT rate unclaimed, and names it on the asset that would claim it', () => {
    const transactions = ledger([
      { date: '2024-05-24', amount: -250, category: 'equipment', description: 'Order 2024-77 dock' },
      { date: '2024-06-03', amount: -375, category: 'equipment', description: 'Monitor order' },
      { date: '2025-06-03', amount: -1250, category: 'equipment', description: 'Laptop order' },
    ])
    const register = assetRegister(
      [asset('Example dock', 200, '2024-05-24', 'Order 2024-77'), asset('Example monitor', 300, '2024-06-03'), asset('Example laptop', 1000, '2025-06-03')],
      transactions,
      CATEGORIES,
    )

    expect(register.assets.map((entry) => entry.payment?.row.description ?? null)).toEqual([null, null, 'Laptop order'])
    expect(register.uncheckedClaims.map((claim) => [claim.asset.name, claim.row.date, claim.matchedBy])).toEqual([
      ['Example dock', '2024-05-24', 'description'],
      ['Example monitor', '2024-06-03', 'date-and-amount'],
    ])
    expect(register.unmatchedPurchases.map((purchase) => purchase.row.description)).toEqual(['Order 2024-77 dock', 'Monitor order'])
    expect(register.mismatchedPayments).toEqual([])
  })
})

describe('a workbook with a capital purchase dated before the ruleset', () => {
  /** The fake workbook with an asset whose ledger reference finds a bank row of 2024. */
  function withEarlyPurchase(): WorkbookSnapshot {
    const snapshot = fakeWorkbookSnapshot('2026-10-16T08:00:00.000Z')
    const day = serialFromCivilDate(civil('2024-05-24'))
    const ledgerRow: CellValue[] = [day, 'legacy', '2024-05-24-statement-000', 'Dock Shop', '', 'Card purchase, dock', -250, 0, 'equipment', 'human', 'FAKE-REF-EARLY']
    const assetRow: CellValue[] = ['Example dock', day, '', 200, 'equipment', '', '', '', 'Card purchase, dock', '', '00000000-0000-4000-8000-0000000000aa']
    const rowsAfter = (rows: WorkbookSnapshot['ledger'], added: CellValue[], header: readonly string[]) => [
      ...rows,
      ...sheetRowsFromValues([[...header], added]).map((row) => ({ ...row, sheetRow: rows.length + 2 })),
    ]
    return {
      ...snapshot,
      ledger: rowsAfter(snapshot.ledger, ledgerRow, ['date', 'account', 'statement', 'counterparty', 'counterparty_iban', 'description', 'amount', 'balance', 'category', 'flagged_by', 'reference']),
      assets: rowsAfter(snapshot.assets, assetRow, ['asset', 'bought', 'in_use', 'cost_net', 'group', 'doubled', 'disposed', 'funded_by', 'ledger_reference', 'note', 'id']),
    }
  }

  it('reads, with a problem on the asset that names the day and the missing VAT rate', () => {
    const workbook = hrDooWorkbook(readSnapshot(withEarlyPurchase()).workbook)

    expect(workbook.assets.map((asset) => asset.name)).toContain('Example dock')
    expect(workbook.problems.filter((problem) => problem.tab === 'assets').map((problem) => [companyLabelInWords(problem.label), companyBookWords.bookProblem(problem.reason)])).toEqual([
      ['Example dock', 'its ledger_reference finds the bank row of 2024-05-24, but the app has no standard VAT rate for that day to check the amount against, so the row is left unclaimed'],
    ])
  })
})

describe('assetCostsOf', () => {
  const BENEFIT: Category = { slug: 'benefits', family: 'owner-pay', bucket: 'owner-pay', colour: BUCKET_COLOUR, roles: ['owner-benefit'], vat: 'none', ownerShare: null }
  const CAR: Category = { ...EQUIPMENT, slug: 'company-car', vat: 'car-50' }
  const books = (transactions: readonly Transaction[], assets: readonly Asset[]) => ({
    transactions,
    assets,
    categories: [...CATEGORIES, CAR, BENEFIT],
    settings: { ...DEFAULT_SETTINGS, ownerPayModule: true },
  })

  it('adds the VAT on the owner’s private share of a laptop to its cost', () => {
    // 1,250.00 holds 250.00 of VAT. At a 30% owner share 75.00 of it is not deductible, so the laptop costs 1,000.00 + 75.00 = 1,075.00.
    const [payment] = ledger([{ date: '2026-03-02', amount: -1250, category: 'equipment' }])
    const laptop = asset('Example laptop', 1000, '2026-03-02', 'REF-1')
    const cost = assetCostsOf(books([{ ...payment!, ownerShare: ownerShareOf(30) }], [laptop])).costOf(laptop)

    expect(cost.amount).toBe(euros(1075))
    expect(cost.steps.map((step) => step.amount)).toEqual([euros(1000), euros(75)])
    // At 50% a year over two years, from April: 9 months of 1,075.00 × 50% / 12 = 403.13.
    expect(depreciationSchedule(laptop, { depreciationDoubled: false }, undefined, cost).years[0]!.charge.amount).toBe(euros(403.13))
  })

  it('adds the half of a personal car’s VAT that is not deductible to its cost', () => {
    // 50,000.00 holds 10,000.00 of VAT, and half of it is deductible, so the car costs 40,000.00 + 5,000.00 = 45,000.00.
    const [payment] = ledger([{ date: '2026-01-05', amount: -50000, category: 'company-car' }])
    const car: Asset = { ...asset('Example car', 40000, '2026-01-05', 'REF-1'), group: 'car' }
    const cost = assetCostsOf(books([payment!], [car])).costOf(car)

    expect(cost.amount).toBe(euros(45000))
    // At 20% a year from February: 11 months of 45,000.00 × 20% / 12 = 8,250.00, where the net cost would give 7,333.33.
    expect(depreciationSchedule(car, { depreciationDoubled: false }, undefined, cost).years[0]!.charge.amount).toBe(euros(8250))
  })

  it('shares the VAT of one payment between the assets it paid for, by their net costs', () => {
    // The fixture gives the row the reference REF-1. Of the 75.00 the laptop takes 45.00 and the screen 30.00.
    const [payment] = ledger([{ date: '2026-03-02', amount: -1250, category: 'equipment' }])
    const laptop = asset('Example laptop', 600, '2026-03-02', 'REF-1')
    const screen = asset('Example screen', 400, '2026-03-02', 'REF-1')
    const { costOf, privateShareVatOf } = assetCostsOf(books([{ ...payment!, ownerShare: ownerShareOf(30) }], [laptop, screen]))

    expect([costOf(laptop).amount, costOf(screen).amount]).toEqual([euros(645), euros(430)])
    expect([privateShareVatOf(laptop), privateShareVatOf(screen)]).toEqual([euros(45), euros(30)])
  })

  it('keeps the net cost of an asset whose payment deducts all its VAT, or that has no payment', () => {
    const [payment] = ledger([{ date: '2026-03-02', amount: -1250, category: 'equipment' }])
    const laptop = asset('Example laptop', 1000, '2026-03-02', 'REF-1')
    const planned = asset('Planned laptop', 1000, '2027-03-02')
    const { costOf } = assetCostsOf(books([payment!], [laptop]))

    expect(costOf(laptop)).toEqual(netCostOf(laptop))
    expect(costOf(planned)).toEqual(netCostOf(planned))
  })
})
