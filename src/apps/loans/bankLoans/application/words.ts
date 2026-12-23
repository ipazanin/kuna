import type { LoanTermsFaults } from '../domain/loanTermsTexts'
import type { SubsidyFaults } from '../domain/subsidyTexts'
import type { BankLoan } from '../../workbook/domain/bankLoan'
import { MOST_INSTALMENTS } from '../../workbook/domain/bankLoanReading'
import { words as loansWords } from '../../words'
import { civilDate } from '../../../../shared/calendar/civilDate'
import type { PartChangeFaults } from '../../../../shared/money/yourPart'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.
// An annuity loan's instalment is anuitet and an equal principal loan's rata (1 rata, 2 rate, 5 rata).

type Effect = 'shorter-term' | 'lower-instalment'

const ENGLISH_EFFECTS: Readonly<Record<Effect, { readonly label: string; readonly description: string }>> = {
  'shorter-term': { label: 'Shorter term', description: 'Keep the instalment and finish sooner.' },
  'lower-instalment': { label: 'Lower instalment', description: 'Keep the end and pay less each month.' },
}

const CROATIAN_EFFECTS: typeof ENGLISH_EFFECTS = {
  'shorter-term': { label: 'Kraći rok otplate', description: 'Anuitet ostaje isti, a kredit se otplati ranije.' },
  'lower-instalment': { label: 'Niži anuitet', description: 'Kraj ostaje isti, a mjesečno plaćate manje.' },
}

/** The words a bank loan's pages and the chat's cards and refusals share. */
export const en = {
  rateTypes: { fixed: 'fixed', variable: 'variable' },
  repayments: { annuity: 'Annuity, the same every month', 'equal-principal': 'Equal principal, falling each month' } satisfies Record<BankLoan['repayment'], string>,
  /** What the bank does with an extra payment. */
  effects: ENGLISH_EFFECTS,
  afterPayout: 'On or after the payout',
  rateError: 'A yearly rate such as 2.99, with at most four decimals',
  /** What a try is called when What if saves it. */
  tryNames: {
    extra: (amount: string, day: string, effect: string) => `${amount} on ${day}, ${effect}`,
    rate: (rate: string, day: string) => `Rate ${rate} from ${day}`,
    term: (span: string, day: string) => `Term change, ${span} left from ${day}`,
  },
  termsFaults: {
    instalmentsError: 'A whole number above zero, such as 240',
    tooMany: (most: number) => `At most ${most}`,
    afterDrawdown: 'After the day it was paid out',
    interimError: 'Both the amount and its date, or neither',
  },
  subsidyFaults: {
    firstInstalmentError: 'The number of the first instalment it covers, such as 1',
    instalmentsError: 'A whole number above zero',
    pastTheEnd: (lastInstalment: number) => `It runs past instalment ${lastInstalment}, the loan's last`,
  },
  shareChange: {
    notBeforePayout: 'Not before the day it was paid out',
    sharesDay: 'Another change is from this day',
  },
}

export const hr: Translation<typeof en> = {
  rateTypes: { fixed: 'fiksna', variable: 'promjenjiva' },
  repayments: { annuity: 'Anuitet, isti svaki mjesec', 'equal-principal': 'Jednake rate glavnice, svaki mjesec manja' },
  effects: CROATIAN_EFFECTS,
  afterPayout: 'Na dan isplate ili nakon nje',
  rateError: 'Godišnja stopa, na primjer 2,99, s najviše četiri decimale',
  tryNames: {
    extra: (amount, day, effect) => `${amount} ${day}, ${effect}`,
    rate: (rate, day) => `Stopa ${rate} od ${day}`,
    term: (span, day) => `Promjena roka, još ${span} od ${day}`,
  },
  termsFaults: {
    instalmentsError: 'Cijeli broj veći od nule, na primjer 240',
    tooMany: (most) => `Najviše ${most}`,
    afterDrawdown: 'Nakon isplate',
    interimError: 'Iznos i njegov datum zajedno ili nijedno',
  },
  subsidyFaults: {
    firstInstalmentError: 'Broj prvog anuiteta koji pokriva, na primjer 1',
    instalmentsError: 'Cijeli broj veći od nule',
    pastTheEnd: (lastInstalment) => `Traje dulje od ${lastInstalment}. anuiteta, posljednjeg anuiteta kredita`,
  },
  shareChange: {
    notBeforePayout: 'Ne prije dana isplate',
    sharesDay: 'Od tog dana već postoji promjena',
  },
}

/** The English of an equal principal loan, where only what the bank does to its instalments differs. */
export const enEqualPrincipal: typeof en = {
  ...en,
  effects: { ...ENGLISH_EFFECTS, 'shorter-term': { label: 'Shorter term', description: 'Keep the share of principal and finish sooner.' } },
}

/** The Croatian of an equal principal loan, whose instalment is rata. */
export const hrEqualPrincipal: Translation<typeof en> = {
  ...hr,
  effects: {
    'shorter-term': { label: 'Kraći rok otplate', description: 'Glavnica u svakoj rati ostaje ista, a kredit se otplati ranije.' },
    'lower-instalment': { label: 'Niža rata', description: 'Kraj ostaje isti, a mjesečno plaćate manje.' },
  },
  subsidyFaults: {
    ...hr.subsidyFaults,
    firstInstalmentError: 'Broj prve rate koju pokriva, na primjer 1',
    pastTheEnd: (lastInstalment) => `Traje dulje od ${lastInstalment}. rate, posljednje rate kredita`,
  },
}

export const words = language === 'hr' ? hr : en

const equalPrincipalWords = language === 'hr' ? hrEqualPrincipal : enEqualPrincipal

/** The shared words of one loan, which follow how its instalments are set. */
export function wordsFor(repayment: BankLoan['repayment']): typeof words {
  return repayment === 'equal-principal' ? equalPrincipalWords : words
}

/** What each field of a change of your part says is wrong with it, null for a field that is fine. */
export function shareChangeErrors(faults: PartChangeFaults): Readonly<Record<keyof PartChangeFaults, string | null>> {
  const from = { 'no-date': loansWords.form.aDate(civilDate(2026, 3, 1)), 'before-start': words.shareChange.notBeforePayout, 'same-day': words.shareChange.sharesDay } as const
  return { from: faults.from === null ? null : from[faults.from], share: faults.share === null ? null : loansWords.form.aPart }
}

/** The sentence under each field of a loan's terms that is wrong, or null. */
export type LoanTermsErrors = Readonly<Record<keyof LoanTermsFaults, string | null>>

const EXAMPLE_DRAWDOWN = civilDate(2025, 8, 12)
const EXAMPLE_FIRST_INSTALMENT = civilDate(2025, 9, 20)

/** What the loan's edit page and an offer say under each field of the terms. */
export function loanTermsErrors(faults: LoanTermsFaults): LoanTermsErrors {
  return {
    principal: faults.principal === null ? null : loansWords.form.anAmount,
    drawdown: faults.drawdown === null ? null : loansWords.form.aDate(EXAMPLE_DRAWDOWN),
    firstInstalment: faults.firstInstalment === null ? null : faults.firstInstalment === 'no-date' ? loansWords.form.aDate(EXAMPLE_FIRST_INSTALMENT) : words.termsFaults.afterDrawdown,
    instalments: faults.instalments === null ? null : faults.instalments === 'no-count' ? words.termsFaults.instalmentsError : words.termsFaults.tooMany(MOST_INSTALMENTS),
    interim: faults.interim === null ? null : words.termsFaults.interimError,
  }
}

/** What the subsidy's fields say under each that is wrong, in the words of the loan's repayment, for a loan of this many instalments. */
export function subsidyErrors(faults: SubsidyFaults, instalments: number | null, faultWords: typeof words.subsidyFaults): Readonly<Record<keyof SubsidyFaults, string | null>> {
  return {
    monthly: faults.monthly === null ? null : loansWords.form.anAmount,
    firstInstalment: faults.firstInstalment === null ? null : faultWords.firstInstalmentError,
    instalments: faults.instalments === null ? null : faults.instalments === 'no-count' || instalments === null ? faultWords.instalmentsError : faultWords.pastTheEnd(instalments),
  }
}
