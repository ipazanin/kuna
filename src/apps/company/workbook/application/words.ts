import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { Money } from '../../../../shared/money/money'
import { capitalised } from '../../../../shared/text/capitalised'
import { language } from '../../../../shared/text/language'
import { listInWords } from '../../../../shared/text/listInWords'
import type { Language } from '../../../../shared/text/language'
import { plural } from '../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import { en as invoicingEn, hr as invoicingHr, lineProblemsInWords, templateProblemsInWords } from '../../invoicing/application/words'
import type { RegisterLinesProblem } from '../../invoicing/domain/invoiceLine'
import type { TemplateProblem } from '../../invoicing/domain/invoiceTemplate'
import { installedPack } from '../../packs/packContribution'
import { en as mailEn, hr as mailHr } from '../../../../shared/mail/domain/words'
import type { SettingProblem } from '../../settings/domain/settingProblem'
import { en as settingsEn, hr as settingsHr } from '../../settings/domain/words'
import { croatianBucket } from '../domain/bucketNames'
import type { CounterpartyProblem } from '../../counterparties/domain/counterpartyRecords'
import type { CompanyBookProblem, NamedRow, PartsProblem, SettingRefusal } from '../domain/companyBookProblem'
import type { CompanyWriteRefusal } from '../domain/companyWriteRefusal'
import { en as bookEn, hr as bookHr } from './recordWords'
import { unlabelledName } from '../domain/seededNames'
import { en as accountsEn, hr as accountsHr, periodsRefusalIn } from '../../accounts/application/words'
import { en as categoriesEn, hr as categoriesHr } from '../../categories/application/words'
import { en as importsEn, hr as importsHr } from '../../imports/application/words'
import { en as receivablesEn, hr as receivablesHr } from '../../receivables/application/words'
import { en as settingWritesEn, hr as settingWritesHr } from '../../settings/application/words'
import { bookFaultIn, en as storedEn, hr as storedHr, labelInWords } from '../../../../shared/storage/application/words'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { isBookFault } from '../../../../shared/storage/domain/storedFields'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A ledger row on screen is stavka and a row of a tab in the file redak.
// A field keeps its name as the file stores it, such as owner_share.

type ProblemWords = typeof en.problems

/** The ledger row a split is kept by, as English names it. */
function englishRow(row: NamedRow): string {
  return `${row.account} row of ${dayLabel(row.date)} with the amount ${formatMoney(row.amount)} and the balance ${formatMoney(row.balance)}`
}

/** The ledger row a split is kept by, as Croatian names it. */
function croatianRow(row: NamedRow): string {
  return `stavka računa ${row.account} od ${dayLabel(row.date)} s iznosom ${formatMoney(row.amount)} i saldom ${formatMoney(row.balance)}`
}

function partsProblemIn(said: ProblemWords, problem: PartsProblem): string {
  switch (problem.kind) {
    case 'no-row':
      return said.noRow(problem.row)
    case 'no-row-with-id':
      return said.noRowWithId(problem.rowId, problem.row)
    case 'several-rows':
      return said.severalRows(problem.count, problem.row)
    case 'several-rows-with-id':
      return said.severalRowsWithId(problem.count, problem.rowId)
    case 'shares-key':
      return said.sharesKey(problem.row)
    case 'unreadable-parts':
      return plural(said.unreadableParts(problem.count), problem.count)
    case 'one-part':
      return said.onePart
    case 'part-zero':
      return said.partZero(companyLabelInWords(problem.part))
    case 'part-other-sign':
      return said.partOtherSign(companyLabelInWords(problem.part))
    case 'part-no-category':
      return said.partNoCategory(companyLabelInWords(problem.part))
    case 'part-not-on-tab':
      return said.partNotOnTab(problem.category, companyLabelInWords(problem.part))
    case 'parts-add-up':
      return said.partsAddUp(problem.total, problem.rowAmount)
    case 'no-item-row':
      return said.noItemRow(problem.rowId)
    case 'no-category-beside':
      return said.noCategoryBeside(companyLabelInWords(problem.part))
  }
}

function settingProblemIn(said: ProblemWords, problem: SettingProblem): string {
  switch (problem.kind) {
    case 'setting-not-a-version':
      return said.settings.notAVersion(problem.value)
    case 'setting-newer-version':
      return said.settings.newerVersion(problem.version, problem.read)
    case 'setting-not-a-flag':
      return said.settings.notAFlag(problem.value)
    case 'setting-not-a-day':
      return said.settings.notADay(problem.value)
    case 'setting-currency':
      return said.settings.currencyFault(problem.fault)
    case 'setting-unknown-locale':
      return said.settings.unknownLocale(problem.locale)
    case 'setting-not-a-locale':
      return said.settings.notALocale(problem.locale)
    case 'setting-label-blank':
      return said.settings.labelBlank
    case 'setting-label-too-long':
      return said.settings.labelTooLong(problem.most)
    case 'setting-label-reserved':
      return said.settings.labelReserved(problem.label)
    case 'setting-label-taken':
      return said.settings.labelTaken(said.bucketLabels[problem.bucket])
    case 'setting-labels-clash':
      return (problem.takenIsLabelled ? said.labelsClash : said.labelTakesName)(said.bucketLabels[problem.taken], said.bucketLabels[problem.bucket], problem.label)
    case 'setting-not-ibans':
      return said.settings.notIbans(problem.ibans)
    case 'setting-review-label-format':
      return said.settings.reviewLabelFormat
    case 'setting-review-label-taken':
      return said.settings.reviewLabelTaken(problem.label)
    case 'setting-name-the-subject':
      return said.settings.nameTheSubject
    case 'setting-mail-search':
      return said.searchFault(problem.fault)
    case 'setting-amount-above-zero':
      return said.terms.amountAboveZero
    case 'setting-item-too-long':
      return said.terms.itemTooLong(problem.most)
    case 'setting-name-the-item':
      return said.terms.nameTheItem
    case 'setting-not-an-iban':
      return said.terms.notAnIban(problem.text)
    case 'setting-not-an-oib':
      return said.terms.notAnOib(problem.text)
    case 'setting-invoice-pattern':
      return said.patternProblem(problem.problem)
  }
}

/** Why no single category carries the owner-benefit role, from the categories that carry it. */
function ownerShareCarriersIn(said: ProblemWords, role: string, carriers: readonly { readonly slug: string; readonly bucket: string }[]): string {
  const [only] = carriers
  if (only === undefined) return said.noRoleCarrier(role)
  return carriers.length > 1 ? said.severalCarriers(role, listInWords(carriers.map((carrier) => `"${carrier.slug}"`))) : said.wrongBucket(role, only.slug, only.bucket)
}

/** A merged counterparty's problem in one language's words, which the file's reading says. */
function counterpartyProblemIn(said: ProblemWords, problem: CounterpartyProblem): string {
  switch (problem.kind) {
    case 'no-name':
      return said.counterparties.noName
    case 'name-taken':
      return said.counterparties.nameTaken(problem.name, problem.holder)
    case 'not-an-iban':
      return said.counterparties.notAnIban(problem.iban)
    case 'iban-taken':
      return said.counterparties.ibanTaken(problem.iban, problem.holder)
    case 'card-settlement-iban':
      return said.counterparties.cardSettlementIban(problem.iban)
  }
}

function settingRefusalIn(said: ProblemWords, saidIn: Language, problem: SettingRefusal): string {
  return problem.kind === 'pack' ? installedPack().problemInWords(problem.problem, saidIn) : settingProblemIn(said, problem)
}

/** A problem the Company file's reading finds, in one language's words, with a pack's problem in the pack's words. */
function companyBookProblemIn(said: ProblemWords, saidIn: Language, problem: CompanyBookProblem): string {
  if (isBookFault(problem)) return bookFaultIn(said.faults, problem)
  const partsIn = (reasons: readonly PartsProblem[]): string => reasons.map((reason) => partsProblemIn(said, reason)).join(', ')
  switch (problem.kind) {
    case 'category-not-all-filled':
      return said.notAllFilled
    case 'not-a-bucket':
      return said.notABucket(problem.bucket)
    case 'unknown-vat':
      return said.unknownVat(problem.vat, problem.category)
    case 'category-defined-twice':
      return said.definedTwice(problem.category)
    case 'no-date':
      return said.noDate
    case 'not-a-date-cell':
      return said.notADateCell(problem.text)
    case 'no-account':
      return said.noAccount
    case 'no-amount':
      return said.noAmount(problem.field)
    case 'not-a-number':
      return said.notANumber(problem.field, problem.text)
    case 'ledger-key-shared':
      return said.ledgerKeyShared(problem.reference)
    case 'balances-unchained':
      return said.balancesUnchained(problem.account, problem.date)
    case 'split-counts-whole':
      return said.countsWhole(partsIn(problem.reasons))
    case 'no-row-id':
      return said.noRowId
    case 'no-items':
      return said.noItems
    case 'items-wait-on-review':
      return said.waitsOnReview(partsIn(problem.reasons))
    case 'no-invoice':
      return said.noInvoice(problem.invoice)
    case 'no-label':
      return said.noLabel(problem.label)
    case 'no-account-name':
      return said.noAccountName
    case 'not-sources':
      return said.notSources(problem.text)
    case 'start-without-mail':
      return said.startWithoutMail
    case 'mail-without-start':
      return said.mailWithoutStart
    case 'account-currency':
      return said.settings.currencyFault(problem.fault)
    case 'other-currency':
      return said.otherCurrency(problem.account, problem.currency, problem.workbook)
    case 'account-named-twice':
      return said.namedTwice(problem.account)
    case 'no-key':
      return said.noKey
    case 'dismissed-twice':
      return said.dismissedTwice(problem.key)
    case 'no-item':
      return said.noItem
    case 'no-client':
      return said.noClient
    case 'client-not-on-tab':
      return said.clientNotOnTab(problem.client)
    case 'invoice-no-number':
      return said.invoices.noNumber
    case 'invoice-amount-not-a-number':
      return said.invoices.notANumber(problem.text)
    case 'invoice-issued-not-a-date':
      return said.invoices.issuedNotADate(problem.text)
    case 'invoice-due-not-a-date':
      return said.invoices.dueNotADate(problem.text)
    case 'invoice-listed-twice':
      return said.invoices.listedTwice(problem.number, problem.client)
    case 'invoice-client-missing':
      return said.invoices.clientMissing(problem.client, problem.number)
    case 'invoice-period-unread':
      return said.invoices.periodUnread(companyBookProblemIn(said, saidIn, problem.problem))
    case 'invoice-bad-lines':
      return said.invoices.badLines(problem.problems)
    case 'client-no-name':
      return said.clients.noName
    case 'client-no-iban':
      return said.clients.noIban
    case 'client-unknown-language':
      return said.clients.unknownLanguage(problem.tag)
    case 'client-reverse-charge':
      return said.clients.reverseCharge(problem.text)
    case 'client-bad-lines':
      return said.clients.badLines(problem.problems)
    case 'client-on-several-rows':
      return said.clients.onSeveralRows(problem.client, problem.rows)
    case 'client-shared-iban':
      return said.clients.sharedIban(problem.iban)
    case 'counterparty':
      return counterpartyProblemIn(said, problem.problem)
    case 'rule-unknown-columns':
      return said.rules.unknownColumns(problem.columns.map((column) => `"${column}"`).join(', '))
    case 'rule-no-id':
      return said.rules.noId
    case 'rule-shared-id':
      return said.rules.sharedId
    case 'rule-order-not-a-number':
      return said.rules.notANumber(problem.text)
    case 'rule-enabled-not-a-flag':
      return said.rules.notABoolean(problem.text)
    case 'rule-unknown-confidence':
      return said.rules.unknownConfidence(problem.text)
    case 'rule-undefined-category':
      return said.rules.undefinedCategory(problem.category)
    case 'rule-no-condition':
      return said.rules.noCondition
    case 'rule-not-a-direction':
      return said.rules.direction(problem.text)
    case 'rule-not-true-false-or-blank':
      return said.rules.trueFalseOrBlank(problem.column, problem.text)
    case 'rule-not-true-or-blank':
      return said.rules.trueOrBlank(problem.column, problem.text)
    case 'rule-not-a-revenue-code':
      return said.rules.revenueCode(problem.code)
    case 'rule-labels-without-category':
      return said.rules.labelsWithoutCategory
    case 'rule-no-label':
      return said.rules.noLabel(problem.label)
    case 'rule-no-labels-before-items':
      return said.rules.noLabelsBeforeItems
    case 'unreadable-owner-share':
      return said.unreadableShare(problem.text)
    case 'owner-shares-count-as-zero':
      return said.sharesCountAsZero(problem.held, ownerShareCarriersIn(said, problem.role, problem.carriers))
    case 'split-kept-whole':
      return said.keptWhole(problem.account, problem.date, installedPack().keptInWords(problem.why, saidIn))
    case 'setting-not-a-version':
    case 'setting-newer-version':
    case 'setting-not-a-flag':
    case 'setting-not-a-day':
    case 'setting-currency':
    case 'setting-unknown-locale':
    case 'setting-not-a-locale':
    case 'setting-label-blank':
    case 'setting-label-too-long':
    case 'setting-label-reserved':
    case 'setting-label-taken':
    case 'setting-labels-clash':
    case 'setting-not-ibans':
    case 'setting-review-label-format':
    case 'setting-review-label-taken':
    case 'setting-name-the-subject':
    case 'setting-mail-search':
    case 'setting-amount-above-zero':
    case 'setting-item-too-long':
    case 'setting-name-the-item':
    case 'setting-not-an-iban':
    case 'setting-not-an-oib':
    case 'setting-invoice-pattern':
    case 'pack':
      return settingRefusalIn(said, saidIn, problem)
    case 'setting-set-twice':
      return said.settings.setTwice
    case 'setting-default-used':
      return said.settings.defaultUsed(settingRefusalIn(said, saidIn, problem.problem))
    case 'setting-no-key':
      return said.settings.noKey
    case 'setting-unknown-key':
      return said.settings.unknownKey
    case 'setting-labels-reset':
      return said.settings.labelsReset(settingProblemIn(said, problem.clash))
  }
}

/** Why a write to the Company file is refused, in one language's words, with a pack's refusal in the pack's words. */
function companyWriteRefusalIn(said: ProblemWords, saidIn: Language, refusal: CompanyWriteRefusal): string {
  const hr = saidIn === 'hr'
  const book = hr ? bookHr : bookEn
  const ledger = hr ? importsHr.ledger : importsEn.ledger
  switch (refusal.kind) {
    case 'client':
      return (hr ? invoicingHr : invoicingEn).clientRefusal(refusal.refusal)
    case 'category':
      return (hr ? categoriesHr : categoriesEn).categoryRefusal(refusal.refusal)
    case 'invoice':
      return (hr ? receivablesHr : receivablesEn).refusal(refusal.refusal)
    case 'account':
      return (hr ? accountsHr : accountsEn).accountRefusal(refusal.refusal)
    case 'account-periods':
      return `${refusal.account}: ${periodsRefusalIn(hr ? accountsHr : accountsEn, refusal.refusal, refusal.undoing)}`
    case 'ledger-before-newest':
      return ledger.beforeNewest(refusal.account, refusal.date, refusal.newest)
    case 'ledger-opens-elsewhere':
      return ledger.opensElsewhere(refusal.account, refusal.opening, refusal.balance)
    case 'ledger-booked-after':
      return ledger.bookedAfter(refusal.account, refusal.date, refusal.balance)
    case 'ledger-statements-fill':
      return ledger.statementsFill(refusal.account)
    case 'ledger-not-a-category':
      return ledger.notACategory(refusal.category)
    case 'ledger-keeps-row-id':
      return ledger.keepsRowId(companyLabelInWords(refusal.row))
    case 'label-blank-name':
      return book.labelRecords.blankName
    case 'label-name-taken':
      return book.labelRecords.nameTaken(refusal.name)
    case 'label-still-carried':
      return book.labelRecords.stillCarried(refusal.name)
    case 'setting-key-on-rows':
      return (hr ? settingWritesHr : settingWritesEn).settings.keyOnRows(refusal.key, refusal.rows)
    case 'setting-labels-clash':
      return companyBookProblemIn(said, saidIn, refusal)
    case 'card-settlement-merged':
      return said.counterparties.cardSettlementMerged(refusal.iban, refusal.counterparty)
    case 'row-kept-whole':
      return book.splits.refusedKeptWhole(refusal.row.account, refusal.row.date, refusal.row.amount, installedPack().keptInWords(refusal.why, saidIn))
    case 'items-kept':
      return book.splits.refusedItemNamed(refusal.row.account, refusal.row.date, refusal.row.amount, installedPack().keptInWords(refusal.why, saidIn))
    case 'split-in-categories':
      return book.items.fileTheSplit(refusal.row.account, refusal.row.date, refusal.row.amount)
    case 'labels-before-items':
      return book.items.noLabelsBeforeItems
    case 'placed-money':
      return book.splits.refusedPlacedMoney(refusal.row.account, refusal.row.date, refusal.row.amount, refusal.invoices)
    case 'pack':
      return installedPack().refusalInWords(refusal.refusal, saidIn)
  }
}

export const en = {
  /** Why the Company file's reading leaves a record out or doubts it. */
  problems: {
    faults: storedEn.faults,
    notAllFilled: 'category, family and bucket are not all filled',
    unreadableShare: (text: string) => `owner_share "${text}" is not a whole number from 0 to 100, so it reads as blank`,
    noRoleCarrier: (role: string) => `no category carries the ${role} role`,
    severalCarriers: (role: string, categories: string) => `the ${role} role is on ${categories}, and only one category may carry it`,
    wrongBucket: (role: string, slug: string, bucket: string) => `the ${role} role is on "${slug}" in the ${bucket} bucket, and only an owner-pay category may carry it`,
    sharesCountAsZero: (held: number, why: string) =>
      `${held} ${held === 1 ? 'row holds' : 'rows hold'} an owner share, but ${why}. So every share counts as 0 until one owner-pay category carries the role.`,
    keptWhole: (account: string, date: CivilDate, why: string) => `the ${account} row of ${dayLabel(date)} stays whole, since ${why}`,
    notABucket: (bucket: string) => `"${bucket}" is not a bucket`,
    unknownVat: (vat: string, slug: string) => `vat "${vat}" is not a VAT treatment, so ${slug} reads as none`,
    definedTwice: (slug: string) => `"${slug}" is defined on more than one row, so none of them counts`,
    noDate: 'no date',
    notADateCell: (text: string) => `the date "${text}" is not a date cell`,
    noAccount: 'no account',
    noAmount: (field: string) => `no ${field}`,
    notANumber: (field: string, text: string) => `the ${field} "${text}" is not a number`,
    ledgerKeyShared: (reference: string) =>
      `another ledger row has ${reference === '' ? 'the same account, day, amount, balance and description' : `the same account and reference ${reference}`}, so the app cannot tell the two apart`,
    balancesUnchained: (account: string, date: CivilDate) =>
      `the balances of the ${account} rows of ${dayLabel(date)} do not follow from one another, so they are ordered by reference and this row's balance closing the day is a guess`,
    noRow: (row: NamedRow) => `the ledger holds no ${englishRow(row)}`,
    severalRows: (count: number, row: NamedRow) => `${count} ledger rows are the ${englishRow(row)}`,
    noRowWithId: (rowId: string, row: NamedRow) => `the ledger holds no row with the id ${rowId}, which was the ${englishRow(row)}`,
    severalRowsWithId: (count: number, rowId: string) => `${count} ledger rows carry the id ${rowId}`,
    sharesKey: (row: NamedRow) => `the ${englishRow(row)} shares its key with another ledger row`,
    unreadableParts: (count: number): EnglishForms => ({ one: 'a part of this split cannot be read', other: `${count} parts of this split cannot be read` }),
    onePart: 'a split has at least two parts, and this one has one',
    partZero: (label: string) => `the part "${label}" is zero`,
    partOtherSign: (label: string) => `the part "${label}" has the other sign to the row`,
    partNoCategory: (label: string) => `the part "${label}" has no category`,
    partNotOnTab: (category: string, label: string) => `"${category}" of the part "${label}" is not on the categories tab`,
    partsAddUp: (total: Money, row: Money) => `the parts add up to ${formatMoney(total)} and the row is ${formatMoney(row)}`,
    countsWhole: (reasons: string) => `${reasons}, so the ledger row counts whole`,
    noRowId: 'no row_id',
    noItemRow: (rowId: string) => `the ledger holds no row with the id ${rowId}`,
    noItems: 'the items tab holds no part of this row, so it waits on To review',
    noCategoryBeside: (label: string) => `the part "${label}" has no category, which only the one part of a row may lack`,
    waitsOnReview: (reasons: string) => `${reasons}, so the ledger row counts whole and waits on To review`,
    noInvoice: (invoice: string) => `the invoices tab holds no invoice ${invoice}, so this item pays none`,
    noLabel: (label: string) => `the labels tab holds no label ${label}, so this item carries none`,
    noAccountName: 'no account name',
    labelsClash: (taken: string, bucket: string, label: string) => `${taken} and ${bucket} are both labelled "${label}"`,
    labelTakesName: (taken: string, bucket: string, label: string) => `${bucket} is labelled "${label}", which is already Kuna's name for ${taken}`,
    settings: settingsEn.settings,
    terms: settingsEn.terms,
    bucketLabels: settingsEn.bucketLabels,
    searchFault: mailEn.searchFault,
    patternProblem: invoicingEn.patternProblem,
    otherCurrency: (slug: string, currency: string, workbook: string) => `${slug} is in ${currency} but the workbook counts in ${workbook}, so its amounts read as ${workbook}`,
    namedTwice: (slug: string) => `more than one account has the short name "${slug}", so none of them counts in cash until one is renamed`,
    mailWithoutStart: "rows_from mail needs starts_on, the first day the bank's statements bring rows of",
    startWithoutMail: "starts_on and also_from are for an account whose rows come from the bank's statements",
    notSources: (text: string) =>
      `sources "${text}" is not a list of where its rows come from: mail, provider-file or by-hand in order, each later one with the day it takes over, after the day above, and mail first with its day`,
    noKey: 'no key',
    dismissedTwice: (key: string) => `${key} is dismissed on more than one row, so none of them counts`,
    noItem: 'no item',
    noClient: 'no client',
    clientNotOnTab: (client: string) => `"${client}" is not on the clients tab`,
    invoices: {
      noNumber: 'no invoice number',
      notANumber: (amount: string) => `the amount "${amount}" is not a number`,
      issuedNotADate: (issued: string) => `the issue date "${issued}" is not a date cell`,
      dueNotADate: (due: string) => `the due date "${due}" is not a date cell`,
      listedTwice: (number: string, client: string) => `invoice ${number} for ${client} is listed on more than one row, so none of them counts`,
      clientMissing: (client: string, number: string) => `${client} is not on the clients tab, so no payment can be matched to invoice ${number}`,
      periodUnread: (refused: string) => `${refused}, so the issue date stands for the delivery period`,
      badLines: (problems: readonly RegisterLinesProblem[]) =>
        `lines reads as blank, so a re-export starts from one line of the item at the amount. ${lineProblemsInWords(problems, invoicingEn).join(' ')}`,
    },
    clients: {
      noName: 'no client name',
      noIban: 'no IBAN',
      unknownLanguage: (tag: string) => `"${tag}" is not a language such as en or hr, so the mail is written in English`,
      reverseCharge: (text: string) => `reverse_charge "${text}" is neither TRUE nor FALSE, so it reads as FALSE`,
      onSeveralRows: (slug: string, rows: number) => `${slug} is on ${rows} rows, so none of them counts. Put all its IBANs in the first row, separated by commas, and delete the others`,
      sharedIban: (iban: string) => `${iban} is on another client too, so a payment from it counts for neither`,
      badLines: (problems: readonly TemplateProblem[]) =>
        `invoice_lines reads as blank, so each open plan row makes a line of the invoice. ${capitalised(templateProblemsInWords(problems, invoicingEn).join(', '))}`,
    },
    counterparties: {
      noName: 'has no name',
      nameTaken: (name: string, holder: string) => `another merged counterparty, ${holder}, is also called ${name}, so a row could not tell the two apart`,
      notAnIban: (iban: string) => `${iban} is not an IBAN`,
      ibanTaken: (iban: string, holder: string) => `another merged counterparty, ${holder}, holds the IBAN ${iban} too`,
      cardSettlementIban: (iban: string) => `${iban} is an account card purchases settle against, so its rows read under their merchant`,
      cardSettlementMerged: (iban: string, counterparty: string) =>
        `The merged counterparty ${counterparty} holds ${iban}, so card purchases cannot settle against it. Take the IBAN off ${counterparty} first.`,
    },
    rules: {
      unknownColumns: (columns: string) => `${columns} is not a column a rule can test`,
      noId: 'a row without a rule id',
      sharedId: 'the id is on more than one row, so none of them is tried',
      notANumber: (order: string) => `the order "${order}" is not a number`,
      notABoolean: (enabled: string) => `the enabled cell "${enabled}" is neither TRUE nor FALSE`,
      unknownConfidence: (confidence: string) => `the confidence "${confidence}" is neither rule nor review`,
      undefinedCategory: (category: string) => `it files rows as "${category}" at rule confidence, and the categories tab does not define it`,
      noCondition: 'no condition, so it would match every row',
      direction: (text: string) => `direction is "${text}", and it is credit, debit or blank`,
      trueFalseOrBlank: (column: string, text: string) => `${column} is "${text}", and it is TRUE, FALSE or blank`,
      trueOrBlank: (column: string, text: string) => `${column} is "${text}", and it is TRUE or blank`,
      revenueCode: (code: string) => `revenue_code is "${code}", and it is four digits`,
      labelsWithoutCategory: 'it puts labels on rows and files them under no category, so it needs a category',
      noLabel: (label: string) => `the labels tab holds no label ${label}, so the rule puts on none of it`,
      noLabelsBeforeItems: 'books from before items keep no labels, so the rule puts on none',
    },
  },
  bookProblem: (problem: CompanyBookProblem): string => companyBookProblemIn(en.problems, 'en', problem),
  writeRefusal: (refusal: CompanyWriteRefusal): string => companyWriteRefusalIn(en.problems, 'en', refusal),
}

export const hr: Translation<typeof en> = {
  problems: {
    faults: storedHr.faults,
    notAllFilled: 'category, family i bucket nisu svi popunjeni',
    unreadableShare: (text) => `owner_share „${text}” nije cijeli broj od 0 do 100, pa se čita kao prazno`,
    noRoleCarrier: (role) => `nijedna kategorija nema ulogu ${role}`,
    severalCarriers: (role, categories) => `ulogu ${role} imaju ${categories}, a smije je imati samo jedna kategorija`,
    wrongBucket: (role, slug, bucket) => `ulogu ${role} ima „${slug}” u skupini ${croatianBucket(bucket)}, a smije je imati samo kategorija skupine ${croatianBucket('owner-pay')}`,
    sharesCountAsZero: (held, why) =>
      `${plural({ one: `${held} stavka ima`, few: `${held} stavke imaju`, other: `${held} stavki ima` }, held)} udio vlasnika, ali ${why}. Zato se svaki udio broji kao 0 dok ulogu ne preuzme jedna kategorija skupine ${croatianBucket('owner-pay')}.`,
    keptWhole: (account, date, why) => `stavka računa „${account}” od ${dayLabel(date)} ostaje cijela jer ${why}`,
    notABucket: (bucket) => `„${bucket}” nije skupina`,
    unknownVat: (vat, slug) => `polje vat „${vat}” nije PDV tretman, pa se za „${slug}” čita kao „none”`,
    definedTwice: (slug) => `„${slug}” je definirana u više redaka, pa se nijedan ne broji`,
    noDate: 'polje date je prazno',
    notADateCell: (text) => `datum „${text}” nije ćelija s datumom`,
    noAccount: 'polje account je prazno',
    noAmount: (field) => `polje ${field} je prazno`,
    notANumber: (field, text) => `${field} „${text}” nije broj`,
    ledgerKeyShared: (reference) =>
      `druga stavka evidencije ima ${reference === '' ? 'isti račun, dan, iznos, saldo i opis' : `isti račun i referencu „${reference}”`}, pa aplikacija ne može razlikovati te dvije stavke`,
    balancesUnchained: (account, date) =>
      `salda stavki računa „${account}” od ${dayLabel(date)} ne proizlaze jedno iz drugoga, pa su stavke poredane po referenci, a saldo kojim ova stavka zatvara dan je pretpostavka`,
    noRow: (row) => `u evidenciji nema ove stavke: ${croatianRow(row)}`,
    severalRows: (count, row) => `${capitalised(croatianRow(row))} u evidenciji je ${count} ${plural({ one: 'put', few: 'puta', other: 'puta' }, count)}`,
    noRowWithId: (rowId, row) => `u evidenciji nema stavke s ID-om ${rowId}, a to je bila ${croatianRow(row)}`,
    severalRowsWithId: (count, rowId) =>
      `ID ${rowId} ${plural({ one: 'ima', few: 'imaju', other: 'ima' }, count)} ${count} ${plural({ one: 'stavka', few: 'stavke', other: 'stavki' }, count)} evidencije`,
    sharesKey: (row) => `${croatianRow(row)} dijeli ključ s drugom stavkom evidencije`,
    unreadableParts: (count) => ({
      one: `${count} dio ove podjele ne može se pročitati`,
      few: `${count} dijela ove podjele ne mogu se pročitati`,
      other: `${count} dijelova ove podjele ne može se pročitati`,
    }),
    onePart: 'podjela ima barem dva dijela, a ova ima jedan',
    partZero: (label) => `dio „${label}” iznosi nula`,
    partOtherSign: (label) => `dio „${label}” ima suprotan predznak od stavke`,
    partNoCategory: (label) => `dio „${label}” nema kategoriju`,
    partNotOnTab: (category, label) => `kategorija „${category}” dijela „${label}” nije među kategorijama`,
    partsAddUp: (total, row) => `dijelovi zajedno iznose ${formatMoney(total)}, a stavka ${formatMoney(row)}`,
    countsWhole: (reasons) => `${reasons}, pa se stavka evidencije broji cijela`,
    noRowId: 'polje row_id je prazno',
    noItemRow: (rowId) => `u evidenciji nema stavke s ID-om ${rowId}`,
    noItems: 'u kartici items nema nijednog dijela ove stavke, pa čeka provjeru',
    noCategoryBeside: (label) => `dio „${label}” nema kategoriju, a bez nje smije biti samo jedini dio stavke`,
    waitsOnReview: (reasons) => `${reasons}, pa se stavka evidencije broji cijela i čeka provjeru`,
    noInvoice: (invoice) => `u kartici invoices nema računa ${invoice}, pa ovaj dio ne plaća nijedan račun`,
    noLabel: (label) => `u kartici labels nema oznake ${label}, pa ovaj dio ne nosi nijednu`,
    noAccountName: 'polje account je prazno',
    labelsClash: (taken, bucket, label) => `„${taken}” i „${bucket}” imaju isti naziv „${label}”`,
    labelTakesName: (taken, bucket, label) => `Skupina „${bucket}” ima naziv „${label}”, a to je već Kunin naziv skupine „${taken}”`,
    settings: settingsHr.settings,
    terms: settingsHr.terms,
    bucketLabels: settingsHr.bucketLabels,
    searchFault: mailHr.searchFault,
    patternProblem: invoicingHr.patternProblem,
    otherCurrency: (slug, currency, workbook) => `„${slug}” je u valuti ${currency}, a datoteka broji u valuti ${workbook}, pa se njegovi iznosi čitaju kao ${workbook}`,
    namedTwice: (slug) => `više računa ima kratki naziv „${slug}”, pa se nijedan ne ubraja u novac na računima dok se jedan ne preimenuje`,
    mailWithoutStart: 'rows_from mail traži starts_on, prvi dan od kojega izvodi banke donose retke',
    startWithoutMail: 'starts_on i also_from vrijede za račun čiji retci stižu iz izvoda banke',
    notSources: (text) =>
      `sources "${text}" nije popis odakle stižu njegovi retci: mail, provider-file ili by-hand redom, svaki sljedeći s danom od kojega preuzima, nakon dana iznad, i mail na prvom mjestu sa svojim danom`,
    noKey: 'polje key je prazno',
    dismissedTwice: (key) => `${key} je odbačen u više redaka, pa se nijedan ne broji`,
    noItem: 'polje item je prazno',
    noClient: 'polje client je prazno',
    clientNotOnTab: (client) => `„${client}” nije u popisu klijenata`,
    invoices: {
      noNumber: 'polje number je prazno',
      notANumber: (amount) => `iznos „${amount}” nije broj`,
      issuedNotADate: (issued) => `datum izdavanja „${issued}” nije ćelija s datumom`,
      dueNotADate: (due) => `dospijeće „${due}” nije ćelija s datumom`,
      listedTwice: (number, client) => `račun ${number} za „${client}” naveden je u više redaka, pa se nijedan ne broji`,
      clientMissing: (client, number) => `„${client}” nije u popisu klijenata, pa se s računom ${number} ne može povezati nijedna uplata`,
      periodUnread: (refused) => `${refused}, pa datum izdavanja vrijedi i za razdoblje isporuke`,
      badLines: (problems) => `lines se čita kao prazno, pa ponovni izvoz počinje od jedne stavke s opisom iz polja item i ukupnim iznosom. ${lineProblemsInWords(problems, invoicingHr).join(' ')}`,
    },
    clients: {
      noName: 'polje client je prazno',
      noIban: 'polje iban je prazno',
      unknownLanguage: (tag) => `„${tag}” nije jezik poput „en” ili „hr”, pa se poruka piše na engleskom`,
      reverseCharge: (text) => `reverse_charge „${text}” nije ni TRUE ni FALSE, pa se čita kao FALSE`,
      onSeveralRows: (slug, rows) =>
        `„${slug}” je u ${rows} ${plural({ one: 'retku', few: 'retka', other: 'redaka' }, rows)}, pa se nijedan ne broji. Sve njegove IBAN-ove upišite u prvi redak, odvojene zarezima, a ostale retke obrišite`,
      sharedIban: (iban) => `${iban} je i kod drugog klijenta, pa se uplata s njega ne broji ni za jednog`,
      badLines: (problems) => `invoice_lines se čita kao prazno, pa svaki otvoreni redak plana daje jednu stavku računa. ${capitalised(templateProblemsInWords(problems, invoicingHr).join(', '))}`,
    },
    counterparties: {
      noName: 'nema naziv',
      nameTaken: (name, holder) => `i drugi spojeni partner, ${holder}, zove se ${name}, pa stavka ne bi znala čija je`,
      notAnIban: (iban) => `${iban} nije IBAN`,
      ibanTaken: (iban, holder) => `i drugi spojeni partner, ${holder}, ima IBAN ${iban}`,
      cardSettlementIban: (iban) => `${iban} je račun na koji se knjiže kartična plaćanja, pa se njegove stavke čitaju pod trgovcem`,
      cardSettlementMerged: (iban, counterparty) =>
        `Spojeni partner ${counterparty} ima IBAN ${iban}, pa se kartična plaćanja ne mogu knjižiti na njega. Najprije uklonite IBAN s partnera ${counterparty}.`,
    },
    rules: {
      unknownColumns: (columns) => `${columns}: nije stupac koji pravilo može provjeravati`,
      noId: 'redak bez oznake pravila',
      sharedId: 'oznaka je u više redaka, pa se nijedan od njih ne isprobava',
      notANumber: (order) => `redoslijed (order) „${order}” nije broj`,
      notABoolean: (enabled) => `ćelija enabled „${enabled}” nije ni TRUE ni FALSE`,
      unknownConfidence: (confidence) => `confidence „${confidence}” nije ni rule ni review`,
      undefinedCategory: (category) => `razvrstava stavke kao „${category}” uz sigurnost rule, a ta kategorija nije među kategorijama`,
      noCondition: 'nema uvjeta, pa bi odgovaralo svakoj stavci',
      direction: (text) => `polje direction je „${text}”, a smije biti „credit”, „debit” ili prazno`,
      trueFalseOrBlank: (column, text) => `${column} je „${text}”, a smije biti TRUE, FALSE ili prazno`,
      trueOrBlank: (column, text) => `${column} je „${text}”, a smije biti TRUE ili prazno`,
      revenueCode: (code) => `revenue_code je „${code}”, a mora imati četiri znamenke`,
      labelsWithoutCategory: 'stavlja oznake na stavke, a ne razvrstava ih ni u jednu kategoriju, pa mu treba kategorija',
      noLabel: (label) => `u kartici labels nema oznake ${label}, pa je pravilo ne stavlja`,
      noLabelsBeforeItems: 'datoteke iz vremena prije dijelova ne vode oznake, pa pravilo ne stavlja nijednu',
    },
  },
  bookProblem: (problem) => companyBookProblemIn(hr.problems, 'hr', problem),
  writeRefusal: (refusal) => companyWriteRefusalIn(hr.problems, 'hr', refusal),
}

export const words = language === 'hr' ? hr : en

/** A Company record's label in the language on screen, with a category named as the screens name it. */
export function companyLabelInWords(label: RecordLabel): string {
  return labelInWords(label, { category: (slug) => unlabelledName(slug) })
}
