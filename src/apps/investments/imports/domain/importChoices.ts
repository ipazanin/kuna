import { accountSources, sourcesRefusal } from './accountIntake'
import type { PeriodsChangeRefusal } from '../../../../shared/app/accountSource'
import { NO_ANSWERS, workbookDryRun } from './importDryRun'
import type { LookAlikeAnswer, SpinOffAnswer, WorkbookAnswers, WorkbookDryRun, WorkbookRows } from './importDryRun'
import type { AccountQuestion, InstrumentQuestion, SpinOffQuestion, SplitQuestion, SplitRatio } from './importQuestions'
import { isCostShare } from '../../workbook/domain/spinOff'
import { costShareFromCloses, proposedCostShare } from './spinOffCostShare'
import type { WorkbookRow } from './portfolioWorkbook'
import type { RecordNotes } from './recordNotes'
import { instrumentFaults, instrumentOfTexts, instrumentTexts } from '../../holdings/domain/instrumentDraft'
import type { InstrumentFaults, InstrumentTexts } from '../../holdings/domain/instrumentDraft'
import type { CloseRow } from '../../prices/domain/pricesFile'
import type { RateBook } from '../../../../shared/money/rateBook'
import type { Instrument } from '../../workbook/domain/instrument'
import { firstUnfiledDay } from '../../tax/domain/taxDeadlines'
import { BY_HAND_SOURCES } from '../../workbook/domain/investmentAccount'
import type { InvestmentAccount, InvestmentPeriod } from '../../workbook/domain/investmentAccount'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { INSTRUMENT_RECORDS, INVESTMENT_ACCOUNT_RECORDS } from '../../workbook/domain/investmentKinds'
import { daysBetween, parseCivilDate, today } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { decimalOfText, decimalShown, roundedDecimal, scaledDecimal, timesDecimal, typedDecimal } from '../../../../shared/money/decimal'
import type { Decimal } from '../../../../shared/money/decimal'
import { recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { fold } from '../../../../shared/text/fold'

/** A new account by its name and, for a mailed report, the start day as typed, or one Kuna has. */
export type AccountChoice = { readonly kind: 'new'; readonly name: string; readonly startsOn?: string } | { readonly kind: 'existing'; readonly account: RecordId }

export type InstrumentChoice = { readonly kind: 'new'; readonly texts: InstrumentTexts } | { readonly kind: 'existing'; readonly instrument: RecordId }

export interface SplitTexts {
  readonly newUnits: string
  readonly oldUnits: string
}

export interface SpinOffTexts {
  readonly parent: RecordId | null
  /** In percent as typed, or null to take the share proposed. */
  readonly costShare: string | null
}

/** What the person changed on the steps, each by its question. Every question not here takes its default. */
export interface ImportChoices {
  /** By the workbook's Account text. */
  readonly accounts: Readonly<Record<string, AccountChoice>>
  /** By the instrument's identity in the workbook. */
  readonly instruments: Readonly<Record<string, InstrumentChoice>>
  /** By the key of the split's entry. */
  readonly splits: Readonly<Record<string, SplitTexts>>
  readonly spinOffs: Readonly<Record<string, SpinOffTexts>>
  /** What to do with a row a report's recipe asks about, by its key. A row not here is held back. */
  readonly asked: Readonly<Record<string, AskedChoice>>
  /** Whether a row that looks like a record Kuna has is that record, by the key of its entry. A row not here waits. */
  readonly lookAlikes: Readonly<Record<string, LookAlikeAnswer>>
}

export type AskedChoice = 'hold' | 'leave-out'

export const NO_CHOICES: ImportChoices = { accounts: {}, instruments: {}, splits: {}, spinOffs: {}, asked: {}, lookAlikes: {} }

/** A new random id for each key, the same one every time it is asked for that key. */
export type NewIds = (key: string) => string

export interface AccountStep {
  readonly question: AccountQuestion
  readonly choice: AccountChoice
  /** A new account's name is blank. */
  readonly nameMissing: boolean
  /** The accounts it may go to: for a mailed report those the mail fills, else every account. */
  readonly offered: readonly InvestmentAccount[]
  /** The start day a new account of a mailed report takes, as typed or proposed. Null for a file or an upload, whose new accounts come in by hand. */
  readonly startsOn: string | null
  /** Why that start day cannot be kept: it is no day, or it reaches into a filed tax year. */
  readonly startFault: { readonly kind: 'missing' } | { readonly kind: 'refused'; readonly refusal: PeriodsChangeRefusal } | null
}

/**
 * Whether the accounts step asks the person: an account Kuna does not know, or one it knows whose answer is a new account, as
 * when the known account is not one a mailed report may go to. The rows then never go to a new account unseen.
 */
export function asksAboutAccount(step: Pick<AccountStep, 'question' | 'choice'>): boolean {
  return step.question.known === null || step.choice.kind === 'new'
}

/** Why the holdings step asks about a holding: none in Kuna fits, or one matches by symbol alone. */
export type InstrumentAsked = 'none-fits' | 'symbol-only'

/**
 * Why the holdings step asks the person about a holding, or null when it does not: an earlier import of its rows wrote to
 * one Kuna has, or a holding in Kuna has the rows' ISIN, which no other holding may share. The rows never go to a holding
 * matched by symbol alone unseen.
 */
export function instrumentAsked(question: InstrumentQuestion, book: InvestmentBook): InstrumentAsked | null {
  if (question.known !== null && book.instruments.some((instrument) => instrument.id === question.known)) return null
  if (question.offer === null) return 'none-fits'
  return question.proposal.isin !== null && question.offer.isin === question.proposal.isin ? null : 'symbol-only'
}

/** What a review asks the person before its rows can go in, each list empty when nothing of its kind is asked. */
export interface ReviewQuestions {
  readonly accounts: readonly AccountStep[]
  readonly instruments: readonly InstrumentStep[]
  /** Splits no vendor lists near their day. */
  readonly splits: readonly SplitStep[]
  /** Spin-offs whose row does not answer them whole. */
  readonly spinOffs: readonly SpinOffStep[]
  /** Rows that look like a record Kuna has. */
  readonly lookAlikes: number
  /** A report's rows its recipe would not guess at. */
  readonly asked: number
}

/** What the review of a settled import asks about, which its dialog shows as steps, the chat refuses on and a sync waits for. */
export function reviewQuestions(settled: SettledImport, book: InvestmentBook): ReviewQuestions {
  return {
    accounts: settled.accounts.filter(asksAboutAccount),
    instruments: settled.instruments.filter(({ question }) => instrumentAsked(question, book) !== null),
    splits: settled.splits.filter((split) => split.listed === null),
    spinOffs: settled.spinOffs.filter((spinOff) => !spinOff.answeredByRow),
    lookAlikes: settled.dryRun.questions.lookAlikes.length,
    asked: settled.dryRun.report?.asked.length ?? 0,
  }
}

/** The accounts a mailed report's rows may go to: those the mail fills on some day, by where each one's rows come from. Null for a file or an upload, which may go to any. */
type MailAccounts = ReadonlyMap<RecordId, readonly InvestmentPeriod[]> | null

export interface InstrumentStep {
  readonly question: InstrumentQuestion
  readonly choice: InstrumentChoice
  /** What a new holding's fields lack, null for one Kuna has. */
  readonly faults: InstrumentFaults | null
}

/** A split a vendor lists, each figure as the vendor sent it. */
export interface ListedSplit {
  readonly date: string
  readonly newUnits: string
  readonly oldUnits: string
}

/** What the lookup has of a symbol's splits: nothing asked without a key, nothing yet while it asks, the splits the vendor lists or its failure. */
export type SplitsAnswer = { readonly kind: 'no-key' } | { readonly kind: 'pending' } | { readonly kind: 'splits'; readonly splits: readonly ListedSplit[] } | { readonly kind: 'failed' }

export type SplitsOf = (symbol: string) => SplitsAnswer

/** No lookup, as in a browser without the vendor's key. */
export const NO_SPLIT_LOOKUP: SplitsOf = () => ({ kind: 'no-key' })

/** The daily closes Kuna holds or looked up for an instrument, oldest first, which a spin-off's share is proposed from. */
export type ClosesOf = (instrument: Instrument) => readonly CloseRow[]

export const NO_CLOSES: ClosesOf = () => []

/** Why no listed split answers a split's question. */
export type UnlistedSplit = 'no-key' | 'pending' | 'failed' | 'none-near' | 'priced-by-hand'

export interface SplitStep {
  readonly question: SplitQuestion
  /** The symbol its splits are looked up under, null while its holding has no answer or is priced by hand. */
  readonly symbol: string | null
  /** The split the vendor lists near the row's day, which answers the question so it is not asked. */
  readonly listed: ListedSplit | null
  readonly unlisted: UnlistedSplit | null
  readonly texts: SplitTexts
  /** The ratio typed is not two whole numbers above zero. */
  readonly ratioMissing: boolean
}

/** Why a spin-off's cost share gives no answer: an unclear cell whose reading is not picked, or a share that is not above 0 and at most 100 percent. */
export type CostShareFault = 'reading-missing' | 'out-of-range'

/** What the row's own Spin-off from or Cost share cell gave that cannot be used. */
export type SpinOffRowFault = { readonly kind: 'parent-not-found'; readonly from: string } | { readonly kind: 'cost-share-unreadable'; readonly text: string }

export interface SpinOffStep {
  readonly question: SpinOffQuestion
  /** The holding received, once its question has an answer. */
  readonly received: RecordId | null
  readonly parent: RecordId | null
  readonly costShare: string
  /** The two percents an unclear Cost share cell can mean, as the field takes them: 0.8 is 0.8 and 80. Null when the cell is clear. */
  readonly costShareReadings: readonly [asPercent: string, asFraction: string] | null
  /** The fraction of the parent's cost proposed for the parent picked. */
  readonly proposed: Decimal | null
  /** The day of both closes the proposal comes from, or null when it is the units' worth over the cost held. */
  readonly proposedOn: CivilDate | null
  readonly parentMissing: boolean
  readonly costShareFault: CostShareFault | null
  readonly rowFault: SpinOffRowFault | null
  /** The row's own columns answer it whole, so it is not asked. */
  readonly answeredByRow: boolean
}

/** A split listed this many days either side of the row's day is the row's split, as a workbook may date it by its statement. */
const LISTED_SPLIT_DAYS = 7

/** The dry run with every answer the steps give, and each question with what answers it now. */
export interface SettledImport {
  readonly dryRun: WorkbookDryRun
  readonly accounts: readonly AccountStep[]
  readonly instruments: readonly InstrumentStep[]
  readonly splits: readonly SplitStep[]
  readonly spinOffs: readonly SpinOffStep[]
  /** The instruments a spin-off may come from: Kuna's and the new ones the steps name. */
  readonly parents: readonly Instrument[]
}

/** A split's ratio and a spin-off's cost share are proposed from what is held, which earlier answers change, so the run settles over a few passes. */
const MOST_PASSES = 6

const PERCENT = decimalOfText('100')!
/** The places of a percent a proposed cost share shows in its field. */
const SHOWN_PERCENT_PLACES = 2

/**
 * The dry run of the workbook's rows with the person's choices, and a default for every question they left: an account
 * an earlier import wrote to, else the account whose records a report's rows look like, else a new one named as proposed, a holding an earlier import wrote to or the one Kuna
 * offers, else a new one from the guess, a split at the ratio its vendor lists, else at its proposed ratio, and a
 * spin-off's parent and share as its row gives them, else the share as proposed for the parent picked. A row that looks
 * like a record Kuna has waits until the person answers it. Each pass answers what the previous pass asked, until the
 * answers stop changing.
 */
export function settledImport(
  reading: WorkbookRows,
  book: InvestmentBook,
  rates: RateBook,
  notes: RecordNotes,
  choices: ImportChoices,
  newIds: NewIds,
  splitsOf: SplitsOf = NO_SPLIT_LOOKUP,
  closesOf: ClosesOf = NO_CLOSES,
): SettledImport {
  const mail: MailAccounts = reading.report?.mailed === true ? accountSources(book) : null
  let dryRun = workbookDryRun(reading, { book, rates, notes, answers: NO_ANSWERS })
  let answered = answersOf(dryRun, book, choices, newIds, splitsOf, closesOf, mail)
  for (let pass = 0; pass < MOST_PASSES; pass += 1) {
    dryRun = workbookDryRun(reading, { book, rates, notes, answers: answered.answers })
    const next = answersOf(dryRun, book, choices, newIds, splitsOf, closesOf, mail)
    const settled = answersKey(next.answers) === answersKey(answered.answers)
    answered = next
    if (settled) break
  }
  return { dryRun, ...answered.steps }
}

interface Answered {
  readonly answers: WorkbookAnswers
  readonly steps: Omit<SettledImport, 'dryRun'>
}

/** A question's step on screen, and the answer it gives the dry run, null while it gives none. */
interface Answering<Step, Answer> {
  readonly step: Step
  readonly answer: Answer | null
}

function answersOf(dryRun: WorkbookDryRun, book: InvestmentBook, choices: ImportChoices, newIds: NewIds, splitsOf: SplitsOf, closesOf: ClosesOf, mail: MailAccounts): Answered {
  const { questions } = dryRun
  const accounts = questions.accounts.map((question) => accountStep(question, book, choices, newIds, mail))
  const instruments = instrumentSteps(questions.instruments, book, choices, newIds)
  const answeredInstruments = instruments.flatMap(({ step, answer }) => (answer === null ? [] : [[step.question.identity, answer] as const]))
  const parents = [...book.instruments, ...answeredInstruments.map(([, instrument]) => instrument).filter((instrument) => !book.instruments.some((held) => held.id === instrument.id))]
  const instrumentOf = new Map(answeredInstruments)
  const splits = questions.splits.map((question) => splitStep(question, instrumentOf.get(question.identity) ?? null, choices, splitsOf))
  const receivedOf = new Map(answeredInstruments.map(([identity, instrument]) => [identity, instrument.id]))
  const spinOffs = questions.spinOffs.map((question) => spinOffStep(question, receivedOf.get(question.identity) ?? null, dryRun, parents, choices, closesOf))

  const answered = <Step extends { readonly question: unknown }, Answer>(all: readonly Answering<Step, Answer>[], keyOf: (question: Step['question']) => string): Map<string, Answer> =>
    new Map(all.flatMap(({ step, answer }) => (answer === null ? [] : [[keyOf(step.question), answer] as const])))
  const steps = <Step, Answer>(all: readonly Answering<Step, Answer>[]): Step[] => all.map(({ step }) => step)
  return {
    answers: {
      accounts: answered(accounts, (question) => question.account),
      instruments: new Map(answeredInstruments),
      splits: answered(splits, (question) => question.key),
      spinOffs: answered(spinOffs, (question) => question.key),
      lookAlikes: new Map(Object.entries(choices.lookAlikes)),
    },
    steps: { accounts: steps(accounts), instruments: steps(instruments), splits: steps(splits), spinOffs: steps(spinOffs), parents },
  }
}

/** The start day proposed for a new account of a mailed report: its first row's day, but never in a tax year already filed. */
export function proposedStartDay(question: AccountQuestion, on: CivilDate): CivilDate {
  const firstOpen = firstUnfiledDay(on)
  return question.firstDay < firstOpen ? firstOpen : question.firstDay
}

function accountStep(question: AccountQuestion, book: InvestmentBook, choices: ImportChoices, newIds: NewIds, mail: MailAccounts): Answering<AccountStep, InvestmentAccount> {
  const chosen = choices.accounts[question.account]
  const offered = mail === null ? book.accounts : book.accounts.filter((account) => mail.get(account.id)?.some((period) => period.source === 'mail') === true)
  const existing = (id: RecordId | null | undefined): InvestmentAccount | undefined => offered.find((account) => account.id === id)
  const choice: AccountChoice =
    chosen?.kind === 'new' || (chosen?.kind === 'existing' && existing(chosen.account) !== undefined)
      ? chosen
      : existing(question.known) !== undefined
        ? { kind: 'existing', account: question.known! }
        : existing(question.likely?.account) !== undefined
          ? { kind: 'existing', account: question.likely!.account }
          : { kind: 'new', name: question.proposedName }
  if (choice.kind === 'existing') {
    return { step: { question, choice, nameMissing: false, offered, startsOn: null, startFault: null }, answer: existing(choice.account)! }
  }
  const name = choice.name.trim()
  const id = recordIdOf(INVESTMENT_ACCOUNT_RECORDS, newIds(`account:${question.account}`))
  const on = today()
  const startsOn = mail === null ? null : (choice.startsOn ?? proposedStartDay(question, on))
  const day = startsOn === null ? null : parseCivilDate(startsOn)
  const sources: readonly InvestmentPeriod[] | null = mail === null ? BY_HAND_SOURCES : day === null ? null : [{ source: 'mail', from: day }]
  const refusal = sources === null ? null : sourcesRefusal(id, BY_HAND_SOURCES, sources, { kept: [], back: [] }, firstUnfiledDay(on))
  const startFault = startsOn === null ? null : sources === null ? { kind: 'missing' as const } : refusal === null ? null : { kind: 'refused' as const, refusal }
  return {
    step: { question, choice, nameMissing: name === '', offered, startsOn, startFault },
    answer: name === '' || sources === null || startFault !== null ? null : { id, name, note: '', sources },
  }
}

/** Each holding as chosen, a new one checked against Kuna's and the other new ones, so two cannot share an ISIN. */
function instrumentSteps(questions: readonly InstrumentQuestion[], book: InvestmentBook, choices: ImportChoices, newIds: NewIds): Answering<InstrumentStep, Instrument>[] {
  const chosen = questions.map((question) => ({ question, choice: instrumentChoiceOf(question, book, choices), id: recordIdOf(INSTRUMENT_RECORDS, newIds(`instrument:${question.identity}`)) }))
  const fresh = chosen.flatMap(({ question, choice, id }) => (choice.kind === 'new' ? (instrumentOfTexts(choice.texts, book.instruments, id, question.proposal) ?? []) : []))
  return chosen.map(({ question, choice, id }) => {
    if (choice.kind === 'existing') {
      return { step: { question, choice, faults: null }, answer: book.instruments.find((instrument) => instrument.id === choice.instrument) ?? null }
    }
    const others = [...book.instruments, ...fresh.filter((other) => other.id !== id)]
    return { step: { question, choice, faults: instrumentFaults(choice.texts, others) }, answer: instrumentOfTexts(choice.texts, others, id, question.proposal) }
  })
}

function instrumentChoiceOf(question: InstrumentQuestion, book: InvestmentBook, choices: ImportChoices): InstrumentChoice {
  const chosen = choices.instruments[question.identity]
  const held = (id: RecordId | null | undefined): boolean => book.instruments.some((instrument) => instrument.id === id)
  if (chosen !== undefined && (chosen.kind === 'new' || held(chosen.instrument))) return chosen
  if (held(question.known)) return { kind: 'existing', instrument: question.known! }
  if (question.offer !== null) return { kind: 'existing', instrument: question.offer.id }
  return { kind: 'new', texts: instrumentTexts(question.proposal) }
}

const WHOLE = /^\d+$/

/** A ratio the person typed wins, then the split the vendor lists near the row's day, then the proposal from what was held. */
function splitStep(question: SplitQuestion, instrument: Instrument | null, choices: ImportChoices, splitsOf: SplitsOf): Answering<SplitStep, SplitRatio> {
  const symbol = instrument === null || instrument.prices === 'manual' || instrument.sourceSymbol === '' ? null : instrument.sourceSymbol
  const lookedUp: SplitsAnswer | null = symbol === null ? null : splitsOf(symbol)
  const listed =
    lookedUp?.kind === 'splits'
      ? (lookedUp.splits.find((split) => {
          const day = parseCivilDate(split.date)
          return day !== null && Math.abs(daysBetween(question.date, day)) <= LISTED_SPLIT_DAYS
        }) ?? null)
      : null
  const unlisted: UnlistedSplit | null =
    listed !== null ? null : lookedUp === null ? (instrument === null ? null : 'priced-by-hand') : lookedUp.kind === 'splits' ? 'none-near' : lookedUp.kind === 'failed' ? 'failed' : lookedUp.kind
  const proposal = question.proposal
  const texts =
    choices.splits[question.key] ??
    (listed !== null
      ? { newUnits: listed.newUnits, oldUnits: listed.oldUnits }
      : proposal === null
        ? { newUnits: '', oldUnits: '' }
        : { newUnits: String(proposal.newUnits), oldUnits: String(proposal.oldUnits) })
  const [newUnits, oldUnits] = [texts.newUnits.trim(), texts.oldUnits.trim()]
  const ratio = WHOLE.test(newUnits) && WHOLE.test(oldUnits) && Number(newUnits) > 0 && Number(oldUnits) > 0 ? { newUnits: Number(newUnits), oldUnits: Number(oldUnits) } : null
  return { step: { question, symbol, listed, unlisted, texts, ratioMissing: ratio === null }, answer: ratio }
}

/**
 * The parent and the share come from the row's Spin-off from and Cost share cells where they can be used, else from
 * the person. The share is typed in percent, as the transaction dialog takes it, and proposed for the parent picked:
 * by market value from both closes on the first trading day, else as the units' worth over the cost held. The field
 * shows the proposal to two places, and the answer keeps it exact until the person types over it. A row's cell that
 * could mean two things has no answer until the person picks a reading or types a share, whatever the proposal says.
 */
function spinOffStep(
  question: SpinOffQuestion,
  received: RecordId | null,
  dryRun: WorkbookDryRun,
  parents: readonly Instrument[],
  choices: ImportChoices,
  closesOf: ClosesOf,
): Answering<SpinOffStep, SpinOffAnswer> {
  const chosen = choices.spinOffs[question.key]
  const named =
    question.from === ''
      ? null
      : (parents.find((instrument) => instrument.id !== received && (instrument.isin === question.from.toUpperCase() || fold(instrument.symbol) === fold(question.from))) ?? null)
  const chosenParent = chosen?.parent !== undefined && chosen.parent !== null && chosen.parent !== received && parents.some((instrument) => instrument.id === chosen.parent) ? chosen.parent : null
  const parent = chosenParent ?? named?.id ?? null
  const parentInstrument = parents.find((instrument) => instrument.id === parent)
  const receivedInstrument = parents.find((instrument) => instrument.id === received)
  const fromCloses =
    parent === null || parentInstrument === undefined || receivedInstrument === undefined || parentInstrument.currency !== receivedInstrument.currency
      ? null
      : costShareFromCloses(dryRun.planned, parent, question, closesOf(parentInstrument), closesOf(receivedInstrument))
  const proposed = fromCloses?.share ?? (parent === null ? null : proposedCostShare(dryRun.planned, parent, question))
  const typed = chosen?.costShare ?? null
  const fromRow = question.costShare
  const unclear = question.costShareUnclear
  const costShareReadings: SpinOffStep['costShareReadings'] = unclear === null ? null : [decimalShown(unclear), decimalShown(timesDecimal(unclear, PERCENT))]
  const shownProposal = unclear === null && proposed !== null ? roundedDecimal(timesDecimal(proposed, PERCENT), SHOWN_PERCENT_PLACES) : null
  const costShare = typed ?? decimalShown(fromRow !== null ? timesDecimal(fromRow, PERCENT) : shownProposal)
  const percent = typed === null ? null : typedDecimal(typed)
  const typedFraction = percent === null ? null : scaledDecimal(percent, 1n, 100n)
  const fraction = typed === null ? (unclear === null ? (fromRow ?? proposed) : null) : typedFraction !== null && isCostShare(typedFraction) ? typedFraction : null
  const rowFault: SpinOffRowFault | null =
    question.from !== '' && named === null
      ? { kind: 'parent-not-found', from: question.from }
      : question.costShareText !== '' && fromRow === null && unclear === null
        ? { kind: 'cost-share-unreadable', text: question.costShareText }
        : null
  return {
    step: {
      question,
      received,
      parent,
      costShare,
      costShareReadings,
      proposed,
      proposedOn: fromCloses?.day ?? null,
      parentMissing: parent === null,
      costShareFault: fraction === null ? (unclear !== null && typed === null ? 'reading-missing' : 'out-of-range') : null,
      rowFault,
      answeredByRow: named !== null && fromRow !== null,
    },
    answer: parent === null || fraction === null ? null : { parent, costShare: fraction },
  }
}

/** Names each of the file's accounts as Kuna has it or will, else by its broker and Account text. */
export function accountNamer(settled: SettledImport, accounts: readonly InvestmentAccount[]): (row: WorkbookRow) => string {
  const names = new Map(
    settled.accounts.map(({ question, choice }) => [question.account, choice.kind === 'new' ? choice.name : (accounts.find((account) => account.id === choice.account)?.name ?? question.account)]),
  )
  return (row) => names.get(row.account) || [row.broker, row.account].filter((part) => part !== '').join(' ')
}

/** The answers as text that two passes with the same answers give alike. */
function answersKey(answers: WorkbookAnswers): string {
  return JSON.stringify(Object.fromEntries(Object.entries(answers).map(([part, map]) => [part, [...(map as ReadonlyMap<string, unknown>)]])), (_key, value: unknown) =>
    typeof value === 'bigint' ? value.toString() : value,
  )
}
