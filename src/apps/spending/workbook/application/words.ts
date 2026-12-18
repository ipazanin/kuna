import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import type { MonthKey } from '../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { plainAmount } from '../../../../shared/money/money'
import { bookFaultIn, dependentRefusalIn, en as storedEn, hr as storedHr, labelInWords } from '../../../../shared/storage/application/words'
import { isBookFault } from '../../../../shared/storage/domain/storedFields'
import { language } from '../../../../shared/text/language'
import { listInWords } from '../../../../shared/text/listInWords'
import { plural } from '../../../../shared/text/translation'
import type { Translation } from '../../../../shared/text/translation'
import type { DueProblem } from '../domain/budget'
import type { PaidForYouProblem } from '../domain/paidForYou'
import type { SharedCostProblem } from '../domain/sharedCostReading'
import type { SpendingBookProblem } from '../domain/spendingBookProblem'
import type { SpendingWriteRefusal } from '../domain/spendingWriteRefusal'
import type { PayeeProblem } from '../../payees/domain/payeeDetails'
import type { MemberProblem } from '../../sharedCosts/domain/sharedCostMembers'
import type { ShortcutPartProblem } from '../../shortcuts/domain/shortcuts'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A field keeps its name as the file stores it, such as opened_on.
// An entry is unos, and a limit ograničenje. English keeps the file's dates and months, and Croatian writes them its own way.

type ProblemWords = typeof en.problems

function shortcutPartIn(said: ProblemWords, problem: ShortcutPartProblem): string {
  switch (problem) {
    case 'zero':
      return said.amountIsZero
    case 'mixed-ways':
      return said.shortcutMixedWays
    case 'unknown-category':
      return said.noCategory
    case 'between-accounts':
      return said.shortcutBetweenAccounts
    case 'shared-cost':
      return said.sharedCostCategoryAlone
    case 'unknown-label':
      return said.shortcutNoLabel
  }
}

function sharedCostIn(said: ProblemWords, problem: SharedCostProblem): string {
  switch (problem) {
    case 'no-category':
      return said.noCategory
    case 'not-spending-or-income':
      return said.sharedCostNotSpendingOrIncome
    case 'unknown-label':
      return said.shortcutNoLabel
    case 'unknown-event':
      return said.sharedCostNoEvent
  }
}

function memberIn(said: ProblemWords, problem: MemberProblem): string {
  switch (problem) {
    case 'no-row':
      return said.memberNoRow
    case 'not-filed-in':
      return said.memberNotFiledIn
    case 'linked':
      return said.memberLinked
    case 'unknown':
      return said.memberNoSharedCost
    case 'without-shared-cost':
      return said.sharedCostCategoryAlone
  }
}

/** A payee's problem in one language's words, which the file's reading and a refused payee write both say. */
function payeeProblemIn(said: ProblemWords, problem: PayeeProblem): string {
  switch (problem.kind) {
    case 'no-name':
      return said.payeeNoName
    case 'name-taken':
      return said.payeeNameTaken(problem.name, problem.holder)
    case 'not-an-iban':
      return said.payeeNotAnIban(problem.iban)
    case 'iban-taken':
      return said.payeeIbanTaken(problem.iban, problem.holder)
    case 'not-an-oib':
      return said.payeeNotAnOib(problem.taxId)
  }
}

/** A problem the Spending file's reading finds, in one language's words. */
function spendingBookProblemIn(said: ProblemWords, problem: SpendingBookProblem): string {
  if (isBookFault(problem)) return bookFaultIn(said.faults, problem)
  switch (problem.kind) {
    case 'not-a-currency':
      return said.notACurrency(problem.text)
    case 'bank-on-cash':
      return said.bankOnCash
    case 'iban-on-cash':
      return said.ibanOnCash
    case 'sources-on-cash':
      return said.sourcesOnCash
    case 'not-sources':
      return said.notSources(problem.text)
    case 'not-cards':
      return said.notCards(problem.text)
    case 'cards-on-cash':
      return said.cardsOnCash
    case 'bank-link-without-iban':
      return said.bankLinkWithoutIban
    case 'not-a-flag':
      return said.notAFlag(problem.field, problem.text)
    case 'not-a-whole-number':
      return said.notAWholeNumber(problem.field, problem.text)
    case 'not-a-link':
      return said.notALink(problem.text)
    case 'not-a-rule-link':
      return said.notARuleLink(problem.text)
    case 'iban-shared':
      return said.ibanShared(listInWords(problem.accounts), problem.iban, problem.currency)
    case 'fixed-with-parent':
      return said.fixedWithParent
    case 'fixed-shared':
      return said.fixedShared(problem.fixed)
    case 'no-parent':
      return said.noParent
    case 'parent-has-parent':
      return said.parentHasParent
    case 'parent-of-other-kind':
      return said.parentOfOtherKind
    case 'amount-is-zero':
      return said.amountIsZero
    case 'no-account':
      return said.noAccount
    case 'before-start-day':
      return said.beforeStartDay(problem.day)
    case 'no-category':
      return said.noCategory
    case 'pair-on-same-account':
      return said.pairOnSameAccount
    case 'pair-not-back':
      return said.pairNotBack
    case 'paid-for-you':
      return said.paidForYouProblems[problem.problem]
    case 'not-a-month':
      return said.notAMonth(problem.field, problem.text)
    case 'amount-below-zero':
      return said.amountBelowZero
    case 'due':
      return said.dueProblems[problem.problem]
    case 'not-spending':
      return said.notSpending
    case 'budget-shares-month':
      return said.budgetSharesMonth(problem.month)
    case 'budget-on-group-and-child':
      return said.budgetOnGroupAndChild
    case 'import-key-shared':
      return said.importKeyShared(problem.key)
    case 'held-row-no-key':
      return said.heldRowNoKey
    case 'held-row-booked':
      return said.heldRowBooked(problem.key)
    case 'held-row-shared':
      return said.heldRowShared(problem.key)
    case 'rule':
      return said.ruleProblem[problem.problem]
    case 'rule-other-condition':
      return said.ruleOtherCondition(problem.column)
    case 'not-days':
      return said.notDays(problem.field, problem.text)
    case 'not-a-rule-currency':
      return said.notARuleCurrency(problem.field, problem.text)
    case 'cash-account-without-withdrawal':
      return said.cashAccountWithoutWithdrawal
    case 'withdrawal-not-transfer':
      return said.withdrawalNotTransfer
    case 'withdrawal-not-cash':
      return said.withdrawalNotCash
    case 'rule-shared-cost':
      return said.ruleSharedCost
    case 'unknown-label':
      return said.shortcutNoLabel
    case 'not-issued-at':
      return said.notIssuedAt(problem.text)
    case 'total-not-above-zero':
      return said.totalNotAboveZero
    case 'no-entry':
      return said.noEntry
    case 'no-receipt':
      return said.noReceipt
    case 'receipt-entry-or-account':
      return said.receiptEntryOrAccount
    case 'part-entry-or-receipt':
      return said.partEntryOrReceipt
    case 'waiting-on-no-account':
      return said.waitingOnNoAccount
    case 'entry-has-receipt':
      return said.entryHasReceipt
    case 'fiscal-code-shared':
      return said.fiscalCodeShared
    case 'sibling-part-left-out':
      return said.siblingPartLeftOut
    case 'parts-do-not-add-up':
      return said.partsDoNotAddUp(plainAmount(problem.sum), plainAmount(problem.amount))
    case 'entry-without-part':
      return said.entryWithoutPart
    case 'item-left-out':
      return said.itemLeftOut
    case 'uncategorised-not-alone':
      return said.uncategorisedNotAlone
    case 'transfer-leg-split':
      return said.transferLegSplit
    case 'line-after-move':
      return said.lineAfterMove
    case 'label-name-shared':
      return said.labelNameShared(problem.name)
    case 'no-label':
      return said.noLabel(problem.key)
    case 'no-event':
      return said.noEvent(problem.key)
    case 'event':
      return problem.problem === 'blank' ? said.eventNameBlank : said.eventEndsBefore
    case 'no-shortcut':
      return said.noShortcut
    case 'shortcut-part':
      return shortcutPartIn(said, problem.problem)
    case 'shortcut-part-left-out':
      return said.shortcutPartLeftOut
    case 'shortcut-without-part':
      return said.shortcutWithoutPart
    case 'payee':
      return payeeProblemIn(said, problem.problem)
    case 'shared-cost':
      return sharedCostIn(said, problem.problem)
    case 'member':
      return memberIn(said, problem.problem)
    case 'person-payees-moved':
      return said.personPayeesMoved
    case 'old-bank-link-moved':
      return said.oldBankLinkMoved
    case 'setting-not-a-day':
      return said.settingNotADay(problem.key, problem.text)
    case 'setting-not-a-time':
      return said.settingNotATime(problem.key, problem.text)
    case 'setting-not-a-bank-account':
      return said.settingNotABankAccount(problem.key, problem.line)
    case 'setting-not-a-put-off':
      return said.settingNotAPutOff(problem.key, problem.line)
  }
}

/** Why a Spending write is refused, in one language's words, a problem of a record it would harm as `bookProblem` words it. */
function spendingWriteRefusalIn(said: typeof en.refusals, saidOfStorage: typeof storedEn.refusals, bookProblem: (problem: SpendingBookProblem) => string, refusal: SpendingWriteRefusal): string {
  switch (refusal.kind) {
    case 'statement-row-account':
      return said.statementRowAccount
    case 'by-hand-on-bank-account':
      return said.byHandOnBankAccount(refusal.account)
    case 'fixed-category-kept':
      return said.fixedCategoryKept(labelInWords(refusal.category))
    case 'currency-kept':
      return said.currencyKept(labelInWords(refusal.account), refusal.currency)
    case 'bank-link-without-iban':
      return said.bankLinkWithoutIban(labelInWords(refusal.account))
    case 'rows-of-another-source':
      return said.rowsOfAnotherSource(labelInWords(refusal.account), refusal.count)
    case 'undo-after-handover':
      return said.undoAfterHandover(labelInWords(refusal.account))
    case 'dependent-left-out':
    case 'dependent-problem':
      return dependentRefusalIn(saidOfStorage, refusal, bookProblem, labelInWords)
  }
}

export const en = {
  /** Why the Spending file's reading leaves a record out or doubts it. */
  problems: {
    faults: storedEn.faults,
    notACurrency: (text: string) => `currency "${text}" is not a currency code such as EUR or USD`,
    bankOnCash: 'bank is for a bank or savings account, not cash',
    ibanOnCash: 'iban is for a bank or savings account, not cash',
    sourcesOnCash: 'sources on cash is by-hand, since cash comes in by hand',
    notSources: (text: string) => `sources "${text}" is not a list of where rows come from, such as provider-file, bank-link 2025-06-01`,
    notCards: (text: string) => `cards "${text}" is not a list of four digits each, such as 3670, 1234`,
    cardsOnCash: 'cards is for a bank or savings account, not cash',
    bankLinkWithoutIban: 'takes its rows from a bank link but has no IBAN, so the bank sync cannot find it',
    notAFlag: (name: string, text: string) => `${name} "${text}" is neither true nor false`,
    notAWholeNumber: (name: string, text: string) => `${name} "${text}" is not a whole number`,
    notALink: (text: string) => `link "${text}" is not app/kind/key with a due date after it for an instalment, such as loans/bank-loan/<uuid>/2026-11-15`,
    notARuleLink: (text: string) => `link "${text}" is not app/kind/key with no due date, such as loans/bank-loan/<uuid>, since each row a rule links pays its own instalment`,
    ibanShared: (accounts: string, iban: string, currency: string) =>
      `your account ${accounts} already has the IBAN ${iban} in ${currency}. A bank such as Revolut gives each currency its own account under one IBAN, so give this one the currency it holds`,
    fixedWithParent: 'a fixed category has no parent',
    fixedShared: (kind: string) => `another category is of kind ${kind} too. Each of transfer, saving, company, repayment, informal-loan, asset and shared-cost is one category`,
    noParent: 'names a parent that is not in the file',
    parentHasParent: 'names a parent that is itself a child. Categories go two levels deep',
    parentOfOtherKind: 'names a parent of another kind',
    amountIsZero: 'amount is zero',
    noAccount: 'names no account in the file',
    beforeStartDay: (day: CivilDate) => `is from before its account's start day ${day}, so it counts nowhere`,
    noCategory: 'names no category in the file',
    pairOnSameAccount: 'names as its other leg a row on the same account',
    pairNotBack: 'names as its other leg a row that does not name it back',
    paidForYouProblems: {
      'money-in': 'has no account, as money someone else paid for you, yet it is money in',
      'not-typed': 'has no account, as money someone else paid for you, yet a statement or a receipt brought it',
      'transfer-leg': 'has no account, as money someone else paid for you, yet it is a leg of a move between your accounts',
      'import-key': 'has no account, as money someone else paid for you, yet it has an import key from a bank',
      receipt: 'has no account, as money someone else paid for you, yet a receipt is on it',
      'shared-cost': 'has no account, as money someone else paid for you, yet a part of it is in a shared cost, which takes only money from your own accounts',
      'not-linked': 'has no account, as money someone else paid for you, yet a part of it is not linked to a movement on the informal loan with that person',
      'links-apart': 'has no account, as money someone else paid for you, yet its parts are linked to different records',
    } satisfies Record<PaidForYouProblem, string>,
    notAMonth: (name: string, text: string) => `${name} "${text}" is not a month such as 2026-11`,
    amountBelowZero: 'amount is below zero',
    dueProblems: {
      'before-from': 'due is before from, so the first month it falls due is not its own',
      'too-far': 'due is a year or more after from, so it falls due before then too',
      'on-zero': 'due is on a budget of zero, which ends the limit',
    } satisfies Record<DueProblem, string>,
    notSpending: 'is on a category that is not spending, which no limit counts',
    budgetSharesMonth: (month: MonthKey) => `another limit of the category starts in ${month} too`,
    budgetOnGroupAndChild: 'is on a group and on one of its children in the same months, so no euro counts against two limits',
    importKeyShared: (key: string) => `another entry of the account has the import key ${key} too`,
    heldRowNoKey: 'a bank row on hold carries the import key the sync gave it',
    heldRowBooked: (key: string) => `an entry of the account has its import key ${key}, so it is not on hold`,
    heldRowShared: (key: string) => `another bank row on hold of the account has the import key ${key} too`,
    ruleProblem: {
      'no-condition': 'a rule tests at least one thing, such as payee_contains',
      'repeated-test': 'a rule makes each test once, and once more turned around with not_',
      'no-value': 'a test lists a value on each line, an amount of zero or more, or an account or currency',
      'not-a-pattern': 'a regular expression the rule tests is not one',
      'not-days': 'days reads as two days of a month, the first not after the second, such as 1-15',
      'no-outcome': 'a rule files a category, adds labels, or both',
      'needs-category': 'a rule that spots cash taken out or pays a loan files into a category',
    },
    ruleOtherCondition: (column: string) => `Spending's rules read no ${column}`,
    notDays: (name: string, text: string) => `${name} "${text}" is not two days of a month such as 1-15`,
    notARuleCurrency: (name: string, text: string) => `${name} names "${text}", which is not a currency code such as EUR or USD`,
    cashAccountWithoutWithdrawal: 'cash_account names where a withdrawal goes, so it needs withdrawal set',
    withdrawalNotTransfer: 'spots a cash withdrawal, so it files into Between my accounts',
    withdrawalNotCash: 'names as the cash account one that is not a cash account in the file',
    notIssuedAt: (text: string) => `issued_at "${text}" is not a date, or a date and time, such as 2026-11-03 18:42`,
    totalNotAboveZero: 'total is not above zero',
    noEntry: 'names no entry in the file',
    noReceipt: 'names no receipt of its entry in the file',
    receiptEntryOrAccount: 'names neither an entry nor the account it waits on, or names both',
    partEntryOrReceipt: 'names neither an entry nor a receipt',
    waitingOnNoAccount: 'waits on an account that is not in the file',
    entryHasReceipt: 'names an entry another receipt names too',
    fiscalCodeShared: 'another receipt holds the same JIR or ZKI, which name one fiscal receipt',
    siblingPartLeftOut: 'another part of its entry is left out, so the entry counts under its own category',
    partsDoNotAddUp: (sum: string, amount: string) => `the parts of its entry add up to ${sum}, and the entry says ${amount}`,
    entryWithoutPart: 'has no part, so none of its money counts',
    itemLeftOut: 'another part of its entry is left out, so none of the entry counts',
    uncategorisedNotAlone: 'has no category, which only a part of an entry waiting on To review may lack',
    transferLegSplit: 'is a part of a move between your accounts, which stays whole',
    lineAfterMove: 'is a part as files kept it before items, which a file moved to items no longer reads',
    labelNameShared: (name: string) => `another label is called ${name} too, so the two read as one`,
    noLabel: (key: string) => `names a label ${key} that is not in the file, so it shows under no label`,
    eventNameBlank: 'its name is blank',
    noShortcut: 'names no quick add in the file',
    shortcutMixedWays: 'goes the other way from another part of its quick add',
    shortcutBetweenAccounts: 'is filed under Between my accounts, which a quick add cannot write',
    shortcutNoLabel: 'names a label that is not in the file',
    shortcutPartLeftOut: 'another part of its quick add is left out, so none of it counts',
    shortcutWithoutPart: 'has no part, so it writes nothing',
    eventEndsBefore: 'its last day is before its first',
    noEvent: (key: string) => `names an event ${key} that is not in the file, so it joins an event by its day`,
    sharedCostCategoryAlone: 'is filed under In a shared cost, which only a part of an entry that joins a shared cost takes',
    sharedCostNotSpendingOrIncome: 'names a category that is neither spending nor income, so it counts nowhere',
    sharedCostNoEvent: 'names an event that is not in the file, so it joins an event by its day',
    memberNoRow: 'names a shared cost but is a line of a receipt that waits for its entry',
    memberNotFiledIn: 'names a shared cost but is not filed under In a shared cost, so its money counts twice',
    memberLinked: 'names a shared cost and links to a record in another app, so both would count the same money',
    memberNoSharedCost: 'names a shared cost that is not in the file, so its money counts nowhere',
    ruleSharedCost: 'files into In a shared cost, which only joining a shared cost does',
    payeeNoName: 'has no name',
    payeeNameTaken: (name: string, holder: string) => `another payee, ${holder}, is also called ${name}, so a row could not tell the two apart`,
    payeeNotAnIban: (iban: string) => `${iban} is not an IBAN`,
    payeeIbanTaken: (iban: string, holder: string) => `another payee, ${holder}, holds the IBAN ${iban} too`,
    payeeNotAnOib: (taxId: string) => `${taxId} has eleven digits but is not a valid OIB`,
    personPayeesMoved: 'is read no more, since each payee now says whether they are a person',
    oldBankLinkMoved: 'is read no more, since the book keeps each bank link as a record of its own',
    settingNotADay: (key: string, text: string) => `${key} "${text}" is not a date such as 2027-05-03`,
    settingNotATime: (key: string, text: string) => `${key} "${text}" is not a UTC time such as 2026-11-09T07:40:00.000Z`,
    settingNotABankAccount: (key: string, line: string) => `${key} line "${line}" is not an IBAN and a currency such as LT000000000000000001 USD`,
    settingNotAPutOff: (key: string, line: string) => `${key} line "${line}" is not a loan's key and a day such as fa4e0000-0000-4000-8000-000000000001 2026-10-20`,
  },
  /** Why a write to the Spending file is refused. */
  refusals: {
    statementRowAccount: 'a row a statement brought stays on its account, since the next statement finds it there by its key',
    byHandOnBankAccount: (account: string) => `${account} takes the rows of that day from another source, so this row cannot go on it. Change where its rows come from on the account's edit page`,
    fixedCategoryKept: (name: string) => `"${name}" is a fixed category, so it stays. It can be renamed`,
    currencyKept: (name: string, currency: string) => `"${name}" has entries in ${currency}, so it keeps that currency`,
    bankLinkWithoutIban: (name: string) => `"${name}" takes its rows from the bank, so it needs the IBAN the bank sync finds it by`,
    rowsOfAnotherSource: (name: string, count: number) =>
      `"${name}" holds ${count === 1 ? '1 row' : `${count} rows`} on the days you give another source, which that source would not take. Change the source on the account's edit page, which lists them first.`,
    undoAfterHandover: (name: string) =>
      `The new source has brought rows to "${name}" on the days it took since, so Undo would count them twice. Move the edge back on the account's edit page instead.`,
    /** A payee write refused for a problem of the payee, named by its first name. */
    payeeRefused: (name: string, reason: string) => (name === '' ? `A payee ${reason}.` : `${name}: ${reason}.`),
  },
  bookProblem: (problem: SpendingBookProblem): string => spendingBookProblemIn(en.problems, problem),
  payeeProblem: (problem: PayeeProblem): string => payeeProblemIn(en.problems, problem),
  writeRefusal: (refusal: SpendingWriteRefusal): string => spendingWriteRefusalIn(en.refusals, storedEn.refusals, en.bookProblem, refusal),
}

export const hr: Translation<typeof en> = {
  problems: {
    faults: storedHr.faults,
    notACurrency: (text) => `currency „${text}” nije oznaka valute kao EUR ili USD`,
    bankOnCash: 'bank vrijedi za bankovni ili štedni račun, ne za gotovinu',
    ibanOnCash: 'iban vrijedi za bankovni ili štedni račun, ne za gotovinu',
    sourcesOnCash: 'sources na gotovini je by-hand, jer se gotovina unosi ručno',
    notSources: (text) => `sources „${text}” nije popis izvora redaka, kao provider-file, bank-link 2025-06-01`,
    notCards: (text) => `cards „${text}” nije popis od po četiri znamenke, kao 3670, 1234`,
    cardsOnCash: 'cards vrijedi za bankovni ili štedni račun, ne za gotovinu',
    bankLinkWithoutIban: 'retke dobiva iz povezane banke, ali nema IBAN, pa ga sinkronizacija s bankom ne može pronaći',
    notAFlag: (name, text) => `${name} „${text}” nije ni true ni false`,
    notAWholeNumber: (name, text) => `${name} „${text}” nije cijeli broj`,
    notALink: (text) => `link „${text}” nije oblika aplikacija/vrsta/ključ, s datumom dospijeća iza njega za ratu, primjerice loans/bank-loan/<uuid>/2026-11-15`,
    notARuleLink: (text) => `link „${text}” nije oblika aplikacija/vrsta/ključ bez datuma dospijeća, primjerice loans/bank-loan/<uuid>, jer svaki redak koji pravilo poveže plaća svoju ratu`,
    ibanShared: (accounts, iban, currency) =>
      `vaš račun ${accounts} već ima IBAN ${iban} u valuti ${currency}. Banka kao Revolut daje svakoj valuti zaseban račun pod istim IBAN-om, pa postavite valutu u kojoj se ovaj račun vodi`,
    fixedWithParent: 'stalna kategorija nema nadređenu',
    fixedShared: (kind) => `i druga kategorija je vrste „${kind}”. Svaka od vrsta „transfer”, „saving”, „company”, „repayment”, „informal-loan”, „asset” i „shared-cost” jedna je kategorija`,
    noParent: 'navodi nadređenu kategoriju koje nema u datoteci',
    parentHasParent: 'navodi nadređenu kategoriju koja je i sama podređena. Kategorije imaju dvije razine',
    parentOfOtherKind: 'navodi nadređenu kategoriju druge vrste',
    amountIsZero: 'amount je nula',
    noAccount: 'u datoteci nema računa koji navodi',
    beforeStartDay: (day) => `je iz vremena prije početnog dana računa, ${dayLabel(day)}, pa se nigdje ne broji`,
    noCategory: 'u datoteci nema kategorije koju navodi',
    pairOnSameAccount: 'kao drugu stranu navodi stavku na istom računu',
    pairNotBack: 'kao drugu stranu navodi stavku koja ne navodi nju',
    paidForYouProblems: {
      'money-in': 'nema račun, kao novac koji je netko drugi platio za vas, a ipak je uplata',
      'not-typed': 'nema račun, kao novac koji je netko drugi platio za vas, a ipak ga je donio izvod ili fiskalni račun',
      'transfer-leg': 'nema račun, kao novac koji je netko drugi platio za vas, a ipak je strana prijenosa između vaših računa',
      'import-key': 'nema račun, kao novac koji je netko drugi platio za vas, a ipak ima ključ uvoza iz banke',
      receipt: 'nema račun, kao novac koji je netko drugi platio za vas, a ipak je na njemu fiskalni račun',
      'shared-cost': 'nema račun, kao novac koji je netko drugi platio za vas, a ipak je jedan njegov dio u zajedničkom trošku, koji prima samo novac s vaših računa',
      'not-linked': 'nema račun, kao novac koji je netko drugi platio za vas, a ipak jedan njegov dio nije povezan s promjenom na pozajmici s tom osobom',
      'links-apart': 'nema račun, kao novac koji je netko drugi platio za vas, a ipak su njegovi dijelovi povezani s različitim zapisima',
    },
    notAMonth: (name, text) => `${name} „${text}” nije mjesec kao 2026-11`,
    amountBelowZero: 'amount je manji od nule',
    dueProblems: {
      'before-from': 'due je prije from, pa prvi mjesec dospijeća nije njegov',
      'too-far': 'due je godinu dana ili više nakon from, pa dospijeva i prije toga',
      'on-zero': 'due je na ograničenju od nule, koje završava ograničenje',
    },
    notSpending: 'je na kategoriji koja nije potrošnja, pa je ograničenje ne broji',
    budgetSharesMonth: (month) => `i drugo ograničenje te kategorije počinje u mjesecu ${monthLabel(month)}`,
    budgetOnGroupAndChild: 'je na skupini i na jednoj od njezinih podređenih kategorija u istim mjesecima, pa se nijedan euro ne broji u dva ograničenja',
    importKeyShared: (key) => `i drugi unos računa ima ključ uvoza ${key}`,
    heldRowNoKey: 'redak iz banke na čekanju nosi ključ uvoza koji mu je dala sinkronizacija',
    heldRowBooked: (key) => `unos računa ima njegov ključ uvoza ${key}, pa nije na čekanju`,
    heldRowShared: (key) => `i drugi redak iz banke na čekanju na tom računu ima ključ uvoza ${key}`,
    ruleProblem: {
      'no-condition': 'pravilo provjerava barem jedno, primjerice payee_contains',
      'repeated-test': 'pravilo svaku provjeru radi jednom, i još jednom obrnuto',
      'no-value': 'provjera navodi vrijednost u svakom retku, iznos od nule naviše, ili račun ili valutu',
      'not-a-pattern': 'regularni izraz koji pravilo provjerava nije ispravan',
      'not-days': 'days se čita kao dva dana u mjesecu, prvi ne poslije drugog, primjerice 1-15',
      'no-outcome': 'pravilo razvrstava u kategoriju, dodaje oznake ili oboje',
      'needs-category': 'pravilo koje prepoznaje podizanje gotovine ili plaća kredit razvrstava u kategoriju',
    },
    ruleOtherCondition: (column) => `pravila potrošnje ne čitaju ${column}`,
    notDays: (name, text) => `${name} „${text}” nisu dva dana u mjesecu kao 1-15`,
    notARuleCurrency: (name, text) => `${name} navodi „${text}”, što nije oznaka valute kao EUR ili USD`,
    cashAccountWithoutWithdrawal: 'cash_account navodi kamo ide podizanje gotovine, pa traži postavljen withdrawal',
    withdrawalNotTransfer: 'prepoznaje podizanje gotovine, pa razvrstava u Između mojih računa',
    withdrawalNotCash: 'kao račun gotovine navodi račun koji u datoteci nije gotovina',
    notIssuedAt: (text) => `issued_at „${text}” nije datum, ni datum i vrijeme, kao 2026-11-03 18:42`,
    totalNotAboveZero: 'total nije veći od nule',
    noEntry: 'u datoteci nema unosa koji navodi',
    noReceipt: 'u datoteci nema fiskalnog računa njegova unosa koji navodi',
    receiptEntryOrAccount: 'ne navodi ni unos ni račun na kojem čeka, ili navodi oboje',
    partEntryOrReceipt: 'ne navodi ni unos ni fiskalni račun',
    waitingOnNoAccount: 'čeka na računu kojeg nema u datoteci',
    entryHasReceipt: 'navodi unos koji navodi i drugi fiskalni račun',
    fiscalCodeShared: 'isti JIR ili ZKI ima i drugi fiskalni račun, a oni označavaju jedan fiskalni račun',
    siblingPartLeftOut: 'drugi dio istog unosa je izostavljen, pa se unos broji pod svojom kategorijom',
    partsDoNotAddUp: (sum, amount) => `dijelovi istog unosa daju ${sum}, a na unosu piše ${amount}`,
    entryWithoutPart: 'nema nijedan dio, pa se nijedan njegov novac ne broji',
    itemLeftOut: 'drugi dio istog unosa je izostavljen, pa se unos ne broji',
    uncategorisedNotAlone: 'nema kategoriju, a bez nje smije biti samo dio unosa koji čeka pod Za pregled',
    transferLegSplit: 'dio je prijenosa između vaših računa, a on ostaje cijeli',
    lineAfterMove: 'dio je zapisan kao prije dijelova unosa, a datoteka prebačena na dijelove takav više ne čita',
    labelNameShared: (name) => `i druga se oznaka zove ${name}, pa se obje čitaju kao jedna`,
    noLabel: (key) => `navodi oznaku ${key} koje nema u datoteci, pa se ne vidi ni pod jednom oznakom`,
    eventNameBlank: 'naziv mu je prazan',
    noShortcut: 'u datoteci nema brzog unosa koji navodi',
    shortcutMixedWays: 'ide u drugom smjeru od drugog dijela istog brzog unosa',
    shortcutBetweenAccounts: 'stoji pod Između mojih računa, a to brzi unos ne može upisati',
    shortcutNoLabel: 'navodi oznaku koje nema u datoteci',
    shortcutPartLeftOut: 'drugi dio istog brzog unosa je izostavljen, pa se ništa od njega ne broji',
    shortcutWithoutPart: 'nema nijedan dio, pa ništa ne upisuje',
    eventEndsBefore: 'zadnji mu je dan prije prvog',
    noEvent: (key) => `navodi događaj ${key} kojeg nema u datoteci, pa se događaju pridružuje po svom danu`,
    sharedCostCategoryAlone: 'stoji pod U zajedničkom trošku, a tamo ide samo dio unosa koji je u zajedničkom trošku',
    sharedCostNotSpendingOrIncome: 'navodi kategoriju koja nije ni potrošnja ni prihod, pa se nigdje ne broji',
    sharedCostNoEvent: 'navodi događaj kojeg nema u datoteci, pa se događaju pridružuje po svom danu',
    memberNoRow: 'navodi zajednički trošak, ali je stavka fiskalnog računa koji čeka svoj unos',
    memberNotFiledIn: 'navodi zajednički trošak, ali ne stoji pod U zajedničkom trošku, pa se njegov novac broji dvaput',
    memberLinked: 'navodi zajednički trošak i povezan je sa zapisom u drugoj aplikaciji, pa bi oba brojila isti novac',
    memberNoSharedCost: 'navodi zajednički trošak kojeg nema u datoteci, pa se njegov novac nigdje ne broji',
    ruleSharedCost: 'razvrstava u U zajedničkom trošku, a tamo dio unosa ide samo kad se pridruži zajedničkom trošku',
    payeeNoName: 'nema naziv',
    payeeNameTaken: (name, holder) => `i drugi se primatelj ili platitelj, ${holder}, zove ${name}, pa ih redak ne bi razlikovao`,
    payeeNotAnIban: (iban) => `${iban} nije IBAN`,
    payeeIbanTaken: (iban, holder) => `i drugi primatelj ili platitelj, ${holder}, ima IBAN ${iban}`,
    payeeNotAnOib: (taxId) => `${taxId} ima jedanaest znamenki, ali nije valjan OIB`,
    personPayeesMoved: 'više se ne čita, jer sada svaki primatelj ili platitelj sam kaže je li osoba',
    oldBankLinkMoved: 'više se ne čita, jer knjiga svaku vezu s bankom drži kao zaseban zapis',
    settingNotADay: (key, text) => `${key} „${text}” nije datum kao 2027-05-03`,
    settingNotATime: (key, text) => `${key} „${text}” nije UTC vrijeme kao 2026-11-09T07:40:00.000Z`,
    settingNotABankAccount: (key, line) => `${key} redak „${line}” nije IBAN i valuta kao LT000000000000000001 USD`,
    settingNotAPutOff: (key, line) => `${key} redak „${line}” nije ključ kredita i dan kao fa4e0000-0000-4000-8000-000000000001 2026-10-20`,
  },
  refusals: {
    statementRowAccount: 'stavka iz izvoda ostaje na svom računu jer je sljedeći izvod tamo pronalazi po ključu',
    byHandOnBankAccount: (account) => `${account} retke tog dana dobiva iz drugog izvora, pa ovaj redak ne može ići na njega. Izvor redaka promijenite na stranici za uređivanje računa`,
    fixedCategoryKept: (name) => `„${name}” je stalna kategorija, pa ostaje. Može joj se promijeniti naziv`,
    currencyKept: (name, currency) => `„${name}” ima unose u valuti ${currency}, pa zadržava tu valutu`,
    bankLinkWithoutIban: (name) => `„${name}” dobiva retke iz banke, pa treba IBAN po kojem ga sinkronizacija pronalazi`,
    rowsOfAnotherSource: (name, count) =>
      `„${name}” ima ${plural({ one: `${count} redak`, few: `${count} retka`, other: `${count} redaka` }, count)} na danima koje dajete drugom izvoru, a taj ih izvor ne bi primio. Promijenite izvor na stranici za uređivanje računa, koja ih najprije navodi.`,
    undoAfterHandover: (name) =>
      `Novi je izvor u međuvremenu donio retke na račun „${name}” za dane koje je preuzeo, pa bi ih Poništi brojao dvaput. Umjesto toga vratite granicu na stranici za uređivanje računa.`,
    payeeRefused: (name, reason) => (name === '' ? `Primatelj ili platitelj ${reason}.` : `${name}: ${reason}.`),
  },
  bookProblem: (problem) => spendingBookProblemIn(hr.problems, problem),
  payeeProblem: (problem) => payeeProblemIn(hr.problems, problem),
  writeRefusal: (refusal) => spendingWriteRefusalIn(hr.refusals, storedHr.refusals, hr.bookProblem, refusal),
}

export const words = language === 'hr' ? hr : en
