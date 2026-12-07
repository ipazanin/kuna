import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { bookFaultIn, choiceIn, dependentRefusalIn, en as storedEn, hr as storedHr, labelInWords } from '../../../../shared/storage/application/words'
import type { LabelChoices } from '../../../../shared/storage/application/words'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { isBookFault } from '../../../../shared/storage/domain/storedFields'
import type { DependentRefusal } from '../../../../shared/storage/domain/writeRules'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { LoanBookProblem } from '../domain/loanBookProblem'
import { hr as recordHr } from '../domain/words'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A field keeps its name as the file stores it, such as first_instalment.
// English keeps the file's dates, and Croatian writes them its own way.

/** A problem the Loans file's reading finds, in one language's words. */
function loanBookProblemIn(said: typeof en.problems, problem: LoanBookProblem): string {
  if (isBookFault(problem)) return bookFaultIn(said.faults, problem)
  switch (problem.kind) {
    case 'not-a-count':
      return said.notACount(problem.field, problem.text)
    case 'interim-outside':
      return said.interimOutside(problem.date, problem.drawdown, problem.firstInstalment)
    case 'payer-without-subsidy':
      return said.payerWithoutSubsidy
    case 'subsidy-incomplete':
      return said.subsidyIncomplete
    case 'subsidy-past-end':
      return said.subsidyPastEnd(problem.last)
    case 'first-not-after-drawdown':
      return said.firstNotAfterDrawdown(problem.firstInstalment, problem.drawdown)
    case 'too-many-instalments':
      return said.tooManyInstalments(problem.most)
    case 'not-a-rate':
      return said.notARate(problem.field, problem.text)
    case 'paid-not-after-due':
      return said.paidNotAfterDue(problem.paid, problem.due)
    case 'opening-below-zero':
      return said.openingBelowZero
    case 'expected-incomplete':
      return said.expectedIncomplete
    case 'not-a-day-of-month':
      return said.notADayOfMonth(problem.field, problem.text)
    case 'expected-before-start':
      return said.expectedBeforeStart(problem.from, problem.start)
    case 'cost-below-zero':
      return said.costBelowZero(problem.field)
    case 'offer-fields-on-loan':
      return said.offerFieldsOnLoan(problem.fields.join(', '))
    case 'no-bank-loan':
      return said.noBankLoan
    case 'no-informal-loan':
      return said.noInformalLoan
    case 'no-scenario':
      return said.noScenario
    case 'not-a-due-date':
      return said.notADueDate(problem.field, problem.date, problem.loan)
    case 'rate-shares-day':
      return said.rateSharesDay(problem.loan, problem.from)
    case 'leaves-without-rate':
      return said.leavesWithoutRate(problem.from, problem.loan, problem.firstInstalment)
    case 'before-drawdown':
      return said.beforeDrawdown(problem.date, problem.loan, problem.drawdown)
    case 'share-before-drawdown':
      return said.shareBeforeDrawdown(problem.from, problem.loan, problem.drawdown)
    case 'share-changes-same-day':
      return said.shareChangesSameDay(problem.loan, problem.from)
    case 'no-plan':
      return said.noPlan(problem.firstInstalment)
    case 'late-shares-due':
      return said.lateSharesDue(problem.loan, problem.due)
    case 'before-start':
      return said.beforeStart(problem.date, problem.loan, problem.start)
    case 'second-move':
      return said.secondMove(problem.scenario)
  }
}

export const en = {
  /** Why the Loans file's reading leaves a record out or doubts it. */
  problems: {
    faults: storedEn.faults,
    notACount: (name: string, text: string) => `${name} "${text}" is not a whole number above zero`,
    interimOutside: (date: CivilDate, drawdown: CivilDate, firstInstalment: CivilDate) =>
      `interim_interest_date ${date} is not from the drawdown ${drawdown} to the first instalment ${firstInstalment}`,
    payerWithoutSubsidy: 'subsidy_payer names a payer of no subsidy',
    subsidyIncomplete: 'subsidy_monthly, subsidy_first_instalment and subsidy_instalments go together, and not all are filled',
    subsidyPastEnd: (lastInstalment: number) => `the subsidy runs past instalment ${lastInstalment}, the loan's last`,
    firstNotAfterDrawdown: (firstInstalment: CivilDate, drawdown: CivilDate) => `first_instalment ${firstInstalment} is not after the drawdown ${drawdown}`,
    tooManyInstalments: (most: number) => `more than ${most} instalments`,
    notARate: (name: string, text: string) => `${name} "${text}" is not a yearly percent with at most four decimals, such as 3.18`,
    paidNotAfterDue: (paid: CivilDate, due: CivilDate) => `paid ${paid} is not after the due date ${due}`,
    openingBelowZero: 'opening_balance is below zero',
    expectedIncomplete: 'expected_monthly, expected_from and expected_day go together, and not all are filled',
    notADayOfMonth: (name: string, text: string) => `${name} "${text}" is not a day of the month from 1 to 31`,
    expectedBeforeStart: (from: CivilDate, start: CivilDate) => `expected_from ${from} is before the loan starts on ${start}`,
    costBelowZero: (name: string) => `${name} is below zero`,
    offerFieldsOnLoan: (names: string) => `a scenario of a bank loan holds no offer terms, but it fills ${names}`,
    noBankLoan: 'names no bank loan in the file',
    noInformalLoan: 'names no informal loan in the file',
    noScenario: 'names no scenario in the file',
    notADueDate: (field: 'from' | 'due', date: CivilDate, loan: string) => `${field} ${date} is not a due date of "${loan}"`,
    rateSharesDay: (loan: string, from: CivilDate) => `another rate period of "${loan}" starts on ${from} too`,
    leavesWithoutRate: (from: CivilDate, loan: string, firstInstalment: CivilDate) => `from ${from} leaves the instalments of "${loan}" from ${firstInstalment} without a rate`,
    beforeDrawdown: (date: CivilDate, loan: string, drawdown: CivilDate) => `date ${date} is before "${loan}" was drawn on ${drawdown}`,
    shareBeforeDrawdown: (from: CivilDate, loan: string, drawdown: CivilDate) => `from ${from} is before "${loan}" was drawn on ${drawdown}`,
    shareChangesSameDay: (loan: string, from: CivilDate) => `another share change of "${loan}" is from ${from} too`,
    noPlan: (firstInstalment: CivilDate) => `no rate period starts at its first instalment on ${firstInstalment}, so its plan cannot be worked out`,
    lateSharesDue: (loan: string, due: CivilDate) => `another late instalment of "${loan}" names the due date ${due} too`,
    beforeStart: (date: CivilDate, loan: string, start: CivilDate) => `date ${date} is before "${loan}" starts on ${start}`,
    secondMove: (scenario: string) => `another change of "${scenario}" is a move too, and a scenario moves once`,
  },
  bookProblem: (problem: LoanBookProblem): string => loanBookProblemIn(en.problems, problem),
  writeRefusal: (refusal: DependentRefusal<LoanBookProblem>): string => dependentRefusalIn(storedEn.refusals, refusal, en.bookProblem, loansLabelInWords),
}

export const hr: Translation<typeof en> = {
  problems: {
    faults: storedHr.faults,
    notACount: (name, text) => `${name} „${text}” nije cijeli broj veći od nule`,
    interimOutside: (date, drawdown, firstInstalment) => `interim_interest_date ${dayLabel(date)} nije između isplate ${dayLabel(drawdown)} i prve rate ${dayLabel(firstInstalment)}`,
    payerWithoutSubsidy: 'subsidy_payer navodi platitelja, a subvencije nema',
    subsidyIncomplete: 'subsidy_monthly, subsidy_first_instalment i subsidy_instalments idu zajedno, a nisu sva popunjena',
    subsidyPastEnd: (lastInstalment) => `subvencija traje dulje od ${lastInstalment}. rate, posljednje rate kredita`,
    firstNotAfterDrawdown: (firstInstalment, drawdown) => `first_instalment ${dayLabel(firstInstalment)} nije nakon isplate ${dayLabel(drawdown)}`,
    tooManyInstalments: (most) => `više od ${most} rata`,
    notARate: (name, text) => `${name} „${text}” nije godišnji postotak s najviše četiri decimale, na primjer 3.18`,
    paidNotAfterDue: (paid, due) => `plaćeno ${dayLabel(paid)}, a to nije nakon dospijeća ${dayLabel(due)}`,
    openingBelowZero: 'opening_balance je manji od nule',
    expectedIncomplete: 'expected_monthly, expected_from i expected_day idu zajedno, a nisu sva popunjena',
    notADayOfMonth: (name, text) => `${name} „${text}” nije dan u mjesecu od 1 do 31`,
    expectedBeforeStart: (from, start) => `expected_from ${dayLabel(from)} je prije početka pozajmice ${dayLabel(start)}`,
    costBelowZero: (name) => `polje ${name} je manje od nule`,
    offerFieldsOnLoan: (names) => `scenarij kredita nema uvjete ponude, a popunjeno je: ${names}`,
    noBankLoan: 'u datoteci nema kredita koji navodi',
    noInformalLoan: 'u datoteci nema pozajmice koju navodi',
    noScenario: 'u datoteci nema scenarija koji navodi',
    notADueDate: (field, date, loan) => `${field} ${dayLabel(date)} nije dospijeće kredita „${loan}”`,
    rateSharesDay: (loan, from) => `i drugo razdoblje kamatne stope kredita „${loan}” počinje ${dayLabel(from)}`,
    leavesWithoutRate: (from, loan, firstInstalment) => `from ${dayLabel(from)} ostavlja rate kredita „${loan}” od ${dayLabel(firstInstalment)} bez kamatne stope`,
    beforeDrawdown: (date, loan, drawdown) => `datum ${dayLabel(date)} je prije isplate kredita „${loan}” ${dayLabel(drawdown)}`,
    shareBeforeDrawdown: (from, loan, drawdown) => `from ${dayLabel(from)} je prije isplate kredita „${loan}” ${dayLabel(drawdown)}`,
    shareChangesSameDay: (loan, from) => `i druga promjena udjela kredita „${loan}” vrijedi od ${dayLabel(from)}`,
    noPlan: (firstInstalment) => `nijedno razdoblje kamatne stope ne počinje s prvom ratom ${dayLabel(firstInstalment)}, pa se otplatni plan ne može izračunati`,
    lateSharesDue: (loan, due) => `i druga zakašnjela rata kredita „${loan}” navodi dospijeće ${dayLabel(due)}`,
    beforeStart: (date, loan, start) => `datum ${dayLabel(date)} je prije početka pozajmice „${loan}” ${dayLabel(start)}`,
    secondMove: (scenario) => `i druga promjena scenarija „${scenario}” je prelazak u drugu banku, a scenarij ima najviše jedan`,
  },
  bookProblem: (problem) => loanBookProblemIn(hr.problems, problem),
  writeRefusal: (refusal) => dependentRefusalIn(storedHr.refusals, refusal, hr.bookProblem, loansLabelInWords),
}

export const words = language === 'hr' ? hr : en

/** How a movement's and a scenario change's kind read in a record's label. English keeps them as the file stores them. */
const CROATIAN_LABEL_CHOICES: LabelChoices = {
  'movement-kind': (text) => choiceIn(recordHr.kinds, text)?.toLowerCase() ?? null,
  'change-kind': (text) => choiceIn(recordHr.changeKinds, text)?.toLowerCase() ?? null,
}

/** A Loans record's label in the language on screen. */
export function loansLabelInWords(label: RecordLabel): string {
  return labelInWords(label, language === 'hr' ? CROATIAN_LABEL_CHOICES : {})
}
