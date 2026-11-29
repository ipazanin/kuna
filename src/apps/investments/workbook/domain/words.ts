import { CASH_MOVEMENT_KINDS } from './cashMovement'
import type { CashMovementKind } from './cashMovement'
import { INCOME_KINDS } from './income'
import type { IncomeKind } from './income'
import { MIXES } from './mixGroup'
import type { Mix } from './mixGroup'
import { TRADE_SIDES } from './trade'
import type { TradeSide } from './trade'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { decimalOfText } from '../../../../shared/money/decimal'
import { formatQuantity } from '../../../../shared/money/moneyFormat'
import { dayText, labelWords, labelled } from '../../../../shared/storage/domain/recordCodec'
import { textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredField, StoredFields } from '../../../../shared/storage/domain/storedFields'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A field keeps its name as the file stores it, such as source_symbol. English keeps the file's dates and decimals, and Croatian writes them its own way.

/** The most places a label or a sentence writes a quantity, a price or a percent with, as many as the file keeps. */
export const LABEL_PLACES = 12

/** A date field as the day Croatian writes, anything else as its text. */
function dayInWords(field: StoredField | undefined): string {
  const day = field?.date ?? null
  return day === null ? textOf(field) : dayLabel(day)
}

/** A decimal field as Croatian writes the number, anything else as its text. */
function decimalInWords(field: StoredField | undefined): string {
  const value = decimalOfText(textOf(field))
  return value === null ? textOf(field) : formatQuantity(value, LABEL_PLACES)
}

/** An amount with its currency, such as `250 USD`, or blank when the amount is blank. */
function amountIn(amount: string, currency: StoredField | undefined): string {
  return amount === '' ? '' : [amount, textOf(currency)].filter((part) => part !== '').join(' ')
}

/** A percent field with its sign, or blank when the field is blank. */
function percentIn(percent: string, sign: string): string {
  return percent === '' ? '' : `${percent}${sign}`
}

function isSide(text: string): text is TradeSide {
  return (TRADE_SIDES as readonly string[]).includes(text)
}

function isIncomeKind(text: string): text is IncomeKind {
  return (INCOME_KINDS as readonly string[]).includes(text)
}

function isMovementKind(text: string): text is CashMovementKind {
  return (CASH_MOVEMENT_KINDS as readonly string[]).includes(text)
}

function isMix(text: string): text is Mix {
  return (MIXES as readonly string[]).includes(text)
}

/** The group of a share's label. An account's is its bare UUID, which says nothing to a reader, so it is left out. */
function groupInLabel(fields: StoredFields): string {
  return textOf(fields.mix) === 'account' ? '' : textOf(fields.group)
}

export const en = {
  sides: { buy: 'Buy', sell: 'Sell' },
  incomeKinds: { dividend: 'Dividend', coupon: 'Coupon', interest: 'Interest', lending: 'Stock lending', referral: 'Referral credit', other: 'Other income' },
  movementKinds: { deposit: 'Deposit', withdrawal: 'Withdrawal', fee: 'Fee', 'fee-refund': 'Fee refund' },
  mixes: { sector: 'sector', currency: 'currency', country: 'country', class: 'class', account: 'account' } satisfies Record<Mix, string>,
  /** The words that name a record of each kind, as its stored fields read. */
  labels: {
    trade: (fields: StoredFields) => labelWords([dayText(fields.date), textOf(fields.side), textOf(fields.quantity)]),
    income: (fields: StoredFields) => labelWords([dayText(fields.date), textOf(fields.kind), amountIn(textOf(fields.gross), fields.currency)]),
    cashMovement: (fields: StoredFields) => labelWords([dayText(fields.date), textOf(fields.kind), amountIn(textOf(fields.amount), fields.currency)]),
    exchange: (fields: StoredFields) =>
      labelWords([dayText(fields.date), amountIn(textOf(fields.sold), fields.sold_currency), labelled('into', amountIn(textOf(fields.bought), fields.bought_currency))]),
    transfer: (fields: StoredFields) => labelWords([dayText(fields.date), textOf(fields.quantity), amountIn(textOf(fields.amount), fields.currency)]),
    split: (fields: StoredFields) => labelWords([dayText(fields.date), textOf(fields.new) === '' && textOf(fields.old) === '' ? '' : `${textOf(fields.new)} for ${textOf(fields.old)}`]),
    spinOff: (fields: StoredFields) => labelWords([dayText(fields.date), textOf(fields.quantity)]),
    price: (fields: StoredFields) => labelWords([dayText(fields.date), textOf(fields.price)]),
    /** A line of a fund's mix or a target, by its mix, its group and its percent. */
    share: (fields: StoredFields) => labelWords([textOf(fields.mix), groupInLabel(fields), percentIn(textOf(fields.percent), '%')]),
  },
  /** Each setting by the label its screen shows, which a change to it and any sentence naming it read. */
  settingLabels: { surtaxCity2023: 'Your city in 2023' },
}

export const hr: Translation<typeof en> = {
  sides: { buy: 'Kupnja', sell: 'Prodaja' },
  incomeKinds: { dividend: 'Dividenda', coupon: 'Kupon', interest: 'Kamata', lending: 'Posudba dionica', referral: 'Nagrada za preporuku', other: 'Drugi prihod' },
  movementKinds: { deposit: 'Uplata', withdrawal: 'Isplata', fee: 'Naknada', 'fee-refund': 'Povrat naknade' },
  mixes: { sector: 'sektor', currency: 'valuta', country: 'država', class: 'klasa', account: 'račun' },
  labels: {
    trade: (fields) => {
      const side = textOf(fields.side)
      return labelWords([dayInWords(fields.date), isSide(side) ? hr.sides[side].toLowerCase() : side, decimalInWords(fields.quantity)])
    },
    income: (fields) => {
      const kind = textOf(fields.kind)
      return labelWords([dayInWords(fields.date), isIncomeKind(kind) ? hr.incomeKinds[kind].toLowerCase() : kind, amountIn(decimalInWords(fields.gross), fields.currency)])
    },
    cashMovement: (fields) => {
      const kind = textOf(fields.kind)
      return labelWords([dayInWords(fields.date), isMovementKind(kind) ? hr.movementKinds[kind].toLowerCase() : kind, amountIn(decimalInWords(fields.amount), fields.currency)])
    },
    exchange: (fields) =>
      labelWords([dayInWords(fields.date), amountIn(decimalInWords(fields.sold), fields.sold_currency), labelled('u', amountIn(decimalInWords(fields.bought), fields.bought_currency))]),
    transfer: (fields) => labelWords([dayInWords(fields.date), decimalInWords(fields.quantity), amountIn(decimalInWords(fields.amount), fields.currency)]),
    split: (fields) => labelWords([dayInWords(fields.date), textOf(fields.new) === '' && textOf(fields.old) === '' ? '' : `${textOf(fields.new)} za ${textOf(fields.old)}`]),
    spinOff: (fields) => labelWords([dayInWords(fields.date), decimalInWords(fields.quantity)]),
    price: (fields) => labelWords([dayInWords(fields.date), decimalInWords(fields.price)]),
    share: (fields) => {
      const mix = textOf(fields.mix)
      return labelWords([isMix(mix) ? hr.mixes[mix] : mix, groupInLabel(fields), percentIn(decimalInWords(fields.percent), '\u00a0%')])
    },
  },
  settingLabels: { surtaxCity2023: 'Vaš grad u 2023.' },
}

export const words = language === 'hr' ? hr : en
