import { MOVEMENT_KINDS } from './movement'
import type { MovementKind } from './movement'
import { SCENARIO_CHANGE_KINDS } from '../../scenarios/domain/loanScenario'
import type { LoanChange } from '../../scenarios/domain/loanScenario'
import { fractionOf, rateOfText, rateText } from '../../bankLoans/domain/yearlyRate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney, formatRate } from '../../../../shared/money/moneyFormat'
import { dayText, labelWords, labelled, numberText } from '../../../../shared/storage/domain/recordCodec'
import { textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredField, StoredFields } from '../../../../shared/storage/domain/storedFields'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// English keeps the file's dates, and Croatian writes them its own way.

/** A rate the field reads as a percent, such as `3.18%`, and any other text as it is. */
function percentText(text: string): string {
  const rate = rateOfText(text)
  return rate === null ? text : `${rateText(rate)}%`
}

/** A date field as the day Croatian writes, anything else as its text. */
function dayInWords(field: StoredField | undefined): string {
  const day = field?.date ?? null
  return day === null ? textOf(field) : dayLabel(day)
}

/** An amount field as Croatian writes the money, anything else as its text. */
function moneyInWords(field: StoredField | undefined): string {
  const money = field?.money ?? null
  return money === null ? textOf(field) : formatMoney(money)
}

function isMovementKind(text: string): text is MovementKind {
  return (MOVEMENT_KINDS as readonly string[]).includes(text)
}

function isChangeKind(text: string): text is LoanChange['kind'] {
  return (SCENARIO_CHANGE_KINDS as readonly string[]).includes(text)
}

export const en = {
  kinds: { borrowed: 'Borrowed', 'borrowed-in-kind': 'Borrowed in kind', repaid: 'Repaid', 'repaid-in-kind': 'Repaid in kind', forgiven: 'Forgiven' },
  changeKinds: { 'extra-payment': 'Extra payment', 'regular-extra-payment': 'Regular extra payment', 'rate-change': 'Rate change', move: 'Move to another bank', 'term-change': 'Term change' },
  /** The words that name a record of each kind, as its stored fields read. */
  labels: {
    movement: (fields: StoredFields) => labelWords([dayText(fields.date), textOf(fields.kind), numberText(fields.amount)]),
    ratePeriod: (fields: StoredFields) => labelWords([percentText(textOf(fields.rate)), labelled('from', dayText(fields.from))]),
    extraPayment: (fields: StoredFields) => labelWords([dayText(fields.date), numberText(fields.amount)]),
    lateInstalment: (fields: StoredFields) => labelWords([labelled('due', dayText(fields.due)), labelled('paid', dayText(fields.paid))]),
    scenarioChange: (fields: StoredFields) => labelWords([textOf(fields.change), dayText(fields.date)]),
  },
}

export const hr: Translation<typeof en> = {
  kinds: { borrowed: 'Posuđeno', 'borrowed-in-kind': 'Posuđeno u naravi', repaid: 'Vraćeno', 'repaid-in-kind': 'Vraćeno u naravi', forgiven: 'Oprošteno' },
  changeKinds: {
    'extra-payment': 'Prijevremena otplata',
    'regular-extra-payment': 'Redovita prijevremena otplata',
    'rate-change': 'Promjena kamatne stope',
    move: 'Prelazak u drugu banku',
    'term-change': 'Promjena roka',
  },
  labels: {
    movement: (fields) => {
      const kind = textOf(fields.kind)
      return labelWords([dayInWords(fields.date), isMovementKind(kind) ? hr.kinds[kind].toLowerCase() : kind, moneyInWords(fields.amount)])
    },
    ratePeriod: (fields) => {
      const text = textOf(fields.rate)
      const rate = rateOfText(text)
      return labelWords([[rate === null ? text : formatRate(fractionOf(rate)), labelled('od', dayInWords(fields.from))].filter((part) => part !== '').join(' ')])
    },
    extraPayment: (fields) => labelWords([dayInWords(fields.date), moneyInWords(fields.amount)]),
    lateInstalment: (fields) => labelWords([labelled('dospijeće', dayInWords(fields.due)), labelled('plaćeno', dayInWords(fields.paid))]),
    scenarioChange: (fields) => {
      const kind = textOf(fields.change)
      return labelWords([isChangeKind(kind) ? hr.changeKinds[kind].toLowerCase() : kind, dayInWords(fields.date)])
    },
  },
}

export const words = language === 'hr' ? hr : en
