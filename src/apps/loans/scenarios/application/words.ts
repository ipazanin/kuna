import type { ChangeFaults, CostFaults } from '../domain/changeTexts'
import type { ScenarioChange } from '../domain/loanScenario'
import type { OfferFaults } from '../domain/offerTexts'
import { loanTermsErrors, words as bankWords } from '../../bankLoans/application/words'
import { MOST_INSTALMENTS } from '../../workbook/domain/bankLoanReading'
import { words as loansWords } from '../../words'
import { civilDate } from '../../../../shared/calendar/civilDate'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

export const en = {
  eksDiffers: (estimated: string, printed: string) =>
    `Kuna works the EKS out at ${estimated}, and the bank printed ${printed}. Check the amount, rate, term and costs against the offer before you accept.`,
  copyName: (name: string) => `Copy of ${name}`,
  /** What each kind of change in a scenario is called, on its page and on the chat's cards. */
  changeKinds: {
    'extra-payment': 'Extra payment',
    'regular-extra-payment': 'Regular extra payment',
    'rate-change': 'Rate change',
    move: 'Move to another bank',
    'term-change': 'Term change',
  } satisfies Record<ScenarioChange['kind'], string>,
  faults: {
    termError: 'From 1 month to 50 years, the months from 0 to 11',
    fixedForError: 'Whole years shorter than the term',
    untilError: 'On or after the first payment',
    costError: 'An amount of zero or more with at most two decimals',
    dueError: 'Choose a due date',
  },
}

export const hr: Translation<typeof en> = {
  eksDiffers: (estimated, printed) => `Kuna izračunava EKS od ${estimated}, a banka je navela ${printed}. Prije prihvaćanja provjerite iznos, stopu, rok i troškove prema ponudi.`,
  copyName: (name) => `${name} (kopija)`,
  changeKinds: {
    'extra-payment': 'Prijevremena otplata',
    'regular-extra-payment': 'Redovita prijevremena otplata',
    'rate-change': 'Promjena kamatne stope',
    move: 'Prelazak u drugu banku',
    'term-change': 'Promjena roka',
  },
  faults: {
    termError: 'Od 1 mjeseca do 50 godina, mjeseci od 0 do 11',
    fixedForError: 'Cijele godine, kraće od roka otplate',
    untilError: 'Na dan prve otplate ili kasnije',
    costError: 'Iznos od nule naviše s najviše dvije decimale',
    dueError: 'Odaberi dospijeće',
  },
}

export const words = language === 'hr' ? hr : en

/** The sentence under each cost field that is wrong, or null. */
export function costErrors(faults: CostFaults): Readonly<Record<keyof CostFaults, string | null>> {
  const text = (wrong: boolean): string | null => (wrong ? words.faults.costError : null)
  return { upfront: text(faults.upfront), monthly: text(faults.monthly), yearly: text(faults.yearly) }
}

type ChangeField = Exclude<keyof ChangeFaults, 'costs'>

/** The sentence under each field of a change that is wrong, or null, for the fields its kind shows. */
export type ChangeErrors = Readonly<Partial<Record<ChangeField | keyof CostFaults, string | null>>>

const EXAMPLE_DAY = civilDate(2027, 3, 1)

const CHANGE_FAULTS: Readonly<Record<NonNullable<ChangeFaults[ChangeField]>, () => string>> = {
  'no-amount': () => loansWords.form.anAmount,
  'no-date': () => loansWords.form.aDate(EXAMPLE_DAY),
  'before-payout': () => bankWords.afterPayout,
  'no-due': () => words.faults.dueError,
  'before-start': () => words.faults.untilError,
  'no-rate': () => bankWords.rateError,
  'no-count': () => bankWords.termsFaults.instalmentsError,
  'too-many': () => bankWords.termsFaults.tooMany(MOST_INSTALMENTS),
}

/** What a change's block says under each of its fields. */
export function changeErrors(faults: ChangeFaults): ChangeErrors {
  const { costs, ...fields } = faults
  return {
    ...Object.fromEntries(Object.entries(fields).map(([field, fault]) => [field, fault === null || fault === undefined ? null : CHANGE_FAULTS[fault]()])),
    ...(costs === undefined ? {} : costErrors(costs)),
  }
}

/** The sentence under each field of an offer that is wrong, or null. */
export type OfferErrors = Readonly<Record<keyof OfferFaults, string | null>>

/** What the offer's fields say under each that is wrong. */
export function offerErrors(faults: OfferFaults): OfferErrors {
  const rateError = (fault: 'no-rate' | null): string | null => (fault === null ? null : bankWords.rateError)
  return {
    ...loanTermsErrors(faults),
    rate: rateError(faults.rate),
    term: faults.term === null ? null : words.faults.termError,
    fixedYears: faults.fixedYears === null ? null : words.faults.fixedForError,
    thenVariable: rateError(faults.thenVariable),
    bankEks: rateError(faults.bankEks),
  }
}
