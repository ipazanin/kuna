import { periodsText } from '../../../shared/app/accountSource'
import { ACCOUNT_ROUTE } from '../accounts/presentation/accountLinks'
import { HOLDING_ROUTE } from '../holdings/presentation/holdingLinks'
import { TRANSACTION_ROUTE } from '../transactions/presentation/transactionPages'
import { accountSources } from '../imports/domain/accountIntake'
import { BY_HAND_SOURCES } from '../workbook/domain/investmentAccount'
import type { WorkbookRows } from '../imports/domain/importDryRun'
import type { RecordNotes } from '../imports/domain/recordNotes'
import { askedColumns } from '../imports/presentation/askedColumns'
import { waitingRows } from '../mail/domain/waitingRows'
import type { WaitingRow } from '../mail/domain/waitingRows'
import type { PricesFile } from '../prices/domain/pricesFile'
import type { PortfolioSources } from '../holdings/domain/holding'
import { fixedByAListing } from '../holdings/domain/priceGaps'
import type { PriceGap, PriceGapReason, PriceGapState } from '../holdings/domain/priceGaps'
import { portfolioFigures } from '../holdings/domain/portfolioFigures'
import type { LastDay } from '../holdings/domain/portfolioFigures'
import { incomeByYear } from '../income/domain/incomeHistory'
import { recordsOn } from '../performance/domain/portfolioPerformance'
import { foreignIncomeYear } from '../tax/domain/foreignIncome'
import type { IncomeTax } from '../tax/domain/foreignIncome'
import { SURTAX_CITIES_2023 } from '../tax/domain/surtaxRates2023'
import { capitalGainsYear, taxYearsOf } from '../tax/domain/taxYear'
import { placeSpellings, surtaxCityChoices } from '../tax/presentation/surtaxCityChoices'
import type { CashMovement } from '../workbook/domain/cashMovement'
import type { CheckSetting } from '../workbook/domain/checkSetting'
import type { Exchange } from '../workbook/domain/exchange'
import type { FundMixLine } from '../workbook/domain/fundMix'
import type { HandPrice } from '../workbook/domain/handPrice'
import type { Income } from '../workbook/domain/income'
import type { Instrument, Quoting } from '../workbook/domain/instrument'
import type { InvestmentAccount } from '../workbook/domain/investmentAccount'
import type { InvestmentBook } from '../workbook/domain/investmentBook'
import {
  CASH_MOVEMENT_RECORDS,
  CHECK_RECORDS,
  EXCHANGE_RECORDS,
  FUND_MIX_RECORDS,
  INCOME_RECORDS,
  INSTRUMENT_RECORDS,
  INVESTMENT_ACCOUNT_RECORDS,
  PRICE_RECORDS,
  SETTING_RECORDS,
  SPIN_OFF_RECORDS,
  SPLIT_RECORDS,
  TARGET_RECORDS,
  TRADE_RECORDS,
  TRANSFER_RECORDS,
} from '../workbook/domain/investmentKinds'
import type { MixGroup } from '../workbook/domain/mixGroup'
import type { SpinOff } from '../workbook/domain/spinOff'
import type { Split } from '../workbook/domain/split'
import type { Target } from '../workbook/domain/target'
import type { Trade } from '../workbook/domain/trade'
import type { Transfer } from '../workbook/domain/transfer'
import { outsideServicesKind } from '../../../shared/app/outsideServices'
import { readableKind } from '../../../shared/app/assistantReader'
import type { AppReader, ReportFigure } from '../../../shared/app/assistantReader'
import { parseCivilDate, yearOf } from '../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../shared/calendar/civilDate'
import { parseMonthKey, yearOfMonth } from '../../../shared/calendar/monthKey'
import { EURO } from '../../../shared/money/currencyCode'
import type { CurrencyCode } from '../../../shared/money/currencyCode'
import { DECIMAL_ZERO, decimalText } from '../../../shared/money/decimal'
import type { Decimal } from '../../../shared/money/decimal'
import type { Money } from '../../../shared/money/money'
import { nearestBasisPoints, pointsOfShare, writtenPercent } from '../../../shared/money/percent'
import type { Percent, Share } from '../../../shared/money/percent'
import type { FieldDocs } from '../../../shared/privacy/domain/exposure'
import type { SettingRow } from '../../../shared/storage/domain/settingRows'
import type { RecordKind } from '../../../shared/storage/domain/recordKind'
import { mailReaderServices, priceVendorServices } from './investmentsServices'
import type { MailReaderStanding, VendorStanding } from './investmentsServices'
import { words } from './words'

/** What the reader reads from, which `app.ts` hands in over the app's own store and prices, so this folder holds no store. */
export interface InvestmentsReading {
  status(): ReturnType<AppReader['status']>
  book(): InvestmentBook | null
  /** The book with its prices and rates, on today's day in Zagreb, or null while either is being read. */
  sources(): PortfolioSources | null
  /** Whether the owner told Kuna the file holds every buy, which the Tax screen waits for before it shows a figure. */
  taxShown(): boolean
  /** The rows of IBKR's report the last sync read from mail, or null before one did. */
  mailReport(): WorkbookRows | null
  /** The price vendors with what this browser holds for each, never a key. */
  vendors(): readonly VendorStanding[]
  /** The prices file as this browser last read or wrote it, or null before one. */
  prices(): PricesFile | null
  /** The IBKR mail reader, or null while the books hold none. */
  mailReader(): MailReaderStanding | null
  /** The held instruments whose price is missing, late or refused, as the prices notice lists them, or null while the books or prices are being read. */
  gaps(): readonly PriceGap[] | null
  /** The notes earlier imports wrote, in every language, which the tax reads stock lending, referral credits and dividends booked net from. */
  readonly importNotes: readonly RecordNotes[]
}

/** A place in Porezna's surtax table for 2023, which the chat looks up by name before it proposes the 2023 city. */
interface TablePlace {
  readonly id: string
  readonly code: string
  readonly name: string
  readonly spellings: readonly string[]
  readonly office: string
  readonly rate: Percent
}

const TABLE_PLACE: Pick<RecordKind<TablePlace>, 'name' | 'noun'> = {
  name: 'surtax-city-2023',
  noun: {
    en: { one: 'place in the 2023 surtax table', many: 'places in the 2023 surtax table', article: 'a' },
    hr: {
      one: 'mjesto iz tablice prireza za 2023.',
      of: 'mjesta iz tablice prireza za 2023.',
      few: 'mjesta iz tablice prireza za 2023.',
      other: 'mjesta iz tablice prireza za 2023.',
      gender: 'neuter',
    },
  },
}

const TABLE_PLACES: readonly TablePlace[] = surtaxCityChoices(SURTAX_CITIES_2023).map((choice) => ({
  id: choice.city.code,
  code: choice.city.code,
  name: choice.city.name,
  spellings: placeSpellings(choice),
  office: choice.city.office,
  rate: choice.city.rate,
}))

const TABLE_PLACE_FIELDS: FieldDocs<TablePlace> = {
  id: { exposure: 'never', meaning: 'The place.' },
  code: { exposure: 'plain', meaning: "Porezna's code of the place, which surtax_city_2023 holds." },
  name: { exposure: 'plain', meaning: 'The name as the table writes it.' },
  spellings: { exposure: 'plain', meaning: 'The ways a person writes the name, which a query matches.' },
  office: { exposure: 'plain', meaning: 'The Porezna office it is under, which tells two places of one name apart.' },
  rate: { exposure: 'plain', meaning: 'The yearly surtax rate for 2023.', read: (place) => `${writtenPercent(place.rate)}%` },
}

/** A row of the last mailed report that waits, as the chat reads it. */
interface ReadWaitingRow {
  readonly id: string
  readonly row: number
  readonly section: string
  readonly date: CivilDate | null
  readonly columns: string
  readonly bookable: boolean
}

const WAITING_ROW: Pick<RecordKind<ReadWaitingRow>, 'name' | 'noun'> = {
  name: 'waiting-report-row',
  noun: {
    en: { one: "waiting row of IBKR's report", many: "waiting rows of IBKR's report", article: 'a' },
    hr: {
      one: 'redak IBKR-ova izvješća koji čeka',
      of: 'retka IBKR-ova izvješća koji čeka',
      few: 'retka IBKR-ova izvješća koja čekaju',
      other: 'redaka IBKR-ova izvješća koji čekaju',
      gender: 'masculine',
    },
  },
}

const WAITING_ROW_FIELDS: FieldDocs<ReadWaitingRow> = {
  id: { exposure: 'never', meaning: 'The row.' },
  row: { exposure: 'plain', meaning: "Its number, which an add's askedRow takes." },
  section: { exposure: 'plain', meaning: 'The section of the report it is in.' },
  date: { exposure: 'plain', meaning: 'Its day, or null where Kuna reads none from it.' },
  columns: { exposure: 'free-text', meaning: 'The columns the section shows, as the file writes them and the card names the row.' },
  bookable: { exposure: 'plain', meaning: 'Whether an add can book it. A cancelled trade, or a changed row a record holds, only takes hold or leave-out.' },
}

function readWaitingRow({ number, question, start }: WaitingRow): ReadWaitingRow {
  return {
    id: `row-${number}`,
    row: number,
    section: question.section,
    date: question.dates['date'] ?? null,
    columns: askedColumns(question),
    bookable: start !== null,
  }
}

/** A held instrument whose price is missing, late or refused, as the chat reads it. */
interface ReadPriceGap {
  readonly id: string
  readonly instrument: string
  readonly state: PriceGapState
  readonly reason: PriceGapReason
  readonly closeDay: CivilDate | null
  readonly fixedByListing: boolean
}

const PRICE_GAP: Pick<RecordKind<ReadPriceGap>, 'name' | 'noun'> = {
  name: 'price-gap',
  noun: {
    en: { one: 'price gap', many: 'price gaps', article: 'a' },
    hr: { one: 'praznina u cijenama', of: 'praznine u cijenama', few: 'praznine u cijenama', other: 'praznina u cijenama', gender: 'feminine' },
  },
}

const PRICE_GAP_FIELDS: FieldDocs<ReadPriceGap> = {
  id: { exposure: 'never', meaning: 'The gap.' },
  instrument: { exposure: 'ref', to: INSTRUMENT_RECORDS.name, meaning: 'The held instrument.' },
  state: {
    exposure: 'plain',
    meaning: 'missing when the value leaves it out, stale when it is valued at a late close, refused when its close is current but the last fetch failed for a reason only the person can fix.',
  },
  reason: {
    exposure: 'plain',
    meaning:
      'Why: no-key, unknown-symbol, not-on-free-key, limit, refused, unreadable or message from the last fetch, by-hand for a price typed by hand, no-symbol for a vendor with no symbol at it, no-rate for a close with no ECB rate for its day, no-newer-close when the vendor answered with no newer close, or not-asked when no fetch asked since its close turned late.',
  },
  closeDay: { exposure: 'plain', meaning: 'The day of the close it is valued at, or null when the value counts none.' },
  fixedByListing: { exposure: 'plain', meaning: 'Whether another listing at a vendor fixes it, which change-price-listing proposes.' },
}

function readPriceGap(gap: PriceGap): ReadPriceGap {
  return { id: `gap-${gap.instrument.id}`, instrument: gap.instrument.id, state: gap.state, reason: gap.reason, closeDay: gap.close?.date ?? null, fixedByListing: fixedByAListing(gap) }
}

function decimalOrNull(value: Decimal | null): string | null {
  return value === null ? null : decimalText(value)
}

/** Units of the currency per euro, as the record keeps it. */
function rateIn(rate: Decimal | null, currency: string): string | null {
  return rate === null ? null : `${decimalText(rate)} ${currency} per EUR`
}

function quotingText(quoted: Quoting): string {
  switch (quoted.kind) {
    case 'unit':
      return 'per unit'
    case 'gram':
      return 'per gram, closes per troy ounce'
    case 'percent':
      return `in percent of the nominal, coupon ${decimalText(quoted.coupon)}% a year, matures ${quoted.maturity}`
  }
}

/** The import keys every imported kind holds, which name the rows it came from and which the chat never sees. */
const IMPORT_KEYS = { importKeys: { exposure: 'never', meaning: 'What names the imported rows it came from, one for each source.' } } as const

/** The fields of every kind, which read an instrument's currency and an account's name from the book on screen. */
function fieldsOf(book: () => InvestmentBook | null) {
  const currencyOf = (instrument: string | null): string => book()?.instruments.find((candidate) => candidate.id === instrument)?.currency ?? EURO
  const accountName = (account: string): string => book()?.accounts.find((candidate) => candidate.id === account)?.name ?? ''
  const sliceText = (slice: MixGroup): string => `${slice.mix}: ${slice.mix === 'account' ? accountName(slice.group) : slice.group}`

  const account: FieldDocs<InvestmentAccount> = {
    id: { exposure: 'ref', to: INVESTMENT_ACCOUNT_RECORDS.name, meaning: 'The account at a broker.' },
    name: { exposure: 'plain', meaning: 'The name the owner gave it.' },
    note: { exposure: 'free-text', meaning: "The owner's note." },
    sources: {
      exposure: 'plain',
      meaning:
        "Where its rows come from, in order, each later one with the day it takes over, such as by-hand, mail 2026-03-01. A first with its own day takes no row before it. mail: IBKR's mailed report. provider-file: an IBKR report you upload. by-hand: typing, imports and the chat. A day each source fills takes no row from another.",
      read: (record) => {
        const current = book()
        return periodsText((current === null ? undefined : accountSources(current).get(record.id)) ?? record.sources ?? BY_HAND_SOURCES)
      },
    },
  }
  const instrument: FieldDocs<Instrument> = {
    id: { exposure: 'ref', to: INSTRUMENT_RECORDS.name, meaning: 'The instrument, a holding once any of it is held.' },
    name: { exposure: 'plain', meaning: 'Its name.' },
    type: { exposure: 'plain', meaning: 'share, fund, bond, gold, crypto, or null until typed.' },
    class: { exposure: 'plain', meaning: 'What it holds: stocks, bonds, money-market, crypto or gold.' },
    isin: { exposure: 'plain', meaning: "The security's ISIN, or null." },
    symbol: { exposure: 'plain', meaning: 'Its ticker.' },
    exchange: { exposure: 'plain', meaning: 'The market identifier code of its listing, such as XETR, or null.' },
    currency: { exposure: 'plain', meaning: 'Its quote currency, which its trades, hand prices and dividends are in.' },
    quoted: { exposure: 'plain', meaning: 'How its price reads.', read: (record) => quotingText(record.quoted) },
    prices: { exposure: 'plain', meaning: 'Where its daily closes come from: twelvedata, alphavantage, coinbase for a coin by its euro pair such as BTC-EUR, or manual for prices typed by hand.' },
    sourceSymbol: { exposure: 'plain', meaning: 'Its symbol at the price vendor.' },
    benchmark: { exposure: 'plain', meaning: 'Performance compares the portfolio with it.' },
    sector: { exposure: 'plain', meaning: 'A GICS sector typed by hand, or null.' },
    country: { exposure: 'plain', meaning: 'A country code or a region typed by hand, or null.' },
    ter: { exposure: 'plain', meaning: "A fund's yearly cost in percent, so 0.2 is 0.20% a year.", read: (record) => decimalOrNull(record.ter) },
    distribution: { exposure: 'plain', meaning: "A fund's dividends: accumulating or distributing, or null." },
    typedFactsOnly: {
      exposure: 'plain',
      meaning: 'Kuna asks no vendor for its type, sector, country, TER or dividends, so only the facts typed on it count. Its closes are still fetched.',
    },
    note: { exposure: 'free-text', meaning: "The owner's note." },
  }
  const trade: FieldDocs<Trade> = {
    id: { exposure: 'ref', to: TRADE_RECORDS.name, meaning: 'The trade.' },
    account: { exposure: 'ref', to: INVESTMENT_ACCOUNT_RECORDS.name, meaning: 'The account it was in.' },
    instrument: { exposure: 'ref', to: INSTRUMENT_RECORDS.name, meaning: 'What was bought or sold.' },
    side: { exposure: 'plain', meaning: 'buy or sell.' },
    date: { exposure: 'plain', meaning: 'The trade day.' },
    quantity: { exposure: 'plain', meaning: 'Units, grams or a bond nominal, above zero.', read: (record) => decimalText(record.quantity) },
    price: {
      exposure: 'plain',
      sign: 'zero-or-more',
      meaning: 'The price per unit in the quote currency, or in percent for a bond.',
      decimal: (record) => ({ amount: record.price, currency: currencyOf(record.instrument) }),
    },
    brokerWorth: {
      exposure: 'plain',
      sign: 'zero-or-more',
      meaning: 'What the broker booked for the units at the price, or null when it booked units × price to the cent, which the trade then moves.',
      decimal: (record) => (record.brokerWorth === undefined ? null : { amount: record.brokerWorth, currency: currencyOf(record.instrument) }),
    },
    fees: {
      exposure: 'plain',
      sign: 'either',
      meaning: 'The broker fees, or null when not entered.',
      decimal: (record) => (record.fees === null ? null : { amount: record.fees, currency: currencyOf(record.instrument) }),
    },
    rate: { exposure: 'plain', meaning: 'The rate the trade converts to euros at, or null for euros.', read: (record) => rateIn(record.rate, currencyOf(record.instrument)) },
    accrued: {
      exposure: 'plain',
      sign: 'either',
      meaning: "A bond's accrued interest paid or received, or null.",
      decimal: (record) => (record.accrued === null ? null : { amount: record.accrued, currency: currencyOf(record.instrument) }),
    },
    ...IMPORT_KEYS,
    note: { exposure: 'free-text', meaning: "The owner's note." },
    settles: {
      exposure: 'plain',
      meaning: "The settlement day a broker's report gave, or null when Kuna estimates it from the trade day. A sale's tax converts at HNB's rate of that day and counts in its year.",
      read: (record) => record.settles ?? null,
    },
  }
  const income: FieldDocs<Income> = {
    id: { exposure: 'ref', to: INCOME_RECORDS.name, meaning: 'The payment.' },
    account: { exposure: 'ref', to: INVESTMENT_ACCOUNT_RECORDS.name, meaning: 'The account it was paid into.' },
    kind: { exposure: 'plain', meaning: 'dividend, coupon, interest, lending, referral or other.' },
    instrument: { exposure: 'ref', to: INSTRUMENT_RECORDS.name, meaning: 'What paid it, which a dividend and a coupon name.' },
    date: { exposure: 'plain', meaning: 'The day it was paid.' },
    currency: { exposure: 'plain', meaning: 'Its currency.' },
    gross: { exposure: 'plain', sign: 'either', meaning: 'Before the tax withheld. Below zero for a reversal.', decimal: (record) => ({ amount: record.gross, currency: record.currency }) },
    withheld: { exposure: 'plain', sign: 'either', meaning: 'The tax withheld at source.', decimal: (record) => ({ amount: record.withheld, currency: record.currency }) },
    rate: { exposure: 'plain', meaning: 'The rate it converts to euros at, or null for euros.', read: (record) => rateIn(record.rate, record.currency) },
    ...IMPORT_KEYS,
    note: { exposure: 'free-text', meaning: "The owner's note, or the broker's words for an imported one." },
    dividend: {
      exposure: 'plain',
      meaning: "What a broker's report said of a dividend: ex-date, pay date, source country and type.",
      read: (record) => (record.dividend === undefined ? null : JSON.stringify(record.dividend)),
    },
  }
  const cashMovement: FieldDocs<CashMovement> = {
    id: { exposure: 'ref', to: CASH_MOVEMENT_RECORDS.name, meaning: 'The cash movement.' },
    account: { exposure: 'ref', to: INVESTMENT_ACCOUNT_RECORDS.name, meaning: 'The account.' },
    kind: { exposure: 'plain', meaning: 'deposit, withdrawal, fee or fee-refund.' },
    date: { exposure: 'plain', meaning: 'The day.' },
    currency: { exposure: 'plain', meaning: 'Its currency.' },
    amount: { exposure: 'plain', sign: 'zero-or-more', meaning: 'Above zero. The kind gives its direction.', decimal: (record) => ({ amount: record.amount, currency: record.currency }) },
    rate: { exposure: 'plain', meaning: 'The rate it converts to euros at, or null for euros.', read: (record) => rateIn(record.rate, record.currency) },
    ...IMPORT_KEYS,
    note: { exposure: 'free-text', meaning: "The owner's note." },
  }
  const exchange: FieldDocs<Exchange> = {
    id: { exposure: 'ref', to: EXCHANGE_RECORDS.name, meaning: 'The exchange.' },
    account: { exposure: 'ref', to: INVESTMENT_ACCOUNT_RECORDS.name, meaning: 'The account.' },
    date: { exposure: 'plain', meaning: 'The day.' },
    sold: { exposure: 'plain', sign: 'zero-or-more', meaning: 'What was sold, after fees.', decimal: (record) => ({ amount: record.sold, currency: record.soldCurrency }) },
    soldCurrency: { exposure: 'plain', meaning: 'The currency sold.' },
    bought: { exposure: 'plain', sign: 'zero-or-more', meaning: 'What was bought, after fees.', decimal: (record) => ({ amount: record.bought, currency: record.boughtCurrency }) },
    boughtCurrency: { exposure: 'plain', meaning: 'The currency bought.' },
    fees: {
      exposure: 'plain',
      sign: 'either',
      meaning: 'What the exchange charged, already inside the amounts, or null.',
      decimal: (record) => (record.fees === null ? null : { amount: record.fees.amount, currency: record.fees.currency }),
    },
    ...IMPORT_KEYS,
    note: { exposure: 'free-text', meaning: "The owner's note." },
  }
  const transfer: FieldDocs<Transfer> = {
    id: { exposure: 'ref', to: TRANSFER_RECORDS.name, meaning: 'The transfer.' },
    from: { exposure: 'ref', to: INVESTMENT_ACCOUNT_RECORDS.name, meaning: 'The account it left.' },
    to: { exposure: 'ref', to: INVESTMENT_ACCOUNT_RECORDS.name, meaning: 'The account it reached.' },
    date: { exposure: 'plain', meaning: 'The day.' },
    moved: {
      exposure: 'plain',
      meaning: 'Units of an instrument, by its name, or cash in a currency.',
      read: ({ moved }) =>
        moved.kind === 'units'
          ? `${decimalText(moved.quantity)} units of ${book()?.instruments.find((candidate) => candidate.id === moved.instrument)?.name ?? ''}`
          : `${decimalText(moved.amount)} ${moved.currency}`,
    },
    ...IMPORT_KEYS,
    note: { exposure: 'free-text', meaning: "The owner's note." },
  }
  const split: FieldDocs<Split> = {
    id: { exposure: 'ref', to: SPLIT_RECORDS.name, meaning: 'The split.' },
    instrument: { exposure: 'ref', to: INSTRUMENT_RECORDS.name, meaning: 'What split.' },
    date: { exposure: 'plain', meaning: 'The day.' },
    newUnits: { exposure: 'plain', meaning: 'The units after, for every oldUnits before.' },
    oldUnits: { exposure: 'plain', meaning: 'The units before.' },
    ...IMPORT_KEYS,
    note: { exposure: 'free-text', meaning: "The owner's note." },
  }
  const spinOff: FieldDocs<SpinOff> = {
    id: { exposure: 'ref', to: SPIN_OFF_RECORDS.name, meaning: 'The spin-off.' },
    instrument: { exposure: 'ref', to: INSTRUMENT_RECORDS.name, meaning: 'The parent held.' },
    received: { exposure: 'ref', to: INSTRUMENT_RECORDS.name, meaning: 'The instrument received.' },
    date: { exposure: 'plain', meaning: 'The day.' },
    quantity: { exposure: 'plain', meaning: 'The units received.', read: (record) => decimalText(record.quantity) },
    costShare: { exposure: 'plain', meaning: "The fraction of the parent's cost that moves to them, from 0 to 1.", read: (record) => decimalText(record.costShare) },
    ...IMPORT_KEYS,
    note: { exposure: 'free-text', meaning: "The owner's note." },
  }
  const price: FieldDocs<HandPrice> = {
    id: { exposure: 'ref', to: PRICE_RECORDS.name, meaning: 'The price.' },
    instrument: { exposure: 'ref', to: INSTRUMENT_RECORDS.name, meaning: 'The instrument.' },
    date: { exposure: 'plain', meaning: 'The day it closed at it.' },
    price: { exposure: 'plain', sign: 'zero-or-more', meaning: 'The close in the quote currency.', decimal: (record) => ({ amount: record.price, currency: currencyOf(record.instrument) }) },
    note: { exposure: 'free-text', meaning: "The owner's note." },
  }
  const fundMix: FieldDocs<FundMixLine> = {
    id: { exposure: 'ref', to: FUND_MIX_RECORDS.name, meaning: 'The line.' },
    instrument: { exposure: 'ref', to: INSTRUMENT_RECORDS.name, meaning: 'The fund.' },
    slice: { exposure: 'plain', meaning: 'Its mix and group, such as sector: financials or country: US.', read: (record) => sliceText(record.slice) },
    percent: { exposure: 'plain', meaning: 'Its percent of the fund, so 62.5 is 62.5%.', read: (record) => decimalText(record.percent) },
  }
  const target: FieldDocs<Target> = {
    id: { exposure: 'ref', to: TARGET_RECORDS.name, meaning: 'The target.' },
    slice: { exposure: 'plain', meaning: 'Its mix and group, an account by its name.', read: (record) => sliceText(record.slice) },
    percent: { exposure: 'plain', meaning: 'The percent of the value it should hold.', read: (record) => decimalText(record.percent) },
  }
  const check: FieldDocs<CheckSetting> = {
    id: { exposure: 'ref', to: CHECK_RECORDS.name, meaning: 'The changed check.' },
    check: { exposure: 'plain', meaning: 'holding, currency, sector, country, account, cash, costs or target-gap.' },
    threshold: { exposure: 'plain', meaning: 'Its threshold in percent, the target gap in points, or null for the default.', read: (record) => decimalOrNull(record.threshold) },
    off: { exposure: 'plain', meaning: 'Switched off.' },
  }
  const setting: FieldDocs<SettingRow> = {
    id: { exposure: 'ref', to: SETTING_RECORDS.name, meaning: 'The setting.' },
    key: { exposure: 'plain', meaning: 'Its key.' },
    value: { exposure: 'plain', meaning: "Its value. surtax_city_2023 is a code of Porezna's 2023 surtax table." },
  }
  return { account, instrument, trade, income, cashMovement, exchange, transfer, split, spinOff, price, fundMix, target, check, setting, currencyOf }
}

function euros(label: string, cents: Money): ReportFigure {
  return { label, of: 'app', cents, currency: EURO }
}

function basisPoints(label: string, share: Share | null): ReportFigure[] {
  return share === null ? [] : [{ label, basisPoints: nearestBasisPoints(pointsOfShare(share)) }]
}

/** The sources of a day: today's for null, the records up to a past day for that day, and none for a day after the figures' own. */
function sourcesOn(sources: PortfolioSources, period: string | null): PortfolioSources | null {
  if (period === null) return sources
  const day = parseCivilDate(period)
  if (day === null) throw new RangeError('Not a day.')
  if (day > sources.today) return null
  return day === sources.today ? sources : { ...sources, book: recordsOn(sources.book, day), today: day }
}

function yearOfPeriod(period: string | null, today: CivilDate): number {
  if (period === null) return yearOf(today)
  const month = parseMonthKey(period)
  if (month === null) throw new RangeError('Not a month.')
  return yearOfMonth(month)
}

/** The day's change from the close before to the newest, or to today's quotes once Fetch today brought some that count. */
function lastDayReport(lastDay: LastDay | null): readonly ReportFigure[] {
  if (lastDay === null) return []
  const { quoted } = lastDay
  const span = `${lastDay.from} to ${quoted === undefined ? lastDay.to : `${lastDay.to}, today's quotes`}`
  return [
    euros(`day's change, ${span}`, lastDay.change),
    ...basisPoints(`day's change over the value at ${lastDay.from}`, lastDay.share),
    ...(quoted === undefined
      ? []
      : [
          { label: "holdings counted at today's quote", count: quoted.holdings },
          { label: 'holdings still at their last close', count: quoted.atLastClose },
        ]),
  ]
}

function portfolioReport(sources: PortfolioSources, period: string | null): readonly ReportFigure[] {
  const day = sourcesOn(sources, period)
  if (day === null) return []
  const figures = portfolioFigures(day)
  return [
    euros('value', figures.value),
    euros('put in, deposits less withdrawals', figures.putIn),
    euros('cost of what is held', figures.cost),
    euros('unrealised gain', figures.unrealised),
    euros('realised gain', figures.realised),
    euros('income received after tax withheld', figures.income.received),
    euros('tax withheld from income', figures.income.withheld),
    euros('account fees less refunds', figures.accountFees),
    euros('currency gain on cash', figures.currencyOnCash),
    euros('total gain', figures.totalGain),
    ...basisPoints('total gain over what was put in', figures.totalGainShare),
    ...basisPoints('money-weighted return a year', figures.yearlyReturn.kind === 'rate' ? figures.yearlyReturn.rate : null),
    euros('trading and exchange fees, already inside costs and proceeds', figures.feesPaid),
    { label: 'holdings left out of the value for having no price or no rate', count: figures.unpriced.length },
    { label: 'cash balances left out of the value for having no rate', count: figures.unratedCash.length },
    ...lastDayReport(figures.lastDay),
  ]
}

function holdingsReport(sources: PortfolioSources, period: string | null): readonly ReportFigure[] {
  const day = sourcesOn(sources, period)
  if (day === null) return []
  const figures = portfolioFigures(day)
  const accounts = new Map(day.book.accounts.map((account) => [account.id, account.name]))
  const held = figures.holdings.flatMap(({ instrument: { name }, valuation, cost, unrealised, realised, income, weight, quantity, lastDay }) =>
    quantity <= DECIMAL_ZERO
      ? []
      : [
          ...(valuation === null ? [] : [euros(`${name}: value`, valuation.value)]),
          euros(`${name}: cost`, cost),
          ...(unrealised === null ? [] : [euros(`${name}: unrealised gain`, unrealised)]),
          euros(`${name}: realised gain`, realised),
          euros(`${name}: income received`, income),
          ...basisPoints(`${name}: weight in the value`, weight),
          ...(lastDay === null ? [] : [euros(`${name}: day's change${valuation?.close.quote === undefined ? '' : ", at today's quote"}`, lastDay.change)]),
        ],
  )
  const cash = figures.cash.flatMap((balance) => (balance.value === null ? [] : [euros(`${accounts.get(balance.account) ?? ''}: cash in ${balance.currency}`, balance.value)]))
  return [...held, ...cash]
}

function incomeReport(sources: PortfolioSources, period: string | null): readonly ReportFigure[] {
  const year = yearOfPeriod(period, sources.today)
  const of = incomeByYear(sources.book, sources.today).find((entry) => entry.year === year)
  if (of === undefined) return []
  return [
    ...of.groups.flatMap(({ group, gross, withheld, received }) => [euros(`${group}: gross`, gross), euros(`${group}: withheld`, withheld), euros(`${group}: received`, received)]),
    euros('all income: gross', of.total.gross),
    euros('all income: withheld', of.total.withheld),
    euros('all income: received', of.total.received),
  ]
}

function incomeTax(label: string, tax: IncomeTax): readonly ReportFigure[] {
  return [
    euros(`${label}: gross`, tax.gross),
    euros(`${label}: withheld abroad`, tax.withheld),
    euros(`${label}: Croatian tax`, tax.croatian),
    euros(`${label}: credit for tax withheld abroad`, tax.credit),
    euros(`${label}: left to pay`, tax.leftToPay),
  ]
}

function taxReport(sources: PortfolioSources, importNotes: readonly RecordNotes[], period: string | null, shown: boolean): readonly ReportFigure[] {
  const year = yearOfPeriod(period, sources.today)
  if (!shown || !taxYearsOf(sources.book, sources.today).includes(year)) return []
  const gains = capitalGainsYear(sources.book, sources.rates, year)
  const foreign = foreignIncomeYear(sources.book, sources.rates, importNotes, year)
  return [
    euros('gains on lots held under two years', gains.taxableGains),
    euros('losses on lots held under two years', gains.losses),
    euros('losses offset against the gains', gains.lossesOffset),
    euros('tax base', gains.base),
    euros('capital gains tax', gains.tax),
    ...(gains.surtax.kind === 'due' ? [euros('surtax', gains.surtax.amount)] : []),
    euros('gains on lots held two years or more, tax-free', gains.taxFreeGains),
    { label: 'sales left out for having no HNB rate', count: gains.leftOut },
    ...incomeTax('income on the INO-DOH', foreign.inoDoh),
    ...incomeTax('income on 30-day JOPPDs', foreign.joppd),
    { label: 'payments left out for having no HNB rate', count: foreign.leftOut },
  ]
}

/** What the chat can read of Investments: every kind but the mail reader, with every field classified, Porezna's 2023 surtax table, the rows of the last mailed report that wait, the price gaps, and the figures the screens show, from the same functions. Nothing here writes. */
export function investmentsReader(reading: InvestmentsReading): AppReader {
  const fields = fieldsOf(() => reading.book())
  const rows = <R>(of: (book: InvestmentBook) => readonly R[]): readonly R[] => {
    const book = reading.book()
    return book === null ? [] : of(book)
  }
  const report = (figures: (sources: PortfolioSources, period: string | null) => readonly ReportFigure[]) => (period: string | null) => {
    const sources = reading.sources()
    return sources === null ? [] : figures(sources, period)
  }
  const euro = (): CurrencyCode => EURO
  return {
    status: () => reading.status(),
    kinds: [
      readableKind({
        kind: INVESTMENT_ACCOUNT_RECORDS,
        about: words.reads.account,
        fields: fields.account,
        dated: null,
        rows: () => rows((book) => book.accounts),
        currencyOf: euro,
        page: ACCOUNT_ROUTE,
      }),
      readableKind({
        kind: INSTRUMENT_RECORDS,
        about: words.reads.instrument,
        fields: fields.instrument,
        dated: null,
        rows: () => rows((book) => book.instruments),
        currencyOf: (record) => record.currency,
        page: HOLDING_ROUTE,
      }),
      readableKind({
        kind: TRADE_RECORDS,
        about: words.reads.trade,
        fields: fields.trade,
        dated: 'date',
        rows: () => rows((book) => book.trades),
        currencyOf: (record) => fields.currencyOf(record.instrument),
        page: TRANSACTION_ROUTE,
      }),
      readableKind({
        kind: INCOME_RECORDS,
        about: words.reads.income,
        fields: fields.income,
        dated: 'date',
        rows: () => rows((book) => book.income),
        currencyOf: (record) => record.currency,
        page: TRANSACTION_ROUTE,
      }),
      readableKind({
        kind: CASH_MOVEMENT_RECORDS,
        about: words.reads.cashMovement,
        fields: fields.cashMovement,
        dated: 'date',
        rows: () => rows((book) => book.cashMovements),
        currencyOf: (record) => record.currency,
        page: TRANSACTION_ROUTE,
      }),
      readableKind({
        kind: EXCHANGE_RECORDS,
        about: words.reads.exchange,
        fields: fields.exchange,
        dated: 'date',
        rows: () => rows((book) => book.exchanges),
        currencyOf: (record) => record.soldCurrency,
        page: TRANSACTION_ROUTE,
      }),
      readableKind({
        kind: TRANSFER_RECORDS,
        about: words.reads.transfer,
        fields: fields.transfer,
        dated: 'date',
        rows: () => rows((book) => book.transfers),
        currencyOf: euro,
        page: TRANSACTION_ROUTE,
      }),
      readableKind({ kind: SPLIT_RECORDS, about: words.reads.split, fields: fields.split, dated: 'date', rows: () => rows((book) => book.splits), currencyOf: euro, page: TRANSACTION_ROUTE }),
      readableKind({
        kind: SPIN_OFF_RECORDS,
        about: words.reads.spinOff,
        fields: fields.spinOff,
        dated: 'date',
        rows: () => rows((book) => book.spinOffs),
        currencyOf: euro,
        page: TRANSACTION_ROUTE,
      }),
      readableKind({
        kind: PRICE_RECORDS,
        about: words.reads.price,
        fields: fields.price,
        dated: 'date',
        rows: () => rows((book) => book.prices),
        currencyOf: (record) => fields.currencyOf(record.instrument),
        page: TRANSACTION_ROUTE,
      }),
      readableKind({ kind: FUND_MIX_RECORDS, about: words.reads.fundMix, fields: fields.fundMix, dated: null, rows: () => rows((book) => book.fundMixes), currencyOf: euro }),
      readableKind({ kind: TARGET_RECORDS, about: words.reads.target, fields: fields.target, dated: null, rows: () => rows((book) => book.targets), currencyOf: euro }),
      readableKind({ kind: CHECK_RECORDS, about: words.reads.check, fields: fields.check, dated: null, rows: () => rows((book) => book.checks), currencyOf: euro }),
      readableKind({ kind: SETTING_RECORDS, about: words.reads.setting, fields: fields.setting, dated: null, rows: () => rows((book) => book.settings), currencyOf: euro }),
      readableKind({ kind: TABLE_PLACE, about: words.reads.surtaxCity2023, fields: TABLE_PLACE_FIELDS, dated: null, rows: () => TABLE_PLACES, currencyOf: euro }),
      readableKind({
        kind: WAITING_ROW,
        about: words.reads.waitingRow,
        fields: WAITING_ROW_FIELDS,
        dated: null,
        rows: () => rows((book) => waitingRows(reading.mailReport(), book).map(readWaitingRow)),
        currencyOf: euro,
      }),
      readableKind({ kind: PRICE_GAP, about: words.reads.priceGap, fields: PRICE_GAP_FIELDS, dated: null, rows: () => (reading.gaps() ?? []).map(readPriceGap), currencyOf: euro }),
      outsideServicesKind(() => [...priceVendorServices(reading.vendors(), reading.prices()), ...mailReaderServices(reading.mailReader())]),
    ],
    reports: [
      { id: 'portfolio', title: words.reports.portfolio.title, about: words.reports.portfolio.about, period: 'day', figures: report(portfolioReport) },
      { id: 'holdings', title: words.reports.holdings.title, about: words.reports.holdings.about, period: 'day', figures: report(holdingsReport) },
      { id: 'income', title: words.reports.income.title, about: words.reports.income.about, period: 'month', figures: report(incomeReport) },
      {
        id: 'tax',
        title: words.reports.tax.title,
        about: words.reports.tax.about,
        period: 'month',
        figures: report((sources, period) => taxReport(sources, reading.importNotes, period, reading.taxShown())),
      },
    ],
  }
}
