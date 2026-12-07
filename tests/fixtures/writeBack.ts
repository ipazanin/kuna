import { expect } from 'vitest'

import { RULE_COLUMNS } from '../../src/apps/company/rules/domain/readRules'
import { ASSET_PARTS } from '../../src/apps/assets/workbook/domain/readAssetBook'
import type { AssetsRecords } from '../../src/apps/assets/workbook/domain/readAssetBook'
import type { AssetsBooks } from '../../src/apps/assets/workbook/domain/assetsBooks'
import { ASSETS_DOCUMENT } from '../../src/apps/assets/workbook/infrastructure/assetsDocument'
import { ASSETS_APP } from '../../src/apps/assets/workbook/domain/assetsApp'
import { en as assetsBookWords } from '../../src/apps/assets/workbook/application/words'
import { companyLabelInWords, en as companyBookWords } from '../../src/apps/company/workbook/application/words'
import type { CompanyBookProblem } from '../../src/apps/company/workbook/domain/companyBookProblem'
import type { AssetBookProblem } from '../../src/apps/assets/workbook/domain/assetBookProblem'
import { INVESTMENT_PARTS } from '../../src/apps/investments/workbook/domain/readInvestmentBook'
import type { InvestmentsRecords } from '../../src/apps/investments/workbook/domain/readInvestmentBook'
import type { InvestmentsBooks } from '../../src/apps/investments/workbook/domain/investmentsBooks'
import { INVESTMENTS_DOCUMENT } from '../../src/apps/investments/workbook/infrastructure/investmentsDocument'
import { INVESTMENTS_APP } from '../../src/apps/investments/workbook/domain/investmentsApp'
import { en as investmentsBookWords, investmentsLabelInWords } from '../../src/apps/investments/workbook/application/words'
import type { InvestmentBookProblem } from '../../src/apps/investments/workbook/domain/investmentBookProblem'
import { LOAN_PARTS } from '../../src/apps/loans/workbook/domain/readLoanBook'
import type { LoansRecords } from '../../src/apps/loans/workbook/domain/readLoanBook'
import type { LoansBooks } from '../../src/apps/loans/workbook/domain/loansBooks'
import { LOANS_APP } from '../../src/apps/loans/workbook/domain/loansApp'
import { LOANS_DOCUMENT } from '../../src/apps/loans/workbook/infrastructure/loansDocument'
import { en as loansBookWords, loansLabelInWords } from '../../src/apps/loans/workbook/application/words'
import type { LoanBookProblem } from '../../src/apps/loans/workbook/domain/loanBookProblem'
import { SPENDING_PARTS } from '../../src/apps/spending/workbook/domain/readSpendingBook'
import type { SpendingRecords } from '../../src/apps/spending/workbook/domain/readSpendingBook'
import type { SpendingBooks } from '../../src/apps/spending/workbook/domain/spendingBooks'
import { SPENDING_APP } from '../../src/apps/spending/workbook/domain/spendingBooks'
import { SPENDING_DOCUMENT } from '../../src/apps/spending/workbook/infrastructure/spendingDocument'
import { en as spendingBookWords } from '../../src/apps/spending/workbook/application/words'
import type { SpendingBookProblem } from '../../src/apps/spending/workbook/domain/spendingBookProblem'
import type { SpendingWriteRefusal } from '../../src/apps/spending/workbook/domain/spendingWriteRefusal'
import type { InvestmentWriteRefusal } from '../../src/apps/investments/workbook/domain/investmentWriteRefusal'
import type { CompanyWriteRefusal } from '../../src/apps/company/workbook/domain/companyWriteRefusal'
import type { DependentRefusal } from '../../src/shared/storage/domain/writeRules'
import type { RecordLabel } from '../../src/shared/storage/domain/recordLabel'
import { labelInWords } from '../../src/shared/storage/application/words'
import { createWorkbookStore } from '../../src/shared/storage/application/createWorkbookStore'
import type { BooksRead, WorkbookStore, WorkbookStorePorts } from '../../src/shared/storage/application/createWorkbookStore'
import { recordsOfKindIn } from '../../src/apps/company/workbook/domain/readWorkbook'
import type { CompanyBooks } from '../../src/apps/company/workbook/domain/readWorkbook'
import type { RecordKind } from '../../src/shared/storage/domain/recordKind'
import type { RecordsRead } from '../../src/shared/storage/domain/recordsRead'
import type { WorkbookCache, WorkbookChoice } from '../../src/shared/storage/application/workbookPorts'
import { browserDocumentHome, deleteBrowserDocument, replaceBrowserDocument } from '../../src/shared/storage/infrastructure/browserDocument'
import { decodeDocument, encodeDocument } from '../../src/shared/storage/infrastructure/documentFormat'
import type { WorkbookDocument } from '../../src/shared/storage/infrastructure/documentFormat'
import type { DocumentCopy } from '../../src/shared/storage/infrastructure/documentRecordStorage'
import { COMPANY_APP } from '../../src/apps/company/workbook/domain/companyApp'
import { COMPANY_DOCUMENT } from '../../src/apps/company/workbook/infrastructure/companyDocument'
import { documentStorePorts } from '../../src/shared/storage/infrastructure/documentStorePorts'
import type { AppDocument } from '../../src/shared/storage/infrastructure/documentStorePorts'
import { createDriveDocument, documentName } from '../../src/shared/storage/infrastructure/driveDocument'
import { createFakeDrive } from '../../src/shared/storage/infrastructure/fake/fakeDrive'
import type { FakeDrive } from '../../src/shared/storage/infrastructure/fake/fakeDrive'
import { documentOfTabs } from '../../src/apps/company/workbook/infrastructure/spreadsheetDocument'
import { openWorkbookCache } from '../../src/shared/storage/infrastructure/workbookCache'
import type { CellValue } from '../../src/apps/company/workbook/infrastructure/workbookSnapshot'
import { EMPTY_TABS, sheetRowsFromValues } from '../../src/apps/company/workbook/infrastructure/workbookSnapshot'

export const LEDGER_HEADER = [
  'date',
  'account',
  'statement',
  'counterparty',
  'counterparty_iban',
  'description',
  'amount',
  'balance',
  'category',
  'flagged_by',
  'reference',
  'purpose',
  'tx_domain',
  'tx_family',
  'tx_sub_family',
  'creditor_reference',
  'instructed_currency',
  'review_reasons',
]

export const DESK_IBAN = 'XX00FAKE0000000013'

/** Ledger rows newest first, as the live tab holds them, A to R. */
export const LEDGER_ROWS: CellValue[][] = [
  [46300, 'main', 's-002', 'GADGET CORNER', '', 'Card purchase', -38.9, 1000, 'unknown', 'ai', 'REF-4', '', '', '', '', '', '', ''],
  [46299, 'main', 's-002', 'MODEL API INC', '', 'Card purchase', -20, 1038.9, 'ai-services', 'ai', 'REF-3', '', '', '', '', '', '', ''],
  [46298, 'main', 's-001', 'Desk Co', DESK_IBAN, 'Desk', -100, 1058.9, 'equipment', 'human', 'REF-2', '', '', '', '', '', '', ''],
  [46297, 'main', 's-001', 'Cash deposit', '', 'Deposit', 500, 1158.9, 'revenue', 'rule', '', '', '', '', '', '', '', ''],
]

export function ruleRow(cells: Partial<Record<(typeof RULE_COLUMNS)[number], CellValue>>): CellValue[] {
  return RULE_COLUMNS.map((column) => cells[column] ?? '')
}

/** A new row's id as the app makes one: a version 4 UUID. */
export const AN_ID = expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)

export function workbookGrids(): Record<string, CellValue[][]> {
  return {
    ledger: [LEDGER_HEADER, ...LEDGER_ROWS.map((row) => [...row])],
    categories: [
      ['category', 'family', 'bucket'],
      ['equipment', 'operating', 'operating'],
      ['ai-services', 'operating', 'operating'],
      ['revenue', 'income', 'income'],
    ],
    accounts: [
      ['account', 'iban'],
      ['main', 'XX00FAKE0000000001'],
    ],
    settings: [
      ['key', 'value'],
      ['card_settlement_ibans', ''],
      ['review_label', 'ivan'],
    ],
    rules: [[...RULE_COLUMNS], ruleRow({ rule: 'merchant-model', order: 100, enabled: true, counterparty_contains: 'MODEL', category: 'ai-services', confidence: 'rule' })],
  }
}

/** Tabs as a test gives them, each a grid with its header row first. */
type Grids = Readonly<Record<string, readonly (readonly CellValue[])[]>>

/** The tabs a test gives as grids, header row first, as the document opening them as an xlsx file makes. */
export function documentOfGrids(grids: Grids): WorkbookDocument {
  const tabs = Object.fromEntries(Object.entries(grids).map(([tab, values]) => [tab, sheetRowsFromValues(values)]))
  return documentOfTabs(COMPANY_APP, { ...EMPTY_TABS, ...tabs }, '2026-10-16T09:00:00.000Z')
}

function documentOfSeed(seed: Grids | WorkbookDocument): WorkbookDocument {
  return 'schema' in seed && 'records' in seed ? (seed as WorkbookDocument) : documentOfGrids(seed as Grids)
}

/**
 * An app whose document a test store keeps, where a kind's records sit among the records it reads, and how its readers' problems, its write
 * refusals and its records' labels read in English.
 */
export interface AppUnderTest<Books extends BooksRead> {
  readonly app: string
  readonly document: AppDocument<Books>
  recordsOfKind<R, P>(records: Books['records'], kind: RecordKind<R, P>): RecordsRead<R, P>
  readonly problemInWords: (problem: unknown) => string
  readonly refusalInWords: (refusal: unknown) => string
  readonly labelInWords: (label: RecordLabel) => string
}

export const COMPANY: AppUnderTest<CompanyBooks> = {
  app: COMPANY_APP,
  document: COMPANY_DOCUMENT,
  // The store and the specs hand it only problems the Company readers and the installed pack's found, and refusals of their write checks.
  problemInWords: (problem) => companyBookWords.bookProblem(problem as CompanyBookProblem),
  refusalInWords: (refusal) => companyBookWords.writeRefusal(refusal as CompanyWriteRefusal),
  labelInWords: companyLabelInWords,
  recordsOfKind: recordsOfKindIn,
}

export const LOANS: AppUnderTest<LoansBooks> = {
  app: LOANS_APP,
  document: LOANS_DOCUMENT,
  // The store and the specs hand it only problems the Loans readers found, and refusals of their write checks.
  problemInWords: (problem) => loansBookWords.bookProblem(problem as LoanBookProblem),
  refusalInWords: (refusal) => loansBookWords.writeRefusal(refusal as DependentRefusal<LoanBookProblem>),
  labelInWords: loansLabelInWords,
  recordsOfKind<R, P>(records: LoansRecords, kind: RecordKind<R, P>): RecordsRead<R, P> {
    const part = (Object.keys(LOAN_PARTS) as (keyof LoansRecords)[]).find((candidate) => LOAN_PARTS[candidate].name === kind.name)
    if (part === undefined) {
      throw new Error(`The Loans file keeps no ${kind.noun.en.many}.`)
    }
    return records[part] as RecordsRead<unknown, unknown> as RecordsRead<R, P>
  },
}

export const INVESTMENTS: AppUnderTest<InvestmentsBooks> = {
  app: INVESTMENTS_APP,
  document: INVESTMENTS_DOCUMENT,
  // The store and the specs hand it only problems the Investments readers found, and refusals of their write checks.
  problemInWords: (problem) => investmentsBookWords.bookProblem(problem as InvestmentBookProblem),
  refusalInWords: (refusal) => investmentsBookWords.writeRefusal(refusal as InvestmentWriteRefusal),
  labelInWords: investmentsLabelInWords,
  recordsOfKind<R, P>(records: InvestmentsRecords, kind: RecordKind<R, P>): RecordsRead<R, P> {
    const part = (Object.keys(INVESTMENT_PARTS) as (keyof InvestmentsRecords)[]).find((candidate) => INVESTMENT_PARTS[candidate].name === kind.name)
    if (part === undefined) {
      throw new Error(`The Investments file keeps no ${kind.noun.en.many}.`)
    }
    return records[part] as RecordsRead<unknown, unknown> as RecordsRead<R, P>
  },
}

export const ASSETS: AppUnderTest<AssetsBooks> = {
  app: ASSETS_APP,
  document: ASSETS_DOCUMENT,
  // The store and the specs hand it only problems the Assets readers found, and refusals of their write checks.
  problemInWords: (problem) => assetsBookWords.bookProblem(problem as AssetBookProblem),
  refusalInWords: (refusal) => assetsBookWords.writeRefusal(refusal as DependentRefusal<AssetBookProblem>),
  labelInWords,
  recordsOfKind<R, P>(records: AssetsRecords, kind: RecordKind<R, P>): RecordsRead<R, P> {
    const part = (Object.keys(ASSET_PARTS) as (keyof AssetsRecords)[]).find((candidate) => ASSET_PARTS[candidate].name === kind.name)
    if (part === undefined) {
      throw new Error(`The Assets file keeps no ${kind.noun.en.many}.`)
    }
    return records[part] as RecordsRead<unknown, unknown> as RecordsRead<R, P>
  },
}

export const SPENDING: AppUnderTest<SpendingBooks> = {
  app: SPENDING_APP,
  document: SPENDING_DOCUMENT,
  // The store and the specs hand it only problems the Spending readers found, and refusals of their write checks.
  problemInWords: (problem) => spendingBookWords.bookProblem(problem as SpendingBookProblem),
  refusalInWords: (refusal) => spendingBookWords.writeRefusal(refusal as SpendingWriteRefusal),
  labelInWords,
  recordsOfKind<R, P>(records: SpendingRecords, kind: RecordKind<R, P>): RecordsRead<R, P> {
    const part = (Object.keys(SPENDING_PARTS) as (keyof SpendingRecords)[]).find((candidate) => SPENDING_PARTS[candidate].name === kind.name)
    if (part === undefined) {
      throw new Error(`The Spending file keeps no ${kind.noun.en.many}.`)
    }
    return records[part] as RecordsRead<unknown, unknown> as RecordsRead<R, P>
  },
}

export interface WriteBackHarness<Books extends BooksRead = CompanyBooks> {
  readonly store: WorkbookStore<Books, DocumentCopy, WorkbookDocument>
  /** The Drive the file is kept on, or null for a workbook kept in this browser. */
  readonly drive: FakeDrive | null
  /** The document as its home holds it now. */
  held(): Promise<WorkbookDocument>
}

const NOW = '2026-10-17T09:00:00.000Z'

function storePorts<Books extends BooksRead>(choice: WorkbookChoice, drive: FakeDrive, used: Set<string>, app: AppUnderTest<Books>): WorkbookStorePorts<Books, DocumentCopy, WorkbookDocument> {
  const ports = documentStorePorts(
    app.app,
    app.document,
    async () => ({ drive, signIn: async () => {}, signedIn: () => true, pickFolder: async () => null, folderPath: async () => null, pickFile: async () => null }),
    () => NOW,
  )
  return {
    ...ports,
    openCache: (id) => {
      used.add(id)
      return ports.openCache(id)
    },
    loadChoice: () => choice,
    saveChoice: () => {},
    prepareSync: () => {},
    hasLiveAccessToken: () => true,
    keptInBrowser: () => {},
    newLocalId: () => 'local-new',
    now: () => NOW,
    pause: async () => {},
    requestPersistentStorage: () => {},
  }
}

async function keepInCache(copy: DocumentCopy, used: Set<string>): Promise<void> {
  used.add(copy.meta.id)
  const cache = openWorkbookCache(copy.meta.id)
  await cache.replace(copy)
  cache.close()
}

/** A store showing the workbook as a file on a fake Drive, read once as a sync would. The grids or the document seed it. */
export async function driveHarness<Books extends BooksRead = CompanyBooks>(
  used: Set<string>,
  seed: Grids | WorkbookDocument = workbookGrids(),
  app = COMPANY as AppUnderTest<Books>,
): Promise<WriteBackHarness<Books>> {
  const drive = createFakeDrive()
  const document = documentOfSeed(seed)
  const folderId = await drive.createFolder('root', 'books')
  const { fileId, document: stored } = await createDriveDocument(drive, folderId, app.app, encodeDocument(document))
  const name = documentName(app.app)
  await keepInCache(
    { meta: { id: fileId, source: 'drive', title: name, syncedAt: '2026-10-16T09:00:00.000Z', lastExportedAt: null, unexportedSince: null }, revision: stored.revision, document },
    used,
  )
  const store = createWorkbookStore(storePorts({ source: 'drive', id: fileId, name }, drive, used, app), app.problemInWords, app.refusalInWords, app.labelInWords)
  await store.open()
  drive.requests.length = 0
  return { store, drive, held: async () => decodeDocument(await drive.download(fileId)) }
}

/** A second device's store on the same file of the same Drive, which read the file as it stands now. */
export async function secondDevice(used: Set<string>, drive: FakeDrive, fileId: string): Promise<WorkbookStore<CompanyBooks, DocumentCopy, WorkbookDocument>> {
  const name = documentName(COMPANY_APP)
  const store = createWorkbookStore(
    { ...storePorts({ source: 'drive', id: fileId, name }, drive, used, COMPANY), openCache: () => memoryCache() },
    COMPANY.problemInWords,
    COMPANY.refusalInWords,
    COMPANY.labelInWords,
  )
  await store.open()
  await store.sync()
  return store
}

/** A cache of the copy held in memory, so a second device in the same test keeps its own. */
function memoryCache(): WorkbookCache<DocumentCopy> {
  let held: DocumentCopy | null = null
  return {
    replace: async (copy) => {
      held = copy
    },
    read: async () => held,
    delete: async () => {
      held = null
    },
    close: () => {},
  }
}

/** A store showing the same workbook kept in this browser. */
export async function browserHarness<Books extends BooksRead = CompanyBooks>(
  used: Set<string>,
  seed: Grids | WorkbookDocument = workbookGrids(),
  app = COMPANY as AppUnderTest<Books>,
): Promise<WriteBackHarness<Books>> {
  const id = `local-under-test-${used.size}`
  const document = documentOfSeed(seed)
  const stored = await replaceBrowserDocument(id, encodeDocument(document))
  await keepInCache({ meta: { id, source: 'browser', title: 'Books', syncedAt: '2026-10-16T09:00:00.000Z', lastExportedAt: null, unexportedSince: null }, revision: stored.revision, document }, used)
  const store = createWorkbookStore(storePorts({ source: 'browser', id, name: 'Books' }, createFakeDrive(), used, app), app.problemInWords, app.refusalInWords, app.labelInWords)
  await store.open()
  return { store, drive: null, held: async () => decodeDocument((await browserDocumentHome(id).read(null)).text) }
}

export async function forgetCaches(used: Set<string>): Promise<void> {
  for (const id of used) {
    await openWorkbookCache(id).delete()
    await deleteBrowserDocument(id)
  }
  used.clear()
}
