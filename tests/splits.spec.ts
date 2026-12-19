import { describe, expect, it } from 'vitest'

import { latestBalances } from '../src/apps/company/cash/domain/balances'
import { presentedWorkbook } from '../src/apps/company/transactions/domain/presentedWorkbook'
import { countedSplits } from '../src/apps/company/transactions/domain/countedSplits'
import { listedRows, withPartHeadings } from '../src/apps/company/transactions/domain/listedRows'
import { bucketTotals } from '../src/apps/company/workbook/domain/bucketTotals'
import { SPLIT_PART_RECORDS } from '../src/apps/company/workbook/domain/coreKinds'
import { itemsOfRow, listedRowKey, rowFiledAs, splitLedger } from '../src/apps/company/workbook/domain/splits'
import type { SplitPart } from '../src/apps/company/workbook/domain/splits'
import type { Category } from '../src/apps/company/workbook/domain/workbook'
import { readSplits } from '../src/apps/company/workbook/domain/splitsReading'
import { CORE_TABS, readSnapshot, recordsOfRows } from '../src/apps/company/workbook/infrastructure/spreadsheetTab'
import { EMPTY_TABS, sheetRowsFromValues } from '../src/apps/company/workbook/infrastructure/workbookSnapshot'
import type { CellValue, WorkbookSnapshot } from '../src/apps/company/workbook/infrastructure/workbookSnapshot'
import { accrualYear } from '../src/apps/company/packs/hr-doo/domain/accrual/accrualYear'
import { compareYearEnd } from '../src/apps/company/packs/hr-doo/domain/yearEnd/yearEndComparison'
import { STUDIO_CATEGORIES, STUDIO_ROWS, exampleStudio, yearEndLine } from './fixtures/exampleStudio'
import { PACK_CATEGORIES, withPackBuckets } from './fixtures/hrDooCategories'
import { civil, euros, ledger } from './fixtures/ledger'
import { withIds } from './fixtures/rowIds'
import { splitOf } from './fixtures/splits'
import { recordIdOf } from '../src/shared/storage/domain/recordId'
import { OWNER_ADVANCE_RECORDS } from '../src/apps/company/packs/hr-doo/domain/hrDooKinds'
import { hrDooWorkbook } from '../src/apps/company/packs/hr-doo/domain/hrDooPart'
import { BUCKET_COLOUR } from '../src/apps/company/workbook/domain/categoryColour'
import { companyLabelInWords, en as companyBookWords } from '../src/apps/company/workbook/application/words'

const ROWS = withPackBuckets(
  ledger([
    { date: '2026-03-01', amount: 1000, category: 'revenue' },
    { date: '2026-03-09', amount: -60, category: 'office-supplies', counterparty: 'Paper shop', description: 'Order 77' },
    { date: '2026-03-10', amount: -25, category: 'travel' },
  ]),
)

const ORDER = ROWS.find((row) => row.amount === euros(-60))!

describe('splitLedger', () => {
  it('puts the parts where the row stood, each with the row’s day, account, balance, order and text, and its own amount and category', () => {
    const split = splitOf(
      ORDER,
      [
        [-45, 'office-supplies', 'Paper'],
        [-15, 'owner-loan-out', 'The owner’s pens'],
      ],
      PACK_CATEGORIES,
    )
    const presented = splitLedger(ROWS, [split])

    expect(presented.map((row) => [row.date, row.amount, row.category, row.bucket])).toEqual([
      [civil('2026-03-10'), euros(-25), 'travel', 'operating'],
      [civil('2026-03-09'), euros(-45), 'office-supplies', 'operating'],
      [civil('2026-03-09'), euros(-15), 'owner-loan-out', 'owner-pay'],
      [civil('2026-03-01'), euros(1000), 'revenue', 'income'],
    ])
    const [paper, pens] = presented.filter((row) => row.split !== undefined)
    expect([paper!.balance, paper!.sequence, paper!.id, paper!.reference, paper!.counterparty, paper!.description]).toEqual([
      ORDER.balance,
      ORDER.sequence,
      ORDER.id,
      ORDER.reference,
      'Paper shop',
      'Order 77',
    ])
    expect(pens!.split).toEqual({ whole: ORDER, index: 1, count: 2, note: 'The owner’s pens', id: split.parts[1]!.id })
    expect(presented.map(listedRowKey)).toEqual([ROWS[0]!.id, split.parts[0]!.id, split.parts[1]!.id, ROWS[2]!.id])
  })

  it('leaves balances and the totals of the row alone, and moves only what the parts move between buckets', () => {
    const presented = splitLedger(ROWS, [
      splitOf(
        ORDER,
        [
          [-45, 'office-supplies'],
          [-15, 'owner-loan-out'],
        ],
        PACK_CATEGORIES,
      ),
    ])

    expect(latestBalances({ transactions: presented, problems: [] }).cashOnHand.amount).toBe(latestBalances({ transactions: ROWS, problems: [] }).cashOnHand.amount)
    expect(bucketTotals(ROWS)).toMatchObject({ operating: euros(85), ownerPay: euros(0) })
    expect(bucketTotals(presented)).toMatchObject({ operating: euros(70), ownerPay: euros(15), cost: euros(85) })
  })

  it('returns the ledger itself when nothing is split', () => {
    expect(splitLedger(ROWS, [])).toBe(ROWS)
  })

  it('leaves a ledger already split as it is, so books presented twice count each part once', () => {
    const split = splitOf(
      ORDER,
      [
        [-45, 'office-supplies'],
        [-15, 'owner-loan-out'],
      ],
      PACK_CATEGORIES,
    )
    const presented = splitLedger(ROWS, [split])

    expect(splitLedger(presented, [split])).toEqual(presented)
    expect(bucketTotals(splitLedger(presented, [split]))).toEqual(bucketTotals(presented))
  })
})

const CATEGORIES: readonly Category[] = PACK_CATEGORIES
const SPLIT_HEADER = ['date', 'account', 'row_amount', 'row_balance', 'amount', 'category', 'note']
/** 2026-03-09, the order of 60.00 that left 940.00 on the account. */
const KEY: CellValue[] = [46090, 'main', -60, 940]

function read(...rows: CellValue[][]) {
  return readSplits(recordsOfRows(CORE_TABS.splits, sheetRowsFromValues(withIds('split', [SPLIT_HEADER, ...rows]))), ROWS, CATEGORIES)
}

function reasons(reading: ReturnType<typeof read>): string[] {
  return reading.problems.map((problem) => `${companyLabelInWords(problem.label)}: ${companyBookWords.bookProblem(problem.reason)}`)
}

describe('readSplits', () => {
  it('reads the parts of one row as its split, by date, account, row amount and row balance', () => {
    const reading = read([...KEY, -45, 'Office-Supplies', 'Paper'], [...KEY, -15, 'owner-loan-out', ''])

    expect(reading.problems).toEqual([])
    expect(reading.splits).toEqual([
      {
        row: ORDER,
        parts: [
          { amount: euros(-45), category: 'office-supplies', family: 'operating', bucket: 'operating', note: 'Paper', ownerShare: null, id: recordIdOf(SPLIT_PART_RECORDS, 'split-2') },
          { amount: euros(-15), category: 'owner-loan-out', family: 'owner-pay', bucket: 'owner-pay', note: '', ownerShare: null, id: recordIdOf(SPLIT_PART_RECORDS, 'split-3') },
        ],
      },
    ])
  })

  it('numbers the parts larger first, then by category, wherever their rows sit', () => {
    const reading = read([...KEY, -10, 'travel'], [...KEY, -25, 'owner-loan-out'], [...KEY, -25, 'office-supplies'])

    expect(reading.splits[0]?.parts.map((part) => [part.amount, part.category])).toEqual([
      [euros(-25), 'office-supplies'],
      [euros(-25), 'owner-loan-out'],
      [euros(-10), 'travel'],
    ])
  })

  it('refuses a key that finds no ledger row, and every row of that split', () => {
    const reading = read([46090, 'main', -60, 900, -45, 'office-supplies'], [46090, 'main', -60, 900, -15, 'travel'])

    expect(reading.splits).toEqual([])
    expect(reasons(reading)).toEqual([
      'office-supplies, -45, 2026-03-09: the ledger holds no main row of 9 Mar 2026 with the amount −€60.00 and the balance €900.00, so the ledger row counts whole',
      'travel, -15, 2026-03-09: the ledger holds no main row of 9 Mar 2026 with the amount −€60.00 and the balance €900.00, so the ledger row counts whole',
    ])
  })

  it('refuses a split on a ledger row whose key another row shares, since the split would land on both', () => {
    const rows = ROWS.map((row) => (row.amount === euros(-25) ? { ...row, id: ORDER.id } : row))
    const reading = readSplits(recordsOfRows(CORE_TABS.splits, sheetRowsFromValues(withIds('split', [SPLIT_HEADER, [...KEY, -45, 'office-supplies'], [...KEY, -15, 'travel']]))), rows, CATEGORIES)

    expect(reading.splits).toEqual([])
    expect(companyBookWords.bookProblem(reading.problems[0]!.reason)).toBe(
      'the main row of 9 Mar 2026 with the amount −€60.00 and the balance €940.00 shares its key with another ledger row, so the ledger row counts whole',
    )
  })

  it('refuses a key that finds two ledger rows', () => {
    const twins = withPackBuckets(
      ledger([
        { date: '2026-03-09', amount: -60, balance: 940, category: 'office-supplies' },
        { date: '2026-03-09', amount: -60, balance: 940, category: 'office-supplies' },
      ]),
    )
    const reading = readSplits(recordsOfRows(CORE_TABS.splits, sheetRowsFromValues(withIds('split', [SPLIT_HEADER, [...KEY, -45, 'office-supplies'], [...KEY, -15, 'travel']]))), twins, CATEGORIES)

    expect(reading.splits).toEqual([])
    expect(companyBookWords.bookProblem(reading.problems[0]!.reason)).toBe(
      '2 ledger rows are the main row of 9 Mar 2026 with the amount −€60.00 and the balance €940.00, so the ledger row counts whole',
    )
  })

  it('finds a part’s row by the row id it holds, even after the row’s amount and balance are corrected', () => {
    const corrected = ROWS.map((row) => (row.id === ORDER.id ? { ...row, rowId: 'row-77', amount: euros(-50), balance: euros(950) } : row))
    const reading = readSplits(
      recordsOfRows(
        CORE_TABS.splits,
        sheetRowsFromValues(
          withIds('split', [
            [...SPLIT_HEADER, 'row_id'],
            [...KEY, -35, 'office-supplies', '', 'row-77'],
            [...KEY, -15, 'travel', '', 'row-77'],
          ]),
        ),
      ),
      corrected,
      CATEGORIES,
    )

    expect(reading.problems).toEqual([])
    expect(reading.splits.map((split) => [split.row.amount, split.parts.map((part) => part.amount)])).toEqual([[euros(-50), [euros(-35), euros(-15)]]])
  })

  it('refuses a part whose row id no ledger row carries, though its day, account, amount and balance would find one', () => {
    const reading = readSplits(
      recordsOfRows(
        CORE_TABS.splits,
        sheetRowsFromValues(
          withIds('split', [
            [...SPLIT_HEADER, 'row_id'],
            [...KEY, -45, 'office-supplies', '', 'row-gone'],
            [...KEY, -15, 'travel', '', 'row-gone'],
          ]),
        ),
      ),
      ROWS,
      CATEGORIES,
    )

    expect(reading.splits).toEqual([])
    expect(companyBookWords.bookProblem(reading.problems[0]!.reason)).toBe(
      'the ledger holds no row with the id row-gone, which was the main row of 9 Mar 2026 with the amount −€60.00 and the balance €940.00, so the ledger row counts whole',
    )
  })

  it('makes one split of the parts that find one row, whether by its id or by its day, account, amount and balance', () => {
    const linked = ROWS.map((row) => (row.id === ORDER.id ? { ...row, rowId: 'row-77' } : row))
    const reading = readSplits(
      recordsOfRows(
        CORE_TABS.splits,
        sheetRowsFromValues(
          withIds('split', [
            [...SPLIT_HEADER, 'row_id'],
            [...KEY, -45, 'office-supplies', '', 'row-77'],
            [...KEY, -15, 'travel', '', ''],
          ]),
        ),
      ),
      linked,
      CATEGORIES,
    )

    expect(reading.problems).toEqual([])
    expect(reading.splits.map((split) => split.parts.length)).toEqual([2])
  })

  it('refuses a split with one part, a part of zero and a part with the other sign', () => {
    expect(reasons(read([...KEY, -60, 'office-supplies']))).toEqual(['office-supplies, -60, 2026-03-09: a split has at least two parts, and this one has one, so the ledger row counts whole'])
    expect(reasons(read([...KEY, -60, 'office-supplies'], [...KEY, 0, 'travel']))[0]).toBe('office-supplies, -60, 2026-03-09: the part "travel, 0, 2026-03-09" is zero, so the ledger row counts whole')
    expect(reasons(read([...KEY, -70, 'office-supplies'], [...KEY, 10, 'travel']))[1]).toBe(
      'travel, 10, 2026-03-09: the part "travel, 10, 2026-03-09" has the other sign to the row, so the ledger row counts whole',
    )
  })

  it('refuses parts that do not add up to the row', () => {
    expect(reasons(read([...KEY, -45, 'office-supplies'], [...KEY, -10, 'travel']))).toEqual([
      'office-supplies, -45, 2026-03-09: the parts add up to −€55.00 and the row is −€60.00, so the ledger row counts whole',
      'travel, -10, 2026-03-09: the parts add up to −€55.00 and the row is −€60.00, so the ledger row counts whole',
    ])
  })

  it('refuses a part whose category is blank or not on the categories tab', () => {
    expect(reasons(read([...KEY, -45, 'office-supplies'], [...KEY, -15, 'snacks']))[0]).toBe(
      'office-supplies, -45, 2026-03-09: "snacks" of the part "snacks, -15, 2026-03-09" is not on the categories tab, so the ledger row counts whole',
    )
    expect(reasons(read([...KEY, -45, 'office-supplies'], [...KEY, -15, '']))[0]).toBe('office-supplies, -45, 2026-03-09: the part "-15, 2026-03-09" has no category, so the ledger row counts whole')
  })

  it('reports a row it cannot read, and refuses the rest of its split for it', () => {
    expect(reasons(read([...KEY, -45, 'office-supplies'], [...KEY, 'fifteen', 'travel']))).toEqual([
      'travel, fifteen, 2026-03-09: amount "fifteen" is not a number',
      'office-supplies, -45, 2026-03-09: a part of this split cannot be read, so the ledger row counts whole',
    ])
    expect(reasons(read(['yesterday', 'main', -60, 940, -45, 'travel']))).toEqual(['travel, -45, yesterday: date "yesterday" is not a date cell'])
  })

  it('counts a refused split’s row whole in the workbook, and keeps the splits that pass', () => {
    const workbook = readSnapshot(
      snapshotOf([
        [...KEY, -45, 'office-supplies'],
        [...KEY, -10, 'travel'],
        [46091, 'main', -25, 915, -20, 'travel'],
        [46091, 'main', -25, 915, -5, 'office-supplies'],
      ]),
    ).workbook
    const presented = presentedWorkbook(workbook)

    expect(workbook.splits.map((split) => split.row.amount)).toEqual([euros(-25)])
    expect(workbook.problems.map((problem) => [problem.tab, companyLabelInWords(problem.label)])).toEqual([
      ['splits', 'office-supplies, -45, 2026-03-09'],
      ['splits', 'travel, -10, 2026-03-09'],
    ])
    expect(presented.transactions.map((row) => row.amount)).toEqual([euros(-20), euros(-5), euros(-60), euros(1000)])
  })
})

function snapshotOf(splits: CellValue[][], assets: CellValue[][] = []): WorkbookSnapshot {
  return {
    meta: { id: 'books', source: 'browser', title: 'Books', syncedAt: '2026-10-16T08:00:00.000Z', lastExportedAt: null, unexportedSince: null },
    ...EMPTY_TABS,
    ledger: sheetRowsFromValues([
      ['date', 'account', 'description', 'amount', 'balance', 'category'],
      [46091, 'main', 'Train', -25, 915, 'travel'],
      [46090, 'main', 'Order 77', -60, 940, 'office-supplies'],
      [46082, 'main', 'Invoice', 1000, 1000, 'revenue'],
    ]),
    categories: sheetRowsFromValues([
      ['category', 'family', 'bucket', 'roles'],
      ...CATEGORIES.map((category): CellValue[] => [category.slug, category.family, category.bucket, category.roles.join(', ')]),
      ['equipment', 'operating', 'operating', 'capital-purchase'],
    ]),
    assets: sheetRowsFromValues(withIds('asset', assets)),
    splits: sheetRowsFromValues(withIds('split', [SPLIT_HEADER, ...splits])),
  }
}

describe('countedSplits', () => {
  it('refuses a split of a row an asset claims, so the row counts whole and the asset keeps its payment', () => {
    const workbook = readSnapshot(
      snapshotOf(
        [
          [...KEY, -45, 'office-supplies'],
          [...KEY, -15, 'travel'],
        ],
        [
          ['asset', 'bought', 'cost_net', 'group', 'ledger_reference'],
          ['Shredder', 46090, 48, 'equipment', 'Order 77'],
        ],
      ),
    ).workbook
    const counted = countedSplits(workbook.splits, workbook.rowsKeptWhole)

    expect(workbook.splits).toHaveLength(1)
    expect(counted.splits).toEqual([])
    expect(counted.problems.map((problem) => ({ ...problem, reason: companyBookWords.bookProblem(problem.reason) }))).toEqual([
      {
        tab: 'splits',
        id: recordIdOf(SPLIT_PART_RECORDS, 'split-2'),
        label: ['office-supplies', '-45', '2026-03-09'],
        reason: 'the main row of 9 Mar 2026 stays whole, since the asset "Shredder" claims it as payment',
      },
      {
        tab: 'splits',
        id: recordIdOf(SPLIT_PART_RECORDS, 'split-3'),
        label: ['travel', '-15', '2026-03-09'],
        reason: 'the main row of 9 Mar 2026 stays whole, since the asset "Shredder" claims it as payment',
      },
    ])
    expect(presentedWorkbook(workbook).transactions.map((row) => row.amount)).toEqual([euros(-25), euros(-60), euros(1000)])
  })

  it("names every asset that claims a row kept whole, in the pack's words", () => {
    const workbook = readSnapshot(
      snapshotOf(
        [
          [...KEY, -45, 'office-supplies'],
          [...KEY, -15, 'travel'],
        ],
        [
          ['asset', 'bought', 'cost_net', 'group', 'ledger_reference'],
          ['Shredder', 46090, 30, 'equipment', 'Order 77'],
          ['Bin', 46090, 18, 'equipment', 'Order 77'],
        ],
      ),
    ).workbook

    expect([...workbook.rowsKeptWhole.values()]).toEqual([{ kind: 'assets-claim', assets: ['Shredder', 'Bin'] }])
    expect(
      presentedWorkbook(workbook)
        .problems.filter((problem) => problem.tab === 'splits')
        .map((problem) => companyBookWords.bookProblem(problem.reason)),
    ).toEqual([
      'the main row of 9 Mar 2026 stays whole, since the assets "Shredder" and "Bin" claim it as payment',
      'the main row of 9 Mar 2026 stays whole, since the assets "Shredder" and "Bin" claim it as payment',
    ])
  })
})

describe('the split of a salary, on a company with a private share split off', () => {
  // A 60.00 order on 9 August with a private 12.50 in it, which the owner repaid on 5 September,
  // and a July salary of 2,000.00 for June with an 800.00 bonus in it.
  const categories: readonly Category[] = [
    ...STUDIO_CATEGORIES,
    { slug: 'office-supplies', family: 'operating', bucket: 'operating', colour: BUCKET_COLOUR, roles: [], vat: 'deductible-25', ownerShare: null },
    { slug: 'private-cost-for-owner', family: 'owner-pay', bucket: 'owner-pay', colour: BUCKET_COLOUR, roles: ['owner-loan-out'], vat: 'none', ownerShare: null },
    { slug: 'reimbursement-from-owner', family: 'financing', bucket: 'financing', colour: BUCKET_COLOUR, roles: ['reimbursement'], vat: 'none', ownerShare: null },
    { slug: 'salary-bonus', family: 'owner-pay', bucket: 'owner-pay', colour: BUCKET_COLOUR, roles: [], vat: 'none', ownerShare: null },
  ]
  const rows = withPackBuckets(
    ledger([
      ...STUDIO_ROWS,
      { date: '2025-07-10', amount: -2000, category: 'salary-net', description: 'June salary' },
      { date: '2025-08-09', amount: -60, category: 'office-supplies', description: 'Online order' },
      { date: '2025-09-05', amount: 12.5, category: 'reimbursement-from-owner' },
    ]),
    categories,
  )
  const order = rows.find((row) => row.description === 'Online order')!
  const salary = rows.find((row) => row.description === 'June salary')!
  const moved = splitOf(
    order,
    [
      [-47.5, 'office-supplies'],
      [-12.5, 'private-cost-for-owner', 'Private item'],
    ],
    categories,
  )
  const bonus = splitOf(
    salary,
    [
      [-1200, 'salary-net'],
      [-800, 'salary-bonus'],
    ],
    categories,
  )

  const after = hrDooWorkbook(presentedWorkbook(exampleStudio({ categories, transactions: rows, splits: [moved] })))
  const withBonus = hrDooWorkbook(presentedWorkbook(exampleStudio({ categories, transactions: rows, splits: [moved, bonus] })))
  const profitBeforeTax = (workbook: typeof after) => accrualYear(workbook, 2025, { depreciation: workbook.companyFacts, citAdvancesPaid: null }).bridge.profitBeforeTax.amount

  it('still closes the year with the salary split, since a bonus paid in July for June stays in the year', () => {
    const pbt = profitBeforeTax(withBonus)
    const comparison = compareYearEnd(
      exampleStudio({ categories, transactions: withBonus.transactions, yearEndLines: [yearEndLine(2025, 'pl', 'profit-before-tax', pbt / 100)] }),
      accrualYear(withBonus, 2025, { depreciation: withBonus.companyFacts, citAdvancesPaid: null }),
    )

    expect(pbt).toBe(profitBeforeTax(after))
    expect(comparison.lines.find((line) => line.line === 'profit-before-tax')?.status).not.toBe('open')
    expect(bucketTotals(withBonus.transactions.filter((row) => row.date.startsWith('2025'))).ownerPay).toBe(bucketTotals(after.transactions.filter((row) => row.date.startsWith('2025'))).ownerPay)
  })
})

describe('withPartHeadings', () => {
  const presented = splitLedger(ROWS, [
    splitOf(
      ORDER,
      [
        [-45, 'office-supplies'],
        [-15, 'owner-loan-out'],
      ],
      PACK_CATEGORIES,
    ),
  ])
  const advance = {
    date: civil('2026-03-09'),
    amount: euros(30),
    description: 'Train',
    category: 'travel',
    family: 'operating',
    bucket: 'operating' as const,
    ownerShare: null,
    id: recordIdOf(OWNER_ADVANCE_RECORDS, 'row-2'),
  }

  it('lists a split row as the bank row with its parts under it, where its first part stood', () => {
    const listed = listedRows(presented, [advance])
    const byAmount = [...listed].sort((left, right) => left.amount - right.amount)

    expect(withPartHeadings(byAmount).map((entry) => (entry.kind === 'row' ? `${entry.row.kind} ${entry.row.amount}` : `${entry.kind} ${entry.whole.amount}`))).toEqual([
      `split ${euros(-60)}`,
      `bank ${euros(-45)}`,
      `bank ${euros(-15)}`,
      `owner-advance ${euros(-30)}`,
      `bank ${euros(-25)}`,
      `bank ${euros(1000)}`,
    ])
    expect(new Set(listed.map((row) => row.key)).size).toBe(listed.length)
  })

  it('heads the one part a filter keeps with its bank row', () => {
    const entries = withPartHeadings(
      listedRows(
        presented.filter((row) => row.category === 'owner-loan-out'),
        [],
      ),
    )

    expect(entries.map((entry) => entry.kind)).toEqual(['split', 'row'])
    expect(entries[0]?.kind === 'split' && entries[0].parts.map((part) => part.kind === 'bank' && part.split?.index)).toEqual([1])
  })
})

describe('a company row filed as its items', () => {
  const row = ledger([{ date: '2026-10-01', amount: -100, category: 'ai-services' }])[0]!

  it('takes the item of the category most of its money is in', () => {
    const whole = itemsOfRow(row, undefined)[0]!
    const parts: SplitPart[] = [
      { ...whole, amount: euros(-30), category: 'travel' },
      { ...whole, amount: euros(-70), category: 'office' },
    ]
    expect(rowFiledAs(row, parts)).toMatchObject({ category: 'office' })
  })

  it('is not filed with no items', () => {
    expect(rowFiledAs(row, [])).toBeNull()
  })
})
