import { NUMBER, NUMBER_OR_NULL, TEXT, TEXT_OR_NULL, dayOf, found, inputOf, isAttachment } from '../../../../shared/app/operationInput'
import type { ReceiptPhotos } from '../../receipts/application/receiptPhotos'
import { writeReceiptSplit } from '../../receipts/application/receiptWrites'
import { isSplit } from '../../workbook/domain/rowItems'
import { fiscalQrOn } from '../../receipts/domain/fiscalQr'
import type { FiscalQr } from '../../receipts/domain/fiscalQr'
import { placeInPhoto } from '../../receipts/domain/photoPlace'
import type { PhotoPlace } from '../../receipts/domain/photoPlace'
import { LINE_KINDS, receiptDraft, withR1Answer } from '../../receipts/domain/receiptDraft'
import type { AnsweredLine, R1Answer, ReceiptAnswer, ReceiptNote, ReceiptRead } from '../../receipts/domain/receiptDraft'
import { words as receiptWords } from '../../receipts/application/words'
import { COMPANY_OIB_PAGE } from '../../company/application/companyFacts'
import { RECEIPT_PAYMENTS, heldReceiptOf, paidOn, payeeNamesMerchant, receiptAccounts, receiptMatches, splittableRows } from '../../receipts/domain/receiptMatch'
import { bankNamesIn } from '../../receipts/domain/sameMerchant'
import type { ReceiptFacts, ReceiptPayment } from '../../receipts/domain/receiptMatch'
import { receiptSplit, rowPlace } from '../../receipts/domain/receiptSplit'
import type { ReceiptPlace, ReceiptSplit } from '../../receipts/domain/receiptSplit'
import { beforeStartDay, cashAccountsOn } from '../../workbook/domain/account'
import { companyCategoryOf } from '../../workbook/domain/category'
import type { Account } from '../../workbook/domain/account'
import type { SpendingBook, SpendingRecords } from '../../workbook/domain/readSpendingBook'
import type { Transaction } from '../../workbook/domain/transaction'
import { ACCOUNT_RECORDS, CATEGORY_RECORDS, EVENT_RECORDS, LABEL_RECORDS, RECEIPT_RECORDS, TRANSACTION_RECORDS } from '../../workbook/domain/spendingKinds'
import { PART_CHOICES, PART_PAYEE, choicesOf, givenPartPayee } from './splitOperations'
import type { PartChoiceInput } from './splitOperations'
import { words } from '../words'
import { ATTACHMENT_REF } from '../../../../shared/app/assistantOperations'
import type { AssistantOperation, CardNote, ProposalNote, ProposalStep } from '../../../../shared/app/assistantOperations'
import { StepRefused } from '../../../../shared/app/proposedWrites'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { EURO } from '../../../../shared/money/currencyCode'
import { accountMoneyOfEuros, negateAccountMoney } from '../../../../shared/money/accountMoney'
import { formatAccountMoney } from '../../../../shared/money/moneyFormat'
import { listInWords } from '../../../../shared/text/listInWords'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'

const ANSWERS: readonly R1Answer[] = ['company', 'personal']

const NO_CHOICES: PartChoiceInput = { labels: null, event: null, eventRule: null }

/** What a line of add-receipt sets beside what the receipt prints. */
interface LineChoices {
  readonly payee: string | null
  readonly choices: PartChoiceInput
}

export const ADD_RECEIPT: AssistantOperation = {
  name: 'add-receipt',
  about: [
    'Adds a fiscal receipt from a photo attached to the chat, as Entries, Add a receipt does, splitting the payment into its lines. Read the photo with read_attachment first and copy what is printed. Never guess hidden or cut-off text: use null, and name the part in unreadable.',
    'Kuna reads the QR code and the place the photo was taken from the photo itself, and their date and total win over yours.',
    'paid says how the receipt was paid: "cash" for GOTOVINA or NOVČANICE, "card" for KARTICA or a card\'s name. When the receipt says neither, ask the person.',
    "entry is the payment it splits: the entry tagged, as a row's camera tags the one the receipt was taken for, else the one match_records with kind receipt finds ready, or the one the person picks when it finds several. Any entry that can take a receipt goes, even days or cents away or paid to someone else. The card warns on the day and the amount that differ, and on the payee of an entry the person picked, and a Difference line makes up the amount. Cash goes only on an entry on a cash account, and a card never on one. An entry split by hand loses those parts to the receipt's lines.",
    "With entry null a new entry is made, also when the person says none of the payments match_records finds is this receipt. The card then names those payments and warns that the same money may be counted twice. For cash, account is null and Kuna takes the one cash account in euros. With several, ask which and name it in account. With none, ask how much cash the person had before paying, and put add-account for a cash account in euros first on the same card, with that opening and openedOn the receipt's day. For a card, account names the euro account the card is on. On an account the bank fills, the receipt makes no entry: it waits on To review and goes on the bank's row when the sync or a file brings it.",
    'Amounts are euros above zero, a discount below zero. Each line gets a category ref Kuna handed out, a spending category with no categories under it.',
    "A line's choices set its labels and event as split-entry's do, such as milk for a birthday, and all null start it with the labels every part it replaces carries and the event of the largest. A line's payee is who it counts under, as in split-entry, and null starts it with the payee every part it replaces counts under.",
    'A line whose category does not exist yet waits: propose that category on a card of its own first, and this receipt on the next card once it is accepted.',
    "A receipt marked R1, or naming a buyer, with no buyer's OIB readable needs the person to say whose it is: whose is \"company\" or \"personal\", as they said. A buyer's OIB Kuna can read decides by itself, so whose is null then, as for every other receipt. Kuna matches it against the OIB on Company's billing and invoice terms. Without Company on this device, or with no OIB there, the card says so and the lines start as read. Spending keeps no OIB of its own, so tell the person to set it in Company. Call the receipt the company's in the title only when its buyer's OIB is Company's.",
    'keepPhoto true keeps the photo as taken in the Receipts folder beside the Spending file on Drive, which stays there after Undo. Ask the person first.',
  ].join(' '),
  input: inputOf({
    photo: TEXT,
    paid: { type: 'string', enum: [...RECEIPT_PAYMENTS] },
    entry: TEXT_OR_NULL,
    account: TEXT_OR_NULL,
    merchant: TEXT,
    merchantOib: TEXT_OR_NULL,
    buyerOib: TEXT_OR_NULL,
    markedR1: { type: 'boolean' },
    whose: { type: ['string', 'null'], description: '"company" or "personal", as the person said, for an R1 receipt Kuna cannot tell. Otherwise null.' },
    issuedOn: TEXT_OR_NULL,
    issuedAt: TEXT_OR_NULL,
    jir: TEXT_OR_NULL,
    zki: TEXT_OR_NULL,
    lines: {
      type: 'array',
      items: inputOf({
        printed: TEXT,
        text: { type: 'string', description: 'The line in plain words, so "MLIJ.TR.2,8% 1L" becomes "mlijeko trajno 2,8% 1 l".' },
        kind: { type: 'string', enum: [...LINE_KINDS] },
        quantity: NUMBER_OR_NULL,
        unitPrice: NUMBER_OR_NULL,
        lineTotal: NUMBER,
        category: TEXT,
        payee: PART_PAYEE,
        choices: PART_CHOICES,
      }),
    },
    vat: { type: 'array', items: inputOf({ base: NUMBER, tax: NUMBER }) },
    total: NUMBER,
    unreadable: { type: 'array', items: TEXT },
    keepPhoto: { type: 'boolean' },
  }),
  refs: {
    photo: ATTACHMENT_REF,
    entry: TRANSACTION_RECORDS.name,
    account: ACCOUNT_RECORDS.name,
    'lines.category': CATEGORY_RECORDS.name,
    'lines.choices.labels': LABEL_RECORDS.name,
    'lines.choices.event': EVENT_RECORDS.name,
  },
  creates: null,
  alone: false,
  example: {
    photo: 'photo',
    paid: 'card',
    entry: null,
    account: 'account',
    merchant: 'Corner market',
    merchantOib: null,
    buyerOib: null,
    markedR1: false,
    whose: null,
    issuedOn: '2026-11-02',
    issuedAt: '18:42',
    jir: null,
    zki: null,
    lines: [
      { printed: 'KRUH', text: 'kruh', kind: 'product', quantity: null, unitPrice: null, lineTotal: 3.2, category: 'category', payee: null, choices: NO_CHOICES },
      { printed: 'DET.TEK.', text: 'deterdžent tekući', kind: 'product', quantity: null, unitPrice: null, lineTotal: 5.5, category: 'category-other', payee: null, choices: NO_CHOICES },
    ],
    vat: [],
    total: 8.7,
    unreadable: [],
    keepPhoto: false,
  },
}

/** What adding a receipt needs beyond the books, which `app.ts` hands in. */
export interface ReceiptPorts {
  /** The text of the QR code on a photo, or null for none. Throws for a photo this browser cannot decode. */
  qrTextOn(photo: Blob): Promise<string | null>
  /** Whether the books are on Drive, beside which alone a photo is kept. */
  keepsOnDrive(): boolean
  /** Whether Accept reaches Drive with the access already given, without leaving the page. */
  mayKeepNow(): boolean
  /** Drive's Receipts folder. It may open Google's popup for a fresh token, so only Accept's click calls it. */
  photos(): Promise<ReceiptPhotos>
  /** The model the chat runs, which the receipt keeps as the one that read it. */
  reader(): string
  /** Company's OIB, which a receipt bought for the company names as its buyer, blank unless Company's books are open here with one. */
  companyOib(): string
}

/** The photo as this device read it, which stands in the step for the attachment once read. */
interface PhotoRead {
  /** The file attached to the chat, which a photo already kept is known by. */
  readonly attached: Blob
  readonly file: File
  readonly qr: FiscalQr | null
  readonly place: PhotoPlace | null
}

/** The Drive id each step's photo was kept under, by the step's place, blank for one not kept. */
export type KeptPhotos = readonly string[]

function isPhotoRead(photo: unknown): photo is PhotoRead {
  return typeof photo === 'object' && photo !== null && 'attached' in photo && 'file' in photo && 'qr' in photo && 'place' in photo
}

/** The steps with each receipt's photo read for its QR code and place, since a dry run cannot wait for a file. Or why a file is no receipt photo. */
export async function withPhotosRead(steps: readonly ProposalStep[], ports: Pick<ReceiptPorts, 'qrTextOn'>): Promise<readonly ProposalStep[] | { readonly refused: readonly string[] }> {
  const read: ProposalStep[] = []
  for (const step of steps) {
    const photo = step.input['photo']
    if (step.operation !== ADD_RECEIPT.name) {
      read.push(step)
      continue
    }
    if (!isAttachment(photo)) return { refused: [words.refusals.notAttached('photo')] }
    if (photo.kind !== 'photo') return { refused: [words.refusals.receipts.fromPhoto] }
    const file = new File([photo.original], photo.name, { type: photo.original.type })
    const photoRead: PhotoRead = { attached: photo.original, file, qr: await fiscalQrOn(file, ports.qrTextOn), place: await placeInPhoto(file) }
    read.push({ ...step, input: { ...step.input, photo: photoRead } })
  }
  return read
}

/** The day a receipt's photo is kept under: the QR code's, else the one read. The check refused a step with neither. */
function issuedOnOf(input: Readonly<Record<string, unknown>>, photo: PhotoRead): CivilDate {
  return photo.qr?.issuedOn ?? dayOf(String(input['issuedOn']))
}

function photoOf(input: Readonly<Record<string, unknown>>): PhotoRead {
  const photo = input['photo']
  if (!isPhotoRead(photo)) throw new StepRefused(words.refusals.notAttached('photo'))
  return photo
}

/**
 * Keeps each photo a card asks to keep, in Accept's click, so Firefox lets Google's popup open. A photo this chat already kept
 * for a card whose write was then refused is not kept again, as the receipt dialog's retry does. Throws in the person's words when Drive cannot be reached now.
 */
export async function keptPhotos(steps: readonly ProposalStep[], ports: Pick<ReceiptPorts, 'mayKeepNow' | 'photos'>, keptBefore: WeakMap<Blob, string>): Promise<KeptPhotos> {
  const keeping = steps.map((step) => (step.operation === ADD_RECEIPT.name && step.input['keepPhoto'] === true ? photoOf(step.input) : null))
  const fresh = steps.flatMap((step, at) => {
    const photo = keeping[at]
    return photo === null || photo === undefined || keptBefore.has(photo.attached) ? [] : [{ step, photo }]
  })
  if (fresh.length > 0) {
    if (!ports.mayKeepNow()) throw new Error(words.receipts.keepNoAccess)
    const photos = await ports.photos()
    for (const { step, photo } of fresh) keptBefore.set(photo.attached, await photos.keep(photo.file, issuedOnOf(step.input, photo)))
  }
  return keeping.map((photo) => (photo === null ? '' : keptBefore.get(photo.attached)!))
}

/** What Accept leaves on Drive, which Undo does not take back. */
export function receiptsOutside(steps: readonly ProposalStep[]): readonly string[] {
  return steps.filter((step) => step.operation === ADD_RECEIPT.name && step.input['keepPhoto'] === true).map(() => words.receipts.photoStays)
}

/** The receipt as the model read it, in the shape the receipt draft checks. */
function answerOf(field: Readonly<Record<string, never>>): ReceiptAnswer {
  return {
    merchant: { name: field['merchant'], oib: field['merchantOib'] },
    buyerOib: field['buyerOib'],
    markedR1: field['markedR1'],
    issuedOn: field['issuedOn'],
    issuedAt: field['issuedAt'],
    jir: field['jir'],
    zki: field['zki'],
    lines: field['lines'] as readonly AnsweredLine[],
    vat: field['vat'],
    total: field['total'],
    unreadable: field['unreadable'],
  }
}

/** A note as a sentence on the card. */
function sentence(note: string): string {
  return /[.!?]$/.test(note) ? note : `${note}.`
}

/** The cash account in euros a new cash entry goes on: the one named, else the only one open by the receipt's day. */
function cashAccountOf(field: Readonly<Record<string, never>>, book: SpendingBook, day: CivilDate, idOf: (value: unknown) => string): Account {
  const open = cashAccountsOn(book.accounts, EURO, day)
  if (field['account'] !== null) {
    const account = found(book.accounts, idOf(field['account']), 'account')
    if (!open.includes(account)) throw new StepRefused(words.refusals.receipts.cashAccountOpen)
    return account
  }
  const [only, another] = open
  if (only !== undefined && another === undefined) return only
  throw new StepRefused(only === undefined ? words.refusals.receipts.noCashAccount : words.refusals.receipts.severalCashAccounts(open.length))
}

/** The row the receipt splits, which may be any row that can take a receipt on an account paid that way, or the account of the new entry it makes. */
function placeOf(field: Readonly<Record<string, never>>, book: SpendingBook, receipt: ReceiptFacts, paid: ReceiptPayment, idOf: (value: unknown) => string): ReceiptPlace {
  const said = words.refusals.receipts
  if (field['entry'] !== null) {
    if (field['account'] !== null) throw new StepRefused(said.entryOrAccount)
    const entry = idOf(field['entry'])
    const row = splittableRows(book).find((candidate) => candidate.id === entry)
    if (row === undefined) throw new StepRefused(said.entryCannotTake)
    if (!paidOn(paid, found(book.accounts, row.account, 'account'))) throw new StepRefused(paid === 'cash' ? said.cashOnCardEntry : said.cardOnCashEntry)
    return rowPlace(row, book.items)
  }
  if (paid === 'cash') return { account: cashAccountOf(field, book, receipt.issuedOn, idOf) }
  if (field['account'] === null) throw new StepRefused(said.cardNeedsAccount)
  const account: Account = found(book.accounts, idOf(field['account']), 'account')
  if (!receiptAccounts(book.accounts).includes(account) || !paidOn(paid, account)) throw new StepRefused(said.cardAccount)
  if (beforeStartDay(account, receipt.issuedOn)) throw new StepRefused(words.refusals.dayBeforeOpening)
  return { account }
}

/** How many of the payments a new entry passes over the card names. */
const PASSED_OVER_NAMED = 3

/** What the card says of a new entry: the payments the receipt may be, which it passes over, as the same money may then count twice. */
function passedOverNotes(receipt: ReceiptFacts, book: SpendingBook, paid: ReceiptPayment): readonly string[] {
  const matches = receiptMatches(receipt, book, paid)
  if (matches.kind === 'none') return []
  const payments = matches.candidates.slice(0, PASSED_OVER_NAMED).map(({ row }) => words.receipts.payment(formatAccountMoney(row.amount, EURO, 'magnitude'), dayLabel(row.date)))
  return [words.receipts.passedOver(listInWords(payments))]
}

/** Whether the card warns that the entry is paid to someone other than the merchant. It warns only on an entry the person picked, never on the one Kuna found ready by itself. */
function payeeDiffers(before: Transaction, receipt: ReceiptFacts, book: SpendingBook, paid: ReceiptPayment): boolean {
  if (before.payee === '' || receipt.merchant === '' || payeeNamesMerchant(before.payee, receipt.merchant, bankNamesIn(book)(receipt))) return false
  const matches = receiptMatches(receipt, book, paid)
  return matches.kind !== 'ready' || matches.candidates[0]?.row.id !== before.id
}

/**
 * What the card says of the entry a receipt goes on beyond the read's checks: a day, an amount or a payee that differ, and the
 * parts of a split by hand it replaces. A new entry says what `passedOverNotes` says, and a receipt that waits says nothing here.
 */
function placeNotes(split: ReceiptSplit, book: SpendingBook, paid: ReceiptPayment): readonly string[] {
  const { before, receipt } = split
  if (before === null) return split.row === null ? [] : passedOverNotes(receipt, book, paid)
  const total = negateAccountMoney(accountMoneyOfEuros(receipt.total))
  const nameOf = (category: string | null): string => book.categories.find((held) => held.id === category)?.name ?? ''
  return [
    ...(before.date === receipt.issuedOn ? [] : [words.receipts.otherDay(dayLabel(before.date), dayLabel(receipt.issuedOn))]),
    ...(before.amount === total ? [] : [words.receipts.otherAmount(formatAccountMoney(before.amount, EURO, 'magnitude'), formatAccountMoney(total, EURO, 'magnitude'))]),
    ...(payeeDiffers(before, receipt, book, paid) ? [words.receipts.otherPayee(before.payee, receipt.merchant)] : []),
    ...(!isSplit(split.replaced)
      ? []
      : [words.receipts.replacesSplit(listInWords(split.replaced.map((part) => `${part.note === '' ? nameOf(part.category) : part.note} ${formatAccountMoney(part.amount, EURO)}`)))]),
  ]
}

/**
 * What the card says of one receipt: the read's checks that failed and what differs on the entry it goes on, as a warning, and
 * that it waits for the bank's row, on the receipts. A buyer with no company OIB to compare is said on the entry the receipt
 * makes or fills, beside the category it leaves as read, with the way to set the OIB in Company. A waiting receipt says it on itself.
 */
function notesOf(warnings: readonly string[], read: ReceiptRead, split: ReceiptSplit, book: SpendingBook): readonly CardNote[] {
  const waitsOn = split.receipt.account === null ? undefined : book.accounts.find((account) => account.id === split.receipt.account)
  const label = split.receipt.merchant
  const onReceipt = (note: ProposalNote): CardNote => ({ noun: RECEIPT_RECORDS.noun, note })
  const noOib: ProposalNote = { label, text: receiptWords.noCompanyOib, tone: 'warning', link: { label: receiptWords.setOibInCompany, to: COMPANY_OIB_PAGE } }
  return [
    ...(read.noCompanyOib ? [split.row === null ? onReceipt(noOib) : { noun: TRANSACTION_RECORDS.noun, note: noOib }] : []),
    ...(warnings.length === 0 ? [] : [onReceipt({ label, text: warnings.map(sentence).join(' '), tone: 'warning' })]),
    ...(waitsOn === undefined ? [] : [onReceipt({ label, text: words.receipts.waits(waitsOn.name), tone: 'neutral' })]),
  ]
}

/**
 * Plans one receipt into the write, through the dialog's own split and write: checked as a read, its R1 answered, placed on
 * its row, a new entry, or to wait for the bank's row. Gives the split, so later steps see it, and the card's notes on it.
 */
export function writeReceiptStep(
  unit: UnitOfWork,
  book: SpendingBook,
  records: SpendingRecords,
  field: Readonly<Record<string, never>>,
  idOf: (value: unknown) => string,
  ports: Pick<ReceiptPorts, 'keepsOnDrive' | 'mayKeepNow' | 'reader' | 'companyOib'>,
  photoId: string,
): { readonly split: ReceiptSplit; readonly notes: readonly CardNote[] } {
  const photo = photoOf(field)
  const said = words.refusals.receipts
  if (field['keepPhoto'] === true && !ports.keepsOnDrive()) throw new StepRefused(said.photoOnDriveOnly)
  if (field['keepPhoto'] === true && !ports.mayKeepNow()) throw new StepRefused(said.driveOutOfReach)
  const paid = RECEIPT_PAYMENTS.find((payment) => payment === field['paid'])
  if (paid === undefined) throw new StepRefused(said.paid)
  const whose = ANSWERS.find((answer) => answer === field['whose']) ?? null
  if (whose === null && field['whose'] !== null) throw new StepRefused(said.whose)
  const answer = answerOf(field)
  const unknown = answer.lines.filter((line) => !book.categories.some((category) => category.id === idOf(line.category)))
  if (unknown.length > 0) throw new StepRefused(said.categoryFirst)
  const drafted = receiptDraft({ ...answer, lines: answer.lines.map((line) => ({ ...line, category: idOf(line.category) })) }, { qr: photo.qr, book, companyOib: ports.companyOib() })
  const company = companyCategoryOf(book.categories)
  let read = drafted.read
  if (read.r1Asked && company !== null) {
    if (whose === null) throw new StepRefused(said.askWhose)
    read = withR1Answer(read, whose, company.id)
  } else if (whose !== null) throw new StepRefused(said.whoseOnlyForBuyer)
  if (read.issuedOn === null) throw new StepRefused(said.needsDay)
  if (read.total === null) throw new StepRefused(said.needsTotal)
  if (read.lines.length === 0) throw new StepRefused(said.needsLines)
  const unfiled = read.lines.filter((line) => line.category === null)
  if (unfiled.length > 0) throw new StepRefused(said.unfiledLines(unfiled.map((line) => line.printed).join(', ')))
  const held = heldReceiptOf(read, book.receipts)
  if (held !== null) throw new StepRefused(held.transaction === null ? said.waitingAlready : said.onEntryAlready)
  const place = placeOf(
    field,
    book,
    { merchant: read.merchant, merchantOib: read.merchantOib, issuedOn: read.issuedOn, total: read.total, latitude: photo.place?.latitude ?? '', longitude: photo.place?.longitude ?? '' },
    paid,
    idOf,
  )
  const replaced = 'row' in place ? place.held : []
  const given = field['lines'] as readonly LineChoices[]
  const split = receiptSplit(
    {
      merchant: read.merchant,
      merchantOib: read.merchantOib,
      buyerOib: read.buyerOib,
      issuedOn: read.issuedOn,
      issuedTime: read.issuedTime,
      total: read.total,
      jir: read.jir,
      zki: read.zki,
      readBy: ports.reader(),
      photo: photoId,
      latitude: photo.place?.latitude ?? '',
      longitude: photo.place?.longitude ?? '',
    },
    place,
    read.lines.map((line) => {
      const { choices } = given[line.place]!
      const payee = givenPartPayee(records, given[line.place]!.payee)
      const chosen = choicesOf(book, records, replaced, undefined, choices, idOf)
      return { printed: line.printed, note: line.text, amount: line.amount, category: line.category!, ...(chosen === null ? {} : { choices: chosen }), ...(payee === null ? {} : { payee }) }
    }),
    receiptWords.difference,
  )
  writeReceiptSplit(unit, records, split)
  return { split, notes: notesOf([...drafted.notes.map(readNoteText), ...placeNotes(split, book, paid)], read, split, book) }
}

/** A check on the read that failed, or a part it could not make out, as the card says it. */
function readNoteText(note: ReceiptNote): string {
  switch (note.kind) {
    case 'merchant-oib':
      return receiptWords.merchantOib
    case 'buyer-oib':
      return receiptWords.buyerOib
    case 'no-total':
      return receiptWords.noTotal
    case 'no-date':
      return receiptWords.noDate
    case 'no-amount':
      return receiptWords.noAmount(note.line)
    case 'discount-above-zero':
      return receiptWords.discountAboveZero(note.line)
    case 'line-off':
      return receiptWords.lineOff(note.line, note.worked, note.printed)
    case 'qr-total':
      return receiptWords.qrTotal(note.total)
    case 'lines-off':
      return receiptWords.linesOff(note.lines, note.total)
    case 'vat-off':
      return receiptWords.vatOff(note.table, note.total)
    case 'time-unread':
      return receiptWords.timeUnread(note.read)
    case 'qr-issued':
      return receiptWords.qrIssued(note.issuedOn, note.issuedTime)
    case 'unreadable':
      return receiptWords.unreadable(note.part)
  }
}
