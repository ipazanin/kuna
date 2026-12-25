import { partsAccess, recordsAfter } from '../../../../shared/app/cardRecords'
import { LOAN_PARTS, readLoanBook } from '../../workbook/domain/readLoanBook'
import { codecOfLoansKind } from '../../workbook/application/loansCodecs'
import { OFFER_OPERATIONS, planOfferStep } from './offerOperation'
import { acceptingBrowserFileCards, withBrowserFileCards } from '../../../../shared/app/browserFileCards'
import type { BrowserFile } from '../../../../shared/app/browserFileCards'
import { BANK_INSTALMENT, RATE, RATE_OR_NULL, countText, printedInstalmentOf } from './operationTexts'
import { loansCardOf } from './proposalLines'
import { LOAN_TRY_READS } from '../loanTryReads'
import {
  BANK_LOAN_WRITES,
  EXTRA_PAYMENT_WRITES,
  LATE_INSTALMENT_WRITES,
  LOAN_SHARE_WRITES,
  RATE_PERIOD_WRITES,
  newBankLoan,
  newExtraPayment,
  newLateInstalment,
  newLoanShare,
  newRatePeriod,
  removeBankLoan,
} from '../../bankLoans/application/bankLoanWrites'
import { lateDues, paidLate } from '../../bankLoans/domain/lateInstalments'
import { loanTermsTexts, typedLoanTerms } from '../../bankLoans/domain/loanTermsTexts'
import type { LoanTermsTexts } from '../../bankLoans/domain/loanTermsTexts'
import { subsidyTexts, typedSubsidy } from '../../bankLoans/domain/subsidyTexts'
import { comingDues, instalmentsLeftFrom, triedRate } from '../../bankLoans/domain/whatIf'
import type { TriedChange } from '../../bankLoans/domain/whatIf'
import { typedRate } from '../../bankLoans/domain/yearlyRate'
import type { YearlyRate } from '../../bankLoans/domain/yearlyRate'
import { tryName } from '../../bankLoans/presentation/savedTries'
import { loanTermsErrors, shareChangeErrors, subsidyErrors, wordsFor as bankWordsFor } from '../../bankLoans/application/words'
import { checkedExpectedPlan } from '../../informalLoans/domain/expectedPlan'
import { INFORMAL_LOAN_WRITES, MOVEMENT_WRITES, newInformalLoan, newMovement, removeInformalLoan } from '../../informalLoans/application/informalLoanWrites'
import { movementEntries, owningEntry, owningEntryAmong } from '../../informalLoans/application/movementEntries'
import { copyScenario, newLoanScenario, removeScenario, saveScenario } from '../../scenarios/application/scenarioWrites'
import { words as scenarioWords } from '../../scenarios/application/words'
import { REPAYMENTS } from '../../workbook/domain/bankLoan'
import type { BankLoan, LoanSubsidy } from '../../workbook/domain/bankLoan'
import { EXTRA_PAYMENT_EFFECTS } from '../../workbook/domain/extraPayment'
import type { ExtraPayment } from '../../workbook/domain/extraPayment'
import { LOAN_DIRECTIONS } from '../../workbook/domain/informalLoan'
import type { ExpectedPlan, InformalLoan } from '../../workbook/domain/informalLoan'
import {
  BANK_LOAN_RECORDS,
  EXTRA_PAYMENT_RECORDS,
  INFORMAL_LOAN_RECORDS,
  LATE_INSTALMENT_RECORDS,
  LOAN_SCENARIO_RECORDS,
  LOAN_SHARE_RECORDS,
  MOVEMENT_RECORDS,
  RATE_PERIOD_RECORDS,
} from '../../workbook/domain/loanKinds'
import type { LoanShare } from '../../workbook/domain/loanShare'
import type { LoansBooks } from '../../workbook/domain/loansBooks'
import { MOVEMENT_KINDS } from '../../workbook/domain/movement'
import { RATE_TYPES } from '../../workbook/domain/ratePeriod'
import type { RatePeriod } from '../../workbook/domain/ratePeriod'
import type { BankLoanBook, LoanBook, LoansRecords, ScenarioBook } from '../../workbook/domain/readLoanBook'
import { NUMBER, NUMBER_OR_NULL, TEXT, TEXT_OR_NULL, choiceOf, dayOf, found, inputOf } from '../../../../shared/app/operationInput'
import { amountText, choiceOrNull, moneyOf, refuseOnErrors } from '../../../../shared/app/operationTexts'
import type { AppAcceptance, AppProposer, AssistantOperation, ProposalStep } from '../../../../shared/app/assistantOperations'
import { StepRefused, proposedWrites, refuseOtherCurrency } from '../../../../shared/app/proposedWrites'
import { EURO } from '../../../../shared/money/currencyCode'
import type { OpenBooks, ProposalWork } from '../../../../shared/app/proposedWrites'
import { words } from '../words'
import { plural } from '../../../../shared/text/translation'
import { dayOfMonth, today } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { Money } from '../../../../shared/money/money'
import { writtenPercent } from '../../../../shared/money/percent'
import type { Percent } from '../../../../shared/money/percent'
import { isWhole, typedPart, typedPartChange } from '../../../../shared/money/yourPart'
import type { PartChange, PartChangeTexts } from '../../../../shared/money/yourPart'
import type { WorkbookStore } from '../../../../shared/storage/application/createWorkbookStore'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'

const REPAYMENT = { type: 'string', enum: [...REPAYMENTS] } as const
const RATE_TYPE = { type: 'string', enum: [...RATE_TYPES] } as const
const EFFECT = { type: 'string', enum: [...EXTRA_PAYMENT_EFFECTS] } as const
const SUBSIDY_FIELDS = { subsidyMonthly: NUMBER_OR_NULL, subsidyPayer: TEXT, subsidyFirstInstalment: NUMBER_OR_NULL, subsidyInstalments: NUMBER_OR_NULL }
const EXPECTED_FIELDS = { expectedMonthly: NUMBER_OR_NULL, expectedFrom: TEXT_OR_NULL, expectedDay: NUMBER_OR_NULL }

/** Every change the chat can propose in Loans but an offer's. Each calls the write functions and checks the screens use. */
const LOAN_OPERATIONS: readonly AssistantOperation[] = [
  {
    name: 'add-bank-loan',
    about:
      "A bank loan you have, with its first rate from the first instalment, as the contract gives it. principal is in euros. instalments counts every monthly payment. interimAmount and interimDate are the interest charged before repayment, both or neither. subsidyMonthly and the next two fields add a subsidy, or are null for none. share is your part of what it owes in percent when you took it out with others, such as 50, or null when it is all yours. bankInstalment is the first instalment the contract or repayment plan prints, which the card sets beside Kuna's own and the file does not keep. Later rates go as add-rate-period, and a later change of your part as add-loan-share.",
    input: inputOf({
      name: TEXT,
      lender: TEXT,
      principal: NUMBER,
      drawdown: TEXT,
      firstInstalment: TEXT,
      instalments: NUMBER,
      interimAmount: NUMBER_OR_NULL,
      interimDate: TEXT_OR_NULL,
      repayment: REPAYMENT,
      rate: RATE,
      rateType: RATE_TYPE,
      rateNote: TEXT,
      ...SUBSIDY_FIELDS,
      share: NUMBER_OR_NULL,
      note: TEXT,
      bankInstalment: BANK_INSTALMENT,
    }),
    refs: {},
    amounts: ['principal', 'interimAmount', 'subsidyMonthly'],
    creates: BANK_LOAN_RECORDS.name,
    alone: false,
    example: {
      name: 'Car loan',
      lender: 'Example Bank',
      principal: 15000,
      drawdown: '2026-11-02',
      firstInstalment: '2026-12-02',
      instalments: 60,
      interimAmount: null,
      interimDate: null,
      repayment: 'annuity',
      rate: '4.5',
      rateType: 'fixed',
      rateNote: '',
      subsidyMonthly: null,
      subsidyPayer: '',
      subsidyFirstInstalment: null,
      subsidyInstalments: null,
      share: null,
      note: '',
      bankInstalment: 279.65,
    },
  },
  {
    name: 'change-bank-loan',
    about:
      "Fixes a bank loan's terms. A new first instalment moves the first rate period with it. interimAmount 0 removes the interim interest. share is your part from the payout in percent, and 100 makes it all yours. Rates, the subsidy, extra payments and later changes of your part have their own operations. Null leaves a field as it is. bankInstalment is the first instalment the corrected contract or plan prints, which the card sets beside Kuna's first instalment at the new terms and the file does not keep.",
    input: inputOf({
      loan: TEXT,
      name: TEXT_OR_NULL,
      lender: TEXT_OR_NULL,
      principal: NUMBER_OR_NULL,
      drawdown: TEXT_OR_NULL,
      firstInstalment: TEXT_OR_NULL,
      instalments: NUMBER_OR_NULL,
      interimAmount: NUMBER_OR_NULL,
      interimDate: TEXT_OR_NULL,
      repayment: choiceOrNull(REPAYMENTS),
      share: NUMBER_OR_NULL,
      note: TEXT_OR_NULL,
      bankInstalment: BANK_INSTALMENT,
    }),
    refs: { loan: BANK_LOAN_RECORDS.name },
    amounts: ['principal', 'interimAmount'],
    creates: null,
    alone: false,
    example: {
      loan: 'bank-loan',
      name: 'Renamed',
      lender: null,
      principal: null,
      drawdown: null,
      firstInstalment: null,
      instalments: null,
      interimAmount: null,
      interimDate: null,
      repayment: null,
      share: 50,
      note: 'Checked',
      bankInstalment: null,
    },
  },
  {
    name: 'delete-bank-loan',
    about: 'Deletes a bank loan with its rate periods, extra payments, late instalments, changes of your part and the tries saved on it.',
    input: inputOf({ loan: TEXT }),
    refs: { loan: BANK_LOAN_RECORDS.name },
    creates: null,
    alone: false,
    example: { loan: 'bank-loan' },
  },
  {
    name: 'set-subsidy',
    about:
      'Adds or changes what a third party such as APN pays of each instalment, from the instalment numbered firstInstalment, for instalments of them. monthly null takes the subsidy off. Null payer, firstInstalment or instalments keeps what the subsidy has.',
    input: inputOf({ loan: TEXT, monthly: NUMBER_OR_NULL, payer: TEXT_OR_NULL, firstInstalment: NUMBER_OR_NULL, instalments: NUMBER_OR_NULL }),
    refs: { loan: BANK_LOAN_RECORDS.name },
    amounts: ['monthly'],
    creates: null,
    alone: false,
    example: { loan: 'bank-loan', monthly: 20, payer: 'APN', firstInstalment: 1, instalments: 6 },
  },
  {
    name: 'add-rate-period',
    about:
      "A new yearly rate on a bank loan from one of its due dates on, until the next period. Only the loan's first period starts at its first instalment. bankInstalment is the instalment the rate notice prints from that due date, which the card sets beside Kuna's at the new rate and the file does not keep.",
    input: inputOf({ loan: TEXT, from: TEXT, rate: RATE, rateType: RATE_TYPE, note: TEXT, bankInstalment: BANK_INSTALMENT }),
    refs: { loan: BANK_LOAN_RECORDS.name },
    creates: null,
    alone: false,
    example: { loan: 'bank-loan', from: '2026-10-05', rate: '3.9', rateType: 'variable', note: '', bankInstalment: null },
  },
  {
    name: 'change-rate-period',
    about:
      "Fixes a rate period: another due date, rate, type or note. The first period stays at the first instalment. Null leaves a field as it is. bankInstalment is the instalment the corrected rate notice prints from the period's due date, which the card sets beside Kuna's at the fixed rate and the file does not keep.",
    input: inputOf({ period: TEXT, from: TEXT_OR_NULL, rate: RATE_OR_NULL, rateType: choiceOrNull(RATE_TYPES), note: TEXT_OR_NULL, bankInstalment: BANK_INSTALMENT }),
    refs: { period: RATE_PERIOD_RECORDS.name },
    creates: null,
    alone: false,
    example: { period: 'rate-period-later', from: null, rate: '4.2', rateType: null, note: null, bankInstalment: null },
  },
  {
    name: 'delete-rate-period',
    about: "Deletes a rate period. The loan's first one goes only with the loan.",
    input: inputOf({ period: TEXT }),
    refs: { period: RATE_PERIOD_RECORDS.name },
    creates: null,
    alone: false,
    example: { period: 'rate-period-later' },
  },
  {
    name: 'add-extra-payment',
    about: 'Principal paid back early on a bank loan, on or after its payout, in euros. effect is what the bank does after it.',
    input: inputOf({ loan: TEXT, date: TEXT, amount: NUMBER, effect: EFFECT }),
    refs: { loan: BANK_LOAN_RECORDS.name },
    amounts: ['amount'],
    creates: null,
    alone: false,
    example: { loan: 'bank-loan', date: '2026-09-01', amount: 100, effect: 'lower-instalment' },
  },
  {
    name: 'change-extra-payment',
    about: 'Fixes an extra payment. Null leaves a field as it is.',
    input: inputOf({ payment: TEXT, date: TEXT_OR_NULL, amount: NUMBER_OR_NULL, effect: choiceOrNull(EXTRA_PAYMENT_EFFECTS) }),
    refs: { payment: EXTRA_PAYMENT_RECORDS.name },
    amounts: ['amount'],
    creates: null,
    alone: false,
    example: { payment: 'extra-payment', date: null, amount: 150, effect: null },
  },
  {
    name: 'delete-extra-payment',
    about: 'Deletes an extra payment.',
    input: inputOf({ payment: TEXT }),
    refs: { payment: EXTRA_PAYMENT_RECORDS.name },
    creates: null,
    alone: false,
    example: { payment: 'extra-payment' },
  },
  {
    name: 'add-late-instalment',
    about: "Marks one of a bank loan's instalments, due by today, as paid late on the paid day, after its due date. due is the instalment's due date.",
    input: inputOf({ loan: TEXT, due: TEXT, paid: TEXT }),
    refs: { loan: BANK_LOAN_RECORDS.name },
    creates: null,
    alone: false,
    example: { loan: 'bank-loan', due: '2026-04-05', paid: '2026-04-08' },
  },
  {
    name: 'change-late-instalment',
    about: 'Fixes a late instalment. Null leaves a field as it is.',
    input: inputOf({ late: TEXT, due: TEXT_OR_NULL, paid: TEXT_OR_NULL }),
    refs: { late: LATE_INSTALMENT_RECORDS.name },
    creates: null,
    alone: false,
    example: { late: 'late-instalment', due: null, paid: '2026-03-10' },
  },
  {
    name: 'delete-late-instalment',
    about: 'Takes the late mark off an instalment, so it counts as paid on its due date.',
    input: inputOf({ late: TEXT }),
    refs: { late: LATE_INSTALMENT_RECORDS.name },
    creates: null,
    alone: false,
    example: { late: 'late-instalment' },
  },
  {
    name: 'add-loan-share',
    about:
      'Your part of what a bank loan you took out with others owes from a day on, in percent above 0 and at most 100, such as 100 once the other borrower leaves the loan. The day is not before the payout, and no other change of it is from that day. Your part from the payout is the share of change-bank-loan. Instalments stay whole.',
    input: inputOf({ loan: TEXT, from: TEXT, share: NUMBER, note: TEXT }),
    refs: { loan: BANK_LOAN_RECORDS.name },
    creates: null,
    alone: false,
    example: { loan: 'bank-loan', from: '2026-09-01', share: 100, note: 'Annex took my partner off the loan' },
  },
  {
    name: 'change-loan-share',
    about: 'Fixes a change of your part of a bank loan. Null leaves a field as it is.',
    input: inputOf({ shareChange: TEXT, from: TEXT_OR_NULL, share: NUMBER_OR_NULL, note: TEXT_OR_NULL }),
    refs: { shareChange: LOAN_SHARE_RECORDS.name },
    creates: null,
    alone: false,
    example: { shareChange: 'loan-share', from: null, share: 60, note: null },
  },
  {
    name: 'delete-loan-share',
    about: 'Deletes a change of your part of a bank loan, so the part before it holds on.',
    input: inputOf({ shareChange: TEXT }),
    refs: { shareChange: LOAN_SHARE_RECORDS.name },
    creates: null,
    alone: false,
    example: { shareChange: 'loan-share' },
  },
  {
    name: 'save-try',
    about:
      'Saves a try on a bank loan, as What if on its page does, under the name What if gives it. kind extra-payment takes date (on or after the payout), amount and effect. rate-change takes date, a due date still to come, and rate. term-change takes date, a due date still to come, and instalments, fewer than the loan has left from then. Fields a kind does not take are null.',
    input: inputOf({
      loan: TEXT,
      kind: { type: 'string', enum: ['extra-payment', 'rate-change', 'term-change'] },
      date: TEXT,
      amount: NUMBER_OR_NULL,
      effect: choiceOrNull(EXTRA_PAYMENT_EFFECTS),
      rate: RATE_OR_NULL,
      instalments: NUMBER_OR_NULL,
    }),
    refs: { loan: BANK_LOAN_RECORDS.name },
    amounts: ['amount'],
    creates: null,
    alone: false,
    example: { loan: 'bank-loan', kind: 'extra-payment', date: '2026-09-01', amount: 200, effect: 'shorter-term', rate: null, instalments: null },
  },
  {
    name: 'copy-scenario',
    about: 'Copies an offer or a saved try with its changes, under a new name, or under the name the Scenarios screen gives a copy for null.',
    input: inputOf({ scenario: TEXT, name: TEXT_OR_NULL }),
    refs: { scenario: [LOAN_SCENARIO_RECORDS.name, LOAN_TRY_READS.name] },
    creates: null,
    alone: false,
    example: { scenario: 'loan-scenario', name: null },
  },
  {
    name: 'delete-scenario',
    about: 'Deletes an offer or a saved try with its changes.',
    input: inputOf({ scenario: TEXT }),
    refs: { scenario: [LOAN_SCENARIO_RECORDS.name, LOAN_TRY_READS.name] },
    creates: null,
    alone: false,
    example: { scenario: 'loan-try' },
  },
  {
    name: 'add-informal-loan',
    about:
      'Money owed between people, with no interest. direction says who owes. openingBalance is what was owed on the start day, in euros. expectedMonthly, expectedFrom and expectedDay note what the borrower means to repay each month, or are null for no plan.',
    input: inputOf({ name: TEXT, counterparty: TEXT, direction: { type: 'string', enum: [...LOAN_DIRECTIONS] }, openingBalance: NUMBER, start: TEXT, note: TEXT, ...EXPECTED_FIELDS }),
    refs: {},
    amounts: ['openingBalance', 'expectedMonthly'],
    creates: INFORMAL_LOAN_RECORDS.name,
    alone: false,
    example: { name: 'From Marko', counterparty: 'Marko', direction: 'you-owe', openingBalance: 500, start: '2026-10-01', note: '', expectedMonthly: null, expectedFrom: null, expectedDay: null },
  },
  {
    name: 'change-informal-loan',
    about:
      'Fixes an informal loan. expectedMonthly 0 takes the expected plan off. A plan field left null keeps what the plan had. Null leaves a field as it is. direction stays while a movement of the loan is one someone else paid for you.',
    input: inputOf({
      loan: TEXT,
      name: TEXT_OR_NULL,
      counterparty: TEXT_OR_NULL,
      direction: choiceOrNull(LOAN_DIRECTIONS),
      openingBalance: NUMBER_OR_NULL,
      start: TEXT_OR_NULL,
      note: TEXT_OR_NULL,
      ...EXPECTED_FIELDS,
    }),
    refs: { loan: INFORMAL_LOAN_RECORDS.name },
    amounts: ['openingBalance', 'expectedMonthly'],
    creates: null,
    alone: false,
    example: {
      loan: 'informal-loan',
      name: null,
      counterparty: null,
      direction: null,
      openingBalance: null,
      start: null,
      note: 'Checked',
      expectedMonthly: 100,
      expectedFrom: '2026-04-01',
      expectedDay: 15,
    },
  },
  {
    name: 'delete-informal-loan',
    about: 'Deletes an informal loan with its movements, once no movement of it is one someone else paid for you.',
    input: inputOf({ loan: TEXT }),
    refs: { loan: INFORMAL_LOAN_RECORDS.name },
    creates: null,
    alone: false,
    example: { loan: 'informal-loan' },
  },
  {
    name: 'add-movement',
    about: 'A dated change to what an informal loan owes, on or after its start. amount is above zero, and kind gives its direction.',
    input: inputOf({ loan: TEXT, date: TEXT, kind: { type: 'string', enum: [...MOVEMENT_KINDS] }, amount: NUMBER, note: TEXT }),
    refs: { loan: INFORMAL_LOAN_RECORDS.name },
    amounts: ['amount'],
    creates: null,
    alone: false,
    example: { loan: 'informal-loan', date: '2026-10-15', kind: 'repaid', amount: 200, note: '' },
  },
  {
    name: 'change-movement',
    about: 'Fixes a movement. Null leaves a field as it is. A movement someone else paid for you takes only a new note, since its entry in Spending keeps the rest.',
    input: inputOf({ movement: TEXT, date: TEXT_OR_NULL, kind: choiceOrNull(MOVEMENT_KINDS), amount: NUMBER_OR_NULL, note: TEXT_OR_NULL }),
    refs: { movement: MOVEMENT_RECORDS.name },
    amounts: ['amount'],
    creates: null,
    alone: false,
    example: { movement: 'movement', date: null, kind: null, amount: 250, note: null },
  },
  {
    name: 'delete-movement',
    about: 'Deletes a movement, but not one someone else paid for you, which goes when its entry in Spending does.',
    input: inputOf({ movement: TEXT }),
    refs: { movement: MOVEMENT_RECORDS.name },
    creates: null,
    alone: false,
    example: { movement: 'movement' },
  },
]

/** Every change the chat can propose in Loans. A field that is not listed here cannot be proposed, whatever a model asks. */
export const LOANS_OPERATIONS: readonly AssistantOperation[] = [...LOAN_OPERATIONS, ...OFFER_OPERATIONS]

/** An amount above zero, as every Loans form asks. */
function positiveOf(amount: number, what: string): Money {
  const cents = moneyOf(amount)
  if (cents <= 0) throw new StepRefused(words.refusals.aboveZero(what))
  return cents
}

function rateOf(text: string): YearlyRate {
  const rate = typedRate(text)
  if (rate === null) throw new StepRefused(words.refusals.notARate(text))
  return rate
}

/** The subsidy the fields give, through the subsidy dialog's own check in the words of the loan's repayment, or null for none. */
function subsidyOf(monthly: number | null, payer: string, firstInstalment: number | null, instalments: number | null, loan: Pick<BankLoan, 'instalments' | 'repayment'>): LoanSubsidy | null {
  if (monthly === null) return null
  const texts = { monthly: amountText(monthly), payer, firstInstalment: countText(firstInstalment), instalments: countText(instalments) }
  const typed = typedSubsidy(texts, loan.instalments)
  refuseOnErrors(subsidyErrors(typed.faults, loan.instalments, bankWordsFor(loan.repayment).subsidyFaults))
  return typed.subsidy
}

/** A part a step names in percent, as the loan's edit page reads its field, kept as it is for null. A part of 100 is all of it, which the loan keeps as no part. */
function partOf(named: number | null, kept: Percent | undefined): Percent | undefined {
  if (named === null) return kept
  const part = typedPart(String(named))
  if (part === null) throw new StepRefused(words.refusals.sharePercent)
  return isWhole(part) ? undefined : part
}

/** A part a step names in percent as the share dialog's field holds it, or the part it has for null. */
function partText(named: number | null, kept: Percent): string {
  return String(named ?? writtenPercent(kept))
}

/** The loan's terms the texts give, through the edit page's own check, with its name, subsidy, your part and note. */
function loanOf(texts: LoanTermsTexts, name: string, subsidy: LoanSubsidy | null, share: Percent | undefined, note: string): Omit<BankLoan, 'id'> {
  if (name.trim() === '') throw new StepRefused(words.refusals.bankLoanNeedsName)
  const typed = typedLoanTerms(texts)
  refuseOnErrors(loanTermsErrors(typed.faults))
  return { ...typed.terms!, name, subsidy, ...(share === undefined ? {} : { share }), note }
}

/** The day and part the fields give for a change of the loan's part, through the share dialog's own check. */
function shareTermsOf(texts: PartChangeTexts, loanBook: Pick<BankLoanBook, 'loan' | 'shares'>, editing: LoanShare | null): PartChange {
  const typed = typedPartChange(texts, loanBook.loan.drawdown, loanBook.shares, editing?.id ?? null)
  refuseOnErrors(shareChangeErrors(typed.faults))
  return typed.change!
}

/** The expected plan the fields give over what the loan had, through the informal loan's edit page's own check, or null for none. */
function expectedOf(field: Readonly<Record<string, never>>, kept: ExpectedPlan | null, start: CivilDate): ExpectedPlan | null {
  const [monthly, from, day] = [field['expectedMonthly'] as number | null, field['expectedFrom'] as string | null, field['expectedDay'] as number | null]
  if (monthly === null && from === null && day === null) return kept
  if (monthly === 0) return null
  const planned = {
    monthly: monthly === null ? kept?.monthly : moneyOf(monthly),
    from: from === null ? kept?.from : dayOf(from),
  }
  const said = words.refusals
  if (planned.monthly === undefined || planned.from === undefined) throw new StepRefused(said.expectedPlanFields)
  const { expected, faults } = checkedExpectedPlan(planned.monthly, planned.from, day ?? kept?.day ?? dayOfMonth(planned.from), start)
  if (faults.monthly) throw new StepRefused(said.expectedMonthlyAboveZero)
  if (faults.from) throw new StepRefused(said.expectedFromAfterStart)
  if (faults.day) throw new StepRefused(said.expectedDay)
  return expected
}

/** The informal loan the fields give, with the name the dialog asks for. */
function namedInformalLoan(fields: Omit<InformalLoan, 'id'>): Omit<InformalLoan, 'id'> {
  if (fields.name.trim() === '') throw new StepRefused(words.refusals.informalLoanNeedsName)
  return fields
}

/** The change a try saves, checked as What if checks it: a payment on or after the payout, and a rate or term from a due date still to come. */
function triedChangeOf(book: BankLoanBook, field: Readonly<Record<string, never>>, day: CivilDate): TriedChange {
  const date = dayOf(field['date'])
  if (field['kind'] === 'extra-payment') {
    if (field['amount'] === null || field['effect'] === null) throw new StepRefused(words.refusals.extraPaymentFields)
    if (date < book.loan.drawdown) throw new StepRefused(words.refusals.extraPaymentAfterPayout)
    return { kind: 'extra-payment', date, amount: positiveOf(field['amount'], 'amount'), effect: choiceOf(EXTRA_PAYMENT_EFFECTS, field['effect'], 'effect')! }
  }
  if (!comingDues(book, day).some((row) => row.date === date)) throw new StepRefused(words.refusals.dueStillToCome)
  if (field['kind'] === 'rate-change') {
    if (field['rate'] === null) throw new StepRefused(words.refusals.rateChangeNeedsRate)
    return triedRate(book, date, rateOf(field['rate']))
  }
  const left = instalmentsLeftFrom(book, day, date)
  const instalments = field['instalments'] as number | null
  if (instalments === null || !Number.isInteger(instalments) || instalments < 1 || instalments >= left) throw new StepRefused(words.refusals.instalmentsBelow(left))
  return { kind: 'term-change', from: date, instalments }
}

/**
 * Plans the steps into one write, in order, through the screens' own write functions. A `$` name stands for a loan an earlier step added.
 * It gives the instalment each loan, rate period or offer printed, by the id of what the card writes, for the card to set beside Kuna's.
 */
function planned(unit: UnitOfWork, { workbook, records }: OpenBooks<LoansBooks>, steps: readonly ProposalStep[]): ReadonlyMap<string, Money> {
  const book: LoanBook = workbook
  const made = new Map<string, string>()
  const printed = new Map<string, Money>()
  const addedLoans: BankLoan[] = []
  const addedInformal: InformalLoan[] = []
  const addedShares: LoanShare[] = []
  const idOf = (value: unknown): string => {
    const text = String(value)
    return made.get(text) ?? text
  }
  const bankLoanOf = (value: unknown): BankLoan => found([...book.readings.bankLoans.facts, ...addedLoans], idOf(value))
  const bankBookOf = (value: unknown): BankLoanBook => {
    const id = idOf(value)
    const loanBook = book.bankLoans.find((candidate) => candidate.loan.id === id)
    if (loanBook !== undefined) return loanBook
    throw new StepRefused(addedLoans.some((loan) => loan.id === id) ? words.refusals.addedLoanOnLaterCard : words.refusals.bankLoanGone)
  }
  const informalOf = (value: unknown): InformalLoan => found([...book.readings.informalLoans.facts, ...addedInformal], idOf(value))
  const scenarioOf = (value: unknown): ScenarioBook => {
    const id = idOf(value)
    const scenario = book.scenarios.find((candidate) => candidate.scenario.id === id)
    if (scenario === undefined) throw new StepRefused(words.refusals.scenarioGone)
    return scenario
  }
  const printedBy = (id: string, amount: number | null): void => {
    const instalment = printedInstalmentOf(amount)
    if (instalment !== null) printed.set(id, instalment)
  }
  const day = today()
  const entries = movementEntries()
  const entryOwningOn = (loan: InformalLoan) =>
    owningEntryAmong(
      entries,
      book.readings.movements.facts.filter((movement) => movement.loan === loan.id),
    )

  for (const { operation, input, as, figures } of steps) {
    refuseOtherCurrency(figures, EURO)
    // The chat checked the input against this operation's schema, so each field has the type the schema gives it.
    const field = input as Readonly<Record<string, never>>
    switch (operation) {
      case 'add-bank-loan': {
        const texts: LoanTermsTexts = {
          lender: field['lender'],
          principal: amountText(field['principal']),
          drawdown: field['drawdown'],
          firstInstalment: field['firstInstalment'],
          instalments: countText(field['instalments']),
          interimAmount: amountText(field['interimAmount']),
          interimDate: field['interimDate'] ?? '',
          repayment: field['repayment'],
        }
        const subsidy = subsidyOf(field['subsidyMonthly'], field['subsidyPayer'], field['subsidyFirstInstalment'], field['subsidyInstalments'], {
          instalments: field['instalments'],
          repayment: field['repayment'],
        })
        const loan = newBankLoan(loanOf(texts, field['name'], subsidy, partOf(field['share'], undefined), field['note']))
        unit.of(BANK_LOAN_WRITES).add(loan)
        unit.of(RATE_PERIOD_WRITES).add(newRatePeriod({ loan: loan.id, from: loan.firstInstalment, rate: rateOf(field['rate']), rateType: field['rateType'], note: field['rateNote'] }))
        addedLoans.push(loan)
        if (as !== null) made.set(as, loan.id)
        printedBy(loan.id, field['bankInstalment'])
        break
      }
      case 'change-bank-loan': {
        const loanBook = bankBookOf(field['loan'])
        const before = loanBook.loan
        const kept = loanTermsTexts(before)
        const interimGone = field['interimAmount'] === 0
        const texts: LoanTermsTexts = {
          lender: field['lender'] ?? kept.lender,
          principal: field['principal'] === null ? kept.principal : amountText(field['principal']),
          drawdown: field['drawdown'] ?? kept.drawdown,
          firstInstalment: field['firstInstalment'] ?? kept.firstInstalment,
          instalments: field['instalments'] === null ? kept.instalments : countText(field['instalments']),
          interimAmount: interimGone ? '' : field['interimAmount'] === null ? kept.interimAmount : amountText(field['interimAmount']),
          interimDate: interimGone ? '' : (field['interimDate'] ?? kept.interimDate),
          repayment: choiceOf(REPAYMENTS, field['repayment'], 'repayment') ?? kept.repayment,
        }
        const after: BankLoan = { ...newBankLoan(loanOf(texts, field['name'] ?? before.name, before.subsidy, partOf(field['share'], before.share), field['note'] ?? before.note)), id: before.id }
        unit.of(BANK_LOAN_WRITES).change(before, after)
        printedBy(after.id, field['bankInstalment'])
        const firstPeriod = loanBook.ratePeriods.find((period) => period.from === before.firstInstalment) ?? null
        if (firstPeriod !== null && after.firstInstalment !== before.firstInstalment) unit.of(RATE_PERIOD_WRITES).change(firstPeriod, { ...firstPeriod, from: after.firstInstalment })
        break
      }
      case 'delete-bank-loan':
        removeBankLoan(unit, records, bankBookOf(field['loan']).loan)
        break
      case 'set-subsidy': {
        const loan = bankBookOf(field['loan']).loan
        const kept = subsidyTexts(loan.subsidy)
        const subsidy =
          field['monthly'] === null
            ? null
            : subsidyOf(field['monthly'], field['payer'] ?? kept.payer, field['firstInstalment'] ?? Number(kept.firstInstalment), field['instalments'] ?? Number(kept.instalments), loan)
        if (subsidy === null && loan.subsidy === null) throw new StepRefused(words.refusals.noSubsidy)
        unit.of(BANK_LOAN_WRITES).change(loan, { ...loan, subsidy })
        break
      }
      case 'add-rate-period': {
        const loan = bankLoanOf(field['loan'])
        const period = newRatePeriod({ loan: loan.id, from: dayOf(field['from']), rate: rateOf(field['rate']), rateType: field['rateType'], note: field['note'] })
        unit.of(RATE_PERIOD_WRITES).add(period)
        printedBy(period.id, field['bankInstalment'])
        break
      }
      case 'change-rate-period': {
        const before = found(book.readings.ratePeriods.facts, idOf(field['period']))
        const after: RatePeriod = {
          ...before,
          from: field['from'] === null ? before.from : dayOf(field['from']),
          rate: field['rate'] === null ? before.rate : rateOf(field['rate']),
          rateType: choiceOf(RATE_TYPES, field['rateType'], 'rateType') ?? before.rateType,
          note: field['note'] ?? before.note,
        }
        unit.of(RATE_PERIOD_WRITES).change(before, after)
        printedBy(after.id, field['bankInstalment'])
        break
      }
      case 'delete-rate-period':
        unit.of(RATE_PERIOD_WRITES).remove(found(book.readings.ratePeriods.facts, idOf(field['period'])))
        break
      case 'add-extra-payment': {
        const loan = bankLoanOf(field['loan'])
        unit.of(EXTRA_PAYMENT_WRITES).add(newExtraPayment({ loan: loan.id, date: dayOf(field['date']), amount: positiveOf(field['amount'], 'amount'), effect: field['effect'] }))
        break
      }
      case 'change-extra-payment': {
        const before = found(book.readings.extraPayments.facts, idOf(field['payment']))
        const after: ExtraPayment = {
          ...before,
          date: field['date'] === null ? before.date : dayOf(field['date']),
          amount: field['amount'] === null ? before.amount : positiveOf(field['amount'], 'amount'),
          effect: choiceOf(EXTRA_PAYMENT_EFFECTS, field['effect'], 'effect') ?? before.effect,
        }
        unit.of(EXTRA_PAYMENT_WRITES).change(before, after)
        break
      }
      case 'delete-extra-payment':
        unit.of(EXTRA_PAYMENT_WRITES).remove(found(book.readings.extraPayments.facts, idOf(field['payment'])))
        break
      case 'add-late-instalment':
      case 'change-late-instalment': {
        const before = operation === 'change-late-instalment' ? found(book.readings.lateInstalments.facts, idOf(field['late'])) : null
        const loanBook = bankBookOf(before === null ? field['loan'] : before.loan)
        const due = field['due'] === null ? before!.due : dayOf(field['due'])
        const paid = field['paid'] === null ? before!.paid : dayOf(field['paid'])
        if (!lateDues(loanBook, day, before).some((row) => row.date === due)) throw new StepRefused(words.refusals.lateDue)
        if (!paidLate(due, paid)) throw new StepRefused(words.refusals.paidAfterDue)
        if (before === null) unit.of(LATE_INSTALMENT_WRITES).add(newLateInstalment({ loan: loanBook.loan.id, due, paid }))
        else unit.of(LATE_INSTALMENT_WRITES).change(before, { ...before, due, paid })
        break
      }
      case 'add-loan-share': {
        const loan = bankLoanOf(field['loan'])
        const shares = [...(book.bankLoans.find((candidate) => candidate.loan.id === loan.id)?.shares ?? []), ...addedShares.filter((change) => change.loan === loan.id)]
        const terms = shareTermsOf({ from: field['from'], share: String(field['share']) }, { loan, shares }, null)
        const change = newLoanShare({ loan: loan.id, ...terms, note: field['note'] })
        unit.of(LOAN_SHARE_WRITES).add(change)
        addedShares.push(change)
        break
      }
      case 'change-loan-share': {
        const before = found(book.readings.loanShares.facts, idOf(field['shareChange']))
        const texts = { from: (field['from'] as string | null) ?? before.from, share: partText(field['share'], before.share) }
        const terms = shareTermsOf(texts, bankBookOf(before.loan), before)
        unit.of(LOAN_SHARE_WRITES).change(before, { ...before, ...terms, note: ((field['note'] as string | null) ?? before.note).trim() })
        break
      }
      case 'delete-loan-share':
        unit.of(LOAN_SHARE_WRITES).remove(found(book.readings.loanShares.facts, idOf(field['shareChange'])))
        break
      case 'delete-late-instalment':
        unit.of(LATE_INSTALMENT_WRITES).remove(found(book.readings.lateInstalments.facts, idOf(field['late'])))
        break
      case 'save-try': {
        const loanBook = bankBookOf(field['loan'])
        if (loanBook.plan === null) throw new StepRefused(words.refusals.noPlan)
        const change = triedChangeOf(loanBook, field, day)
        const scenario = newLoanScenario({ name: tryName(change, loanBook.loan.repayment), start: { kind: 'loan', loan: loanBook.loan.id } })
        saveScenario(unit, records, scenario, [change], null)
        break
      }
      case 'copy-scenario': {
        const scenario = scenarioOf(field['scenario'])
        const name = (field['name'] as string | null)?.trim() || scenarioWords.copyName(scenario.scenario.name)
        copyScenario(unit, scenario, name)
        break
      }
      case 'delete-scenario':
        removeScenario(unit, records, scenarioOf(field['scenario']).scenario)
        break
      case 'add-informal-loan': {
        const start = dayOf(field['start'])
        const fields = {
          name: field['name'],
          counterparty: field['counterparty'],
          direction: field['direction'],
          openingBalance: moneyOf(field['openingBalance']),
          start,
          note: field['note'],
          expected: expectedOf(field, null, start),
        }
        const loan = newInformalLoan(namedInformalLoan(fields))
        unit.of(INFORMAL_LOAN_WRITES).add(loan)
        addedInformal.push(loan)
        if (as !== null) made.set(as, loan.id)
        break
      }
      case 'change-informal-loan': {
        const before = found(book.readings.informalLoans.facts, idOf(field['loan']))
        const start = field['start'] === null ? before.start : dayOf(field['start'])
        const fields = {
          name: field['name'] ?? before.name,
          counterparty: field['counterparty'] ?? before.counterparty,
          direction: choiceOf(LOAN_DIRECTIONS, field['direction'], 'direction') ?? before.direction,
          openingBalance: field['openingBalance'] === null ? before.openingBalance : moneyOf(field['openingBalance']),
          start,
          note: field['note'] ?? before.note,
          expected: expectedOf(field, before.expected, start),
        }
        const owner = fields.direction === before.direction ? null : entryOwningOn(before)
        if (owner !== null) throw new StepRefused(words.refusals.directionWithEntry(owner.payee))
        unit.of(INFORMAL_LOAN_WRITES).change(before, { ...newInformalLoan(namedInformalLoan(fields)), id: before.id })
        break
      }
      case 'delete-informal-loan': {
        const loan = found(book.readings.informalLoans.facts, idOf(field['loan']))
        const owner = entryOwningOn(loan)
        if (owner !== null) throw new StepRefused(words.refusals.loanWithEntry(owner.payee))
        removeInformalLoan(unit, records, loan)
        break
      }
      case 'add-movement': {
        const loan = informalOf(field['loan'])
        unit.of(MOVEMENT_WRITES).add(newMovement({ loan: loan.id, date: dayOf(field['date']), kind: field['kind'], amount: positiveOf(field['amount'], 'amount'), note: field['note'] }))
        break
      }
      case 'change-movement': {
        const before = found(book.readings.movements.facts, idOf(field['movement']))
        const after = {
          ...before,
          date: field['date'] === null ? before.date : dayOf(field['date']),
          kind: choiceOf(MOVEMENT_KINDS, field['kind'], 'kind') ?? before.kind,
          amount: field['amount'] === null ? before.amount : positiveOf(field['amount'], 'amount'),
          note: field['note'] ?? before.note,
        }
        const owner = owningEntry(entries, before)
        if (owner !== null && (after.date !== before.date || after.kind !== before.kind || after.amount !== before.amount)) throw new StepRefused(words.refusals.movementOfEntry(owner.payee))
        unit.of(MOVEMENT_WRITES).change(before, after)
        break
      }
      case 'delete-movement': {
        const movement = found(book.readings.movements.facts, idOf(field['movement']))
        const owner = owningEntry(entries, movement)
        if (owner !== null) throw new StepRefused(words.refusals.movementOfEntry(owner.payee))
        unit.of(MOVEMENT_WRITES).remove(movement)
        break
      }
      default: {
        const scenario = planOfferStep(unit, records, book, operation, field, day, idOf)
        if (scenario === null) throw new StepRefused(words.refusals.noSuchOperation)
        printedBy(scenario, field['bankInstalment'])
      }
    }
  }
  return printed
}

/** How a card reaches the Loans file's records, by the part that holds each kind. */
const LOANS_CARD_RECORDS = partsAccess<LoansRecords>(LOAN_PARTS, codecOfLoansKind)

/** How the chat's steps become one write of the Loans file. Beside the count of the card's warnings, the model hears what to check when an instalment differs. */
function loansWork(appName: string): ProposalWork<LoansBooks, never, ReadonlyMap<string, Money>> {
  return {
    appName,
    plan: planned,
    card: (checked, { workbook, records }, printed) => {
      const { groups, instalmentsDiffering } = loansCardOf(checked, workbook, readLoanBook(recordsAfter(records, LOANS_CARD_RECORDS, checked)), printed)
      return { groups, outside: [], toCheck: instalmentsToCheck(instalmentsDiffering) }
    },
  }
}

function instalmentsToCheck(differing: number): string | null {
  return differing === 0 ? null : plural(words.proposals.instalmentsToCheck(differing), differing)
}

type LoansStore = Pick<WorkbookStore<LoansBooks>, 'state' | 'check' | 'write' | 'undo'>

/** The changes the chat can propose and their dry run, over the app's own store, which `app.ts` hands in. */
export function loansProposer(store: LoansStore, file: BrowserFile): AppProposer {
  return withBrowserFileCards({ operations: LOANS_OPERATIONS, readsBooks: true, check: proposedWrites(store, loansWork(file.appName)).check }, file)
}

/** Writes a proposal as it was checked, in one write with one Undo. A record changed since refuses this proposal alone. */
export function loansAcceptance(store: LoansStore, file: BrowserFile): AppAcceptance {
  return acceptingBrowserFileCards({ accept: proposedWrites(store, loansWork(file.appName)).accept }, file)
}
