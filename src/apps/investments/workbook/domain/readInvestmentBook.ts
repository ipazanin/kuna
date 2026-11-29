import type { CashMovement } from './cashMovement'
import type { CheckSetting } from './checkSetting'
import type { Exchange } from './exchange'
import type { FundMixLine } from './fundMix'
import type { HandPrice } from './handPrice'
import type { Income } from './income'
import type { Instrument } from './instrument'
import type { InvestmentAccount } from './investmentAccount'
import type { MailReader } from './mailReader'
import type { InvestmentBook } from './investmentBook'
import { HUNDRED_PERCENT, groupField } from './investmentFields'
import {
  CASH_MOVEMENT_RECORDS,
  CHECK_RECORDS,
  EXCHANGE_RECORDS,
  FUND_MIX_RECORDS,
  INCOME_RECORDS,
  INSTRUMENT_RECORDS,
  INVESTMENT_ACCOUNT_RECORDS,
  MAIL_READER_RECORDS,
  PRICE_RECORDS,
  SETTING_RECORDS,
  SPIN_OFF_RECORDS,
  SPLIT_RECORDS,
  TARGET_RECORDS,
  TRADE_RECORDS,
  TRANSFER_RECORDS,
} from './investmentKinds'
import type { SpinOff } from './spinOff'
import type { Split } from './split'
import type { Target } from './target'
import type { Trade } from './trade'
import type { Transfer } from './transfer'
import { words } from './words'
import { EURO } from '../../../../shared/money/currencyCode'
import { DECIMAL_ZERO, addDecimal } from '../../../../shared/money/decimal'
import type { Decimal } from '../../../../shared/money/decimal'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordKind, RecordNoun } from '../../../../shared/storage/domain/recordKind'
import { readEach } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordProblem, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { readSettingRows } from '../../../../shared/storage/domain/settingRows'
import { words as recordWords } from '../../../../shared/storage/domain/words'
import type { SettingChecks, SettingRow } from '../../../../shared/storage/domain/settingRows'
import { sharedKeys } from '../../../../shared/storage/domain/sharedKeys'

/** What the Investments file holds of each kind. */
export interface InvestmentsRecords {
  readonly accounts: RecordsRead<InvestmentAccount>
  readonly instruments: RecordsRead<Instrument>
  readonly trades: RecordsRead<Trade>
  readonly income: RecordsRead<Income>
  readonly cashMovements: RecordsRead<CashMovement>
  readonly exchanges: RecordsRead<Exchange>
  readonly transfers: RecordsRead<Transfer>
  readonly splits: RecordsRead<Split>
  readonly spinOffs: RecordsRead<SpinOff>
  readonly prices: RecordsRead<HandPrice>
  readonly fundMixes: RecordsRead<FundMixLine>
  readonly targets: RecordsRead<Target>
  readonly checks: RecordsRead<CheckSetting>
  readonly mailReaders: RecordsRead<MailReader>
  readonly settings: RecordsRead<SettingRow>
}

/** The kind each part of the records holds. */
export const INVESTMENT_PARTS: {
  readonly [Part in keyof InvestmentsRecords]: RecordKind<InvestmentsRecords[Part]['records'][number]['record'], InvestmentsRecords[Part]['refused'][number]['reason']>
} = {
  accounts: INVESTMENT_ACCOUNT_RECORDS,
  instruments: INSTRUMENT_RECORDS,
  trades: TRADE_RECORDS,
  income: INCOME_RECORDS,
  cashMovements: CASH_MOVEMENT_RECORDS,
  exchanges: EXCHANGE_RECORDS,
  transfers: TRANSFER_RECORDS,
  splits: SPLIT_RECORDS,
  spinOffs: SPIN_OFF_RECORDS,
  prices: PRICE_RECORDS,
  fundMixes: FUND_MIX_RECORDS,
  targets: TARGET_RECORDS,
  checks: CHECK_RECORDS,
  mailReaders: MAIL_READER_RECORDS,
  settings: SETTING_RECORDS,
}

/** The records of every Investments kind, as `of` gives each kind. */
export function investmentsRecordsOf(of: <R, P>(kind: RecordKind<R, P>) => RecordsRead<R, P>): InvestmentsRecords {
  return {
    accounts: of(INVESTMENT_PARTS.accounts),
    instruments: of(INVESTMENT_PARTS.instruments),
    trades: of(INVESTMENT_PARTS.trades),
    income: of(INVESTMENT_PARTS.income),
    cashMovements: of(INVESTMENT_PARTS.cashMovements),
    exchanges: of(INVESTMENT_PARTS.exchanges),
    transfers: of(INVESTMENT_PARTS.transfers),
    splits: of(INVESTMENT_PARTS.splits),
    spinOffs: of(INVESTMENT_PARTS.spinOffs),
    prices: of(INVESTMENT_PARTS.prices),
    fundMixes: of(INVESTMENT_PARTS.fundMixes),
    targets: of(INVESTMENT_PARTS.targets),
    checks: of(INVESTMENT_PARTS.checks),
    mailReaders: of(INVESTMENT_PARTS.mailReaders),
    settings: of(INVESTMENT_PARTS.settings),
  }
}

/** Which records of each kind count, and why the rest do not or are doubted. */
export type InvestmentReadings = { readonly [Part in keyof InvestmentsRecords]: Reading<InvestmentsRecords[Part]['records'][number]['record']> }

/** A record problem with the kind of the record it is about, by its name and by what a sentence calls it. */
export interface InvestmentProblem extends RecordProblem {
  readonly kind: string
  readonly noun: RecordNoun
}

export interface InvestmentBookReading {
  /** The records that count, which the figures are worked out from. */
  readonly book: InvestmentBook
  readonly readings: InvestmentReadings
  /** Every kind's problems, in the order of the kinds. */
  readonly problems: readonly InvestmentProblem[]
}

/**
 * Reads the Investments file with the rules across records. Every reference names a record of the right kind that
 * counts, and no two instruments share an ISIN. A trade is in its instrument's quote currency, so its rate is filled
 * exactly when that currency is not the euro, and only a bond quoted in percent has accrued interest. A spin-off's
 * received instrument quotes in its parent's currency, and an instrument has one hand price a day. The lines of a fund's
 * mix add up to 100% with each group once, and so do the targets of each mix. A check is changed by one record at most, and a recipe's mail is read by one reader.
 * A setting counts when `settingChecks` knows its key and its check passes the value, and a key of `retiredSettings` reads silently.
 * Whether a sale or a transfer is within what its account holds waits for the lots, so the write rules refuse it and the
 * figures leave it out.
 */
export function readInvestmentBook(records: InvestmentsRecords, settingChecks: SettingChecks, retiredSettings: ReadonlySet<string>): InvestmentBookReading {
  const accountReading = readEach(records.accounts, () => [])
  const accountIds = new Set(accountReading.facts.map((account) => account.id))
  const accountReasons = (field: string, account: RecordId): string[] => (accountIds.has(account) ? [] : [words.noAccount(field)])

  const isinsShared = sharedKeys(
    records.instruments.records.filter((stored) => stored.record.isin !== null),
    (stored) => stored.record.isin!,
  )
  const instrumentReading = readEach(records.instruments, ({ record }) => (record.isin !== null && isinsShared.has(record.isin) ? [words.isinShared(record.isin)] : []))
  const instruments = new Map(instrumentReading.facts.map((instrument) => [instrument.id, instrument]))
  const instrumentReasons = (field: string, instrument: RecordId): string[] => (instruments.has(instrument) ? [] : [words.noInstrument(field)])

  const trades = readEach(records.trades, ({ record: trade }) => {
    const instrument = instruments.get(trade.instrument)
    if (instrument === undefined) return [...accountReasons('account', trade.account), words.noInstrument('instrument')]
    const reasons = accountReasons('account', trade.account)
    if (instrument.currency === EURO && trade.rate !== null) reasons.push(words.rateForEuroInstrument(instrument.name))
    if (instrument.currency !== EURO && trade.rate === null) reasons.push(words.noRateForInstrument(instrument.name, instrument.currency))
    if (trade.accrued !== null && instrument.quoted.kind !== 'percent') reasons.push(words.accruedNotBond(instrument.name))
    return reasons
  })

  const income = readEach(records.income, ({ record: payment }) => [
    ...accountReasons('account', payment.account),
    ...(payment.instrument === null ? [] : instrumentReasons('instrument', payment.instrument)),
  ])
  const cashMovements = readEach(records.cashMovements, ({ record: movement }) => accountReasons('account', movement.account))
  const exchanges = readEach(records.exchanges, ({ record: exchange }) => accountReasons('account', exchange.account))
  const transfers = readEach(records.transfers, ({ record: transfer }) => [
    ...accountReasons('from', transfer.from),
    ...accountReasons('to', transfer.to),
    ...(transfer.moved.kind === 'units' ? instrumentReasons('instrument', transfer.moved.instrument) : []),
  ])
  const splits = readEach(records.splits, ({ record: split }) => instrumentReasons('instrument', split.instrument))
  const spinOffs = readEach(records.spinOffs, ({ record: spinOff }) => {
    const parent = instruments.get(spinOff.instrument)
    const received = instruments.get(spinOff.received)
    if (parent === undefined || received === undefined) return [...instrumentReasons('instrument', spinOff.instrument), ...instrumentReasons('received', spinOff.received)]
    return received.currency === parent.currency ? [] : [words.receivedInOtherCurrency(received.name, received.currency, parent.currency)]
  })
  const pricesSharingDay = sharedKeys(records.prices.records, (stored) => `${stored.record.instrument} ${stored.record.date}`)
  const prices = readEach(records.prices, ({ record: price }) => {
    const instrument = instruments.get(price.instrument)
    if (instrument === undefined) return [words.noInstrument('instrument')]
    return pricesSharingDay.has(`${price.instrument} ${price.date}`) ? [words.priceSharesDay(instrument.name, price.date)] : []
  })

  const fundMixKey = (line: FundMixLine): string => `${line.instrument} ${line.slice.mix}`
  const fundMixGroupsShared = sharedKeys(records.fundMixes.records, ({ record }) => `${fundMixKey(record)} ${record.slice.group}`)
  const fundMixSums = sumsBy(
    records.fundMixes.records,
    ({ record }) => fundMixKey(record),
    ({ record }) => record.percent,
  )
  const fundMixes = readEach(records.fundMixes, ({ record: line }) => {
    const instrument = instruments.get(line.instrument)
    if (instrument === undefined) return [words.noInstrument('instrument')]
    const sum = fundMixSums.get(fundMixKey(line))!
    return [
      ...(fundMixGroupsShared.has(`${fundMixKey(line)} ${line.slice.group}`) ? [words.fundMixGroupShared(instrument.name, line.slice.group)] : []),
      ...(sum === HUNDRED_PERCENT ? [] : [words.fundMixNotWhole(instrument.name, line.slice.mix, sum)]),
    ]
  })

  const targetGroupsShared = sharedKeys(records.targets.records, ({ record }) => `${record.slice.mix} ${record.slice.group}`)
  const targetSums = sumsBy(
    records.targets.records,
    ({ record }) => record.slice.mix,
    ({ record }) => record.percent,
  )
  const targets = readEach(records.targets, ({ record: { slice } }) => {
    const sum = targetSums.get(slice.mix)!
    return [
      ...(slice.mix === 'account' ? accountReasons('group', slice.group) : []),
      ...(targetGroupsShared.has(`${slice.mix} ${slice.group}`) ? [words.targetGroupShared(groupField(slice))] : []),
      ...(sum === HUNDRED_PERCENT ? [] : [words.targetsNotWhole(slice.mix, sum)]),
    ]
  })

  const checksShared = sharedKeys(records.checks.records, ({ record }) => record.check)
  const checks = readEach(records.checks, ({ record: setting }) => (checksShared.has(setting.check) ? [words.checkShared(setting.check)] : []))

  const readersShared = sharedKeys(records.mailReaders.records, ({ record }) => record.recipe)
  const mailReaders = readEach(records.mailReaders, ({ record: reader }) => (readersShared.has(reader.recipe) ? [words.mailReaderShared(reader.recipe)] : []))

  const settings = readSettingRows(records.settings, settingChecks, retiredSettings, recordWords.settingUnknown)

  const readings: InvestmentReadings = {
    accounts: accountReading,
    instruments: instrumentReading,
    trades,
    income,
    cashMovements,
    exchanges,
    transfers,
    splits,
    spinOffs,
    prices,
    fundMixes,
    targets,
    checks,
    mailReaders,
    settings,
  }
  return {
    book: {
      accounts: accountReading.facts,
      instruments: instrumentReading.facts,
      trades: trades.facts,
      income: income.facts,
      cashMovements: cashMovements.facts,
      exchanges: exchanges.facts,
      transfers: transfers.facts,
      splits: splits.facts,
      spinOffs: spinOffs.facts,
      prices: prices.facts,
      fundMixes: fundMixes.facts,
      targets: targets.facts,
      checks: checks.facts,
      mailReaders: mailReaders.facts,
      settings: settings.facts,
    },
    readings,
    problems: (Object.keys(INVESTMENT_PARTS) as (keyof InvestmentsRecords)[]).flatMap((part) =>
      readings[part].problems.map((problem) => ({ kind: INVESTMENT_PARTS[part].name, noun: INVESTMENT_PARTS[part].noun, ...problem })),
    ),
  }
}

/** The sum of each key's amounts. */
function sumsBy<Item>(items: readonly Item[], keyOf: (item: Item) => string, amountOf: (item: Item) => Decimal): ReadonlyMap<string, Decimal> {
  const sums = new Map<string, Decimal>()
  for (const item of items) {
    sums.set(keyOf(item), addDecimal(sums.get(keyOf(item)) ?? DECIMAL_ZERO, amountOf(item)))
  }
  return sums
}
