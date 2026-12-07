import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { en as mailEn, hr as mailHr } from '../../../../shared/mail/domain/words'
import type { MailSearchFault } from '../../../../shared/mail/domain/mailSource'
import { decimalText } from '../../../../shared/money/decimal'
import type { Decimal } from '../../../../shared/money/decimal'
import { formatQuantity } from '../../../../shared/money/moneyFormat'
import { LABEL_PLACES, bookFaultIn, choiceIn, dependentRefusalIn, en as storedEn, hr as storedHr, labelInWords } from '../../../../shared/storage/application/words'
import type { LabelChoices } from '../../../../shared/storage/application/words'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { isBookFault } from '../../../../shared/storage/domain/storedFields'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { IncomeKind } from '../domain/income'
import type { InvestmentBookProblem } from '../domain/investmentBookProblem'
import type { InvestmentWriteRefusal } from '../domain/investmentWriteRefusal'
import { MIXES } from '../domain/mixGroup'
import type { Mix } from '../domain/mixGroup'
import { en as holdingsEn, hr as holdingsHr, sourcesRefusalIn } from '../../holdings/application/words'
import { hr as recordHr } from '../domain/words'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A field keeps its name as the file stores it, such as source_symbol.
// English keeps the file's dates and decimals, and Croatian writes them its own way.

/** Why an Investments write is refused, in one language's words, a problem of a record it would harm as `bookProblem` words it. */
function investmentWriteRefusalIn(said: typeof holdingsEn, saidOfStorage: typeof storedEn.refusals, bookProblem: (problem: InvestmentBookProblem) => string, refusal: InvestmentWriteRefusal): string {
  const byMix = (mix: string): string => ((MIXES as readonly string[]).includes(mix) ? said.byMix[mix as Mix] : mix)
  switch (refusal.kind) {
    case 'sale-beyond':
      return said.saleBeyond(refusal.instrument, refusal.date)
    case 'transfer-beyond':
      return said.transferBeyond(refusal.instrument, refusal.date)
    case 'split-empties':
      return said.splitEmpties(refusal.instrument, refusal.date)
    case 'quote-currency-kept':
      return said.quoteCurrencyKept(refusal.instrument, refusal.currency)
    case 'targets-of-two-mixes':
      return said.targetsOfTwoMixes(byMix(refusal.added), byMix(refusal.kept))
    case 'mail-owns-account':
      return said.mailOwnsAccount(refusal.account)
    case 'import-key-held':
      return said.importKeyHeld
    case 'account-sources':
      return `${refusal.account}: ${sourcesRefusalIn(said, refusal.refusal, refusal.undoing)}`
    case 'dependent-left-out':
    case 'dependent-problem':
      return dependentRefusalIn(saidOfStorage, refusal, bookProblem, investmentsLabelInWords)
  }
}

/** A problem the Investments file's reading finds, in one language's words. */
function investmentBookProblemIn(said: typeof en.problems, problem: InvestmentBookProblem): string {
  if (isBookFault(problem)) return bookFaultIn(said.faults, problem)
  switch (problem.kind) {
    case 'not-a-decimal':
      return said.notADecimal(problem.field, problem.text)
    case 'below-zero':
      return said.belowZero(problem.field)
    case 'over-hundred':
      return said.overHundred(problem.field)
    case 'not-a-currency':
      return said.notACurrency(problem.field, problem.text)
    case 'rate-for-euros':
      return said.rateForEuros
    case 'no-rate':
      return said.noRate(problem.currency)
    case 'not-a-country':
      return said.notACountry(problem.field, problem.text)
    case 'not-a-flag':
      return said.notAFlag(problem.field, problem.text)
    case 'not-an-isin':
      return said.notAnIsin(problem.text)
    case 'not-an-exchange':
      return said.notAnExchange(problem.text)
    case 'bond-fields-without':
      return said.bondFieldsWithout
    case 'type-of-other-class':
      return said.typeOfOtherClass(problem.type, problem.instrumentClass)
    case 'quoting-of-other-type':
      return said.quotingOfOtherType(problem.quoted, problem.type)
    case 'distribution-of-fund-only':
      return said.distributionOfFundOnly
    case 'source-symbol-by-hand':
      return said.sourceSymbolByHand
    case 'instrument-needed':
      return said.instrumentNeeded(problem.income)
    case 'reversal-without-note':
      return said.reversalWithoutNote
    case 'withheld-against-gross':
      return said.withheldAgainstGross
    case 'withheld-over-gross':
      return said.withheldOverGross
    case 'same-currencies':
      return said.sameCurrencies
    case 'units-or-cash':
      return said.unitsOrCash
    case 'same-accounts':
      return said.sameAccounts
    case 'not-a-whole-number':
      return said.notAWholeNumber(problem.field, problem.text)
    case 'no-split':
      return said.noSplit
    case 'same-instruments':
      return said.sameInstruments
    case 'cost-share-outside':
      return said.costShareOutside(problem.text)
    case 'not-sources':
      return said.notSources(problem.text)
    case 'start-without-mail':
      return said.startWithoutMail
    case 'mail-without-start':
      return said.mailWithoutStart
    case 'check-changes-nothing':
      return said.checkChangesNothing
    case 'mail-reader-no-recipe':
      return said.mailReaderNoRecipe
    case 'mail-reader-no-sender':
      return said.mailReaderNoSender
    case 'unsearchable':
      return said.unsearchable(problem.search)
    case 'no-account':
      return said.noAccount(problem.field)
    case 'no-instrument':
      return said.noInstrument(problem.field)
    case 'isin-shared':
      return said.isinShared(problem.isin)
    case 'rate-for-euro-instrument':
      return said.rateForEuroInstrument(problem.instrument)
    case 'no-rate-for-instrument':
      return said.noRateForInstrument(problem.instrument, problem.currency)
    case 'accrued-not-bond':
      return said.accruedNotBond(problem.instrument)
    case 'received-in-other-currency':
      return said.receivedInOtherCurrency(problem.received, problem.currency, problem.parentCurrency)
    case 'price-shares-day':
      return said.priceSharesDay(problem.instrument, problem.date)
    case 'fund-mix-group-shared':
      return said.fundMixGroupShared(problem.instrument, problem.group)
    case 'fund-mix-not-whole':
      return said.fundMixNotWhole(problem.instrument, problem.mix, problem.sum)
    case 'target-group-shared':
      return said.targetGroupShared(problem.group)
    case 'targets-not-whole':
      return said.targetsNotWhole(problem.mix, problem.sum)
    case 'check-shared':
      return said.checkShared(problem.check)
    case 'mail-reader-shared':
      return said.mailReaderShared(problem.recipe)
    case 'not-a-city':
      return said.settingNotACity(problem.key, problem.text)
  }
}

export const en = {
  /** Why the Investments file's reading leaves a record out or doubts it. */
  problems: {
    faults: storedEn.faults,
    notADecimal: (name: string, text: string) => `${name} "${text}" is not a decimal number with at most twelve decimals, such as 12.5`,
    belowZero: (name: string) => `${name} is below zero`,
    notACurrency: (name: string, text: string) => `${name} "${text}" is not a currency code such as USD`,
    rateForEuros: 'rate is filled, but the amount is in EUR',
    noRate: (currency: string) => `no rate, which an amount in ${currency} needs, in ${currency} per EUR`,
    notAnIsin: (text: string) => `isin "${text}" is not an ISIN such as US0378331005`,
    notAnExchange: (text: string) => `exchange "${text}" is not a market identifier code such as XETR`,
    bondFieldsWithout: 'coupon and maturity belong to a bond quoted in percent only',
    typeOfOtherClass: (type: string, instrumentClass: string) => `type ${type} holds class ${instrumentClass} only`,
    quotingOfOtherType: (quoted: string, type: string) => `quoted ${quoted} belongs to type ${type} only`,
    distributionOfFundOnly: 'distribution belongs to type fund only',
    sourceSymbolByHand: 'source_symbol is filled, but the prices are entered by hand',
    notAFlag: (name: string, text: string) => `${name} "${text}" is not true or false`,
    withheldOverGross: 'withheld is more than gross',
    reversalWithoutNote: 'gross is below zero, which only a reversal with a note saying so may be',
    withheldAgainstGross: 'withheld is above zero while gross is below',
    instrumentNeeded: (kind: IncomeKind) => `a ${kind} names its instrument`,
    unitsOrCash: 'a transfer moves either instrument and quantity, or currency and amount',
    sameAccounts: 'from and to are the same account',
    sameCurrencies: 'sold_currency and bought_currency are the same',
    notAWholeNumber: (name: string, text: string) => `${name} "${text}" is not a whole number above zero`,
    noSplit: 'new and old are the same, so nothing splits',
    sameInstruments: 'instrument and received are the same instrument',
    costShareOutside: (text: string) => `cost_share "${text}" is not from 0 to 1`,
    noAccount: (field: string) => `${field} names no investment account in the file`,
    noInstrument: (field: string) => `${field} names no instrument in the file`,
    isinShared: (isin: string) => `another instrument has the ISIN ${isin} too`,
    rateForEuroInstrument: (instrument: string) => `rate is filled, but "${instrument}" is quoted in EUR`,
    noRateForInstrument: (instrument: string, currency: string) => `no rate, which a trade of "${instrument}" in ${currency} needs, in ${currency} per EUR`,
    accruedNotBond: (instrument: string) => `accrued is filled, but "${instrument}" is not a bond quoted in percent`,
    receivedInOtherCurrency: (received: string, currency: string, parentCurrency: string) => `"${received}" is quoted in ${currency}, and its parent in ${parentCurrency}`,
    priceSharesDay: (instrument: string, date: CivilDate) => `another price of "${instrument}" is for ${dayLabel(date)} too`,
    overHundred: (name: string) => `${name} is more than 100`,
    notACountry: (name: string, text: string) => `${name} "${text}" is not a country code such as US, or a region: world, europe, north-america, asia-pacific, emerging-markets`,
    fundMixNotWhole: (instrument: string, mix: string, sum: Decimal) => `the lines of "${instrument}" by ${mix} add up to ${decimalText(sum)}%, not 100%`,
    fundMixGroupShared: (instrument: string, group: string) => `another line of "${instrument}" is for ${group} too`,
    targetsNotWhole: (mix: string, sum: Decimal) => `the targets by ${mix} add up to ${decimalText(sum)}%, not 100%`,
    targetGroupShared: (group: string) => `another target is for ${group} too`,
    checkShared: (check: string) => `another record changes the ${check} check too`,
    mailReaderShared: (recipe: string) => `another record reads the mail of ${recipe} too`,
    settingNotACity: (key: string, text: string) => `${key} "${text}" is neither a code of Porezna's 2023 surtax table nor none`,
    mailReaderNoRecipe: 'it names no recipe',
    mailReaderNoSender: 'it is on, but has no sender',
    mailWithoutStart: 'rows_from mail needs starts_on, the first day the report brings rows of',
    startWithoutMail: 'starts_on and also_from are for an account whose rows come from the mail',
    notSources: (text: string) =>
      `sources "${text}" is not a list of where its rows come from: mail, provider-file or by-hand in order, each later one with the day it takes over, after the day above, and mail first with its day`,
    checkChangesNothing: 'threshold is blank or the default, and off is not true, so it changes nothing',
    unsearchable: (search: MailSearchFault) => mailEn.searchFault(search),
  },
  bookProblem: (problem: InvestmentBookProblem): string => investmentBookProblemIn(en.problems, problem),
  writeRefusal: (refusal: InvestmentWriteRefusal): string => investmentWriteRefusalIn(holdingsEn, storedEn.refusals, en.bookProblem, refusal),
}

export const hr: Translation<typeof en> = {
  problems: {
    faults: storedHr.faults,
    notADecimal: (name, text) => `${name} „${text}” nije decimalni broj s najviše dvanaest decimala, na primjer 12.5`,
    belowZero: (name) => `polje ${name} je manje od nule`,
    notACurrency: (name, text) => `${name} „${text}” nije oznaka valute, na primjer USD`,
    rateForEuros: 'polje rate je popunjeno, a iznos je u EUR',
    noRate: (currency) => `nema polja rate, koje treba iznos u ${currency}, u ${currency} za 1 EUR`,
    notAnIsin: (text) => `isin „${text}” nije ISIN, na primjer US0378331005`,
    notAnExchange: (text) => `exchange „${text}” nije oznaka tržišta (MIC), na primjer XETR`,
    bondFieldsWithout: 'coupon i maturity pripadaju samo obveznici koja kotira u postotku',
    typeOfOtherClass: (type, instrumentClass) => `type ${type} drži samo class ${instrumentClass}`,
    quotingOfOtherType: (quoted, type) => `quoted ${quoted} pripada samo type ${type}`,
    distributionOfFundOnly: 'distribution pripada samo type fund',
    sourceSymbolByHand: 'polje source_symbol je popunjeno, a cijene se unose ručno',
    notAFlag: (name, text) => `${name} „${text}” nije true ni false`,
    withheldOverGross: 'withheld je veći od gross',
    reversalWithoutNote: 'gross je manji od nule, a to smije biti samo storniranje s napomenom koja to kaže',
    withheldAgainstGross: 'withheld je veći od nule, a gross manji',
    instrumentNeeded: (kind) => `${recordHr.incomeKinds[kind]} navodi svoj instrument`,
    unitsOrCash: 'prijenos prenosi ili instrument i quantity ili currency i amount',
    sameAccounts: 'from i to su isti račun',
    sameCurrencies: 'sold_currency i bought_currency su iste',
    notAWholeNumber: (name, text) => `${name} „${text}” nije cijeli broj veći od nule`,
    noSplit: 'new i old su isti, pa se ništa ne dijeli',
    sameInstruments: 'instrument i received su isti instrument',
    costShareOutside: (text) => `cost_share „${text}” nije između 0 i 1`,
    noAccount: (field) => `u datoteci nema investicijskog računa koji navodi polje ${field}`,
    noInstrument: (field) => `u datoteci nema instrumenta koji navodi polje ${field}`,
    isinShared: (isin) => `i drugi instrument ima ISIN ${isin}`,
    rateForEuroInstrument: (instrument) => `polje rate je popunjeno, a „${instrument}” kotira u EUR`,
    noRateForInstrument: (instrument, currency) => `nema polja rate, koje treba transakcija instrumenta „${instrument}” u ${currency}, u ${currency} za 1 EUR`,
    accruedNotBond: (instrument) => `polje accrued je popunjeno, a „${instrument}” nije obveznica koja kotira u postotku`,
    receivedInOtherCurrency: (received, currency, parentCurrency) => `„${received}” kotira u ${currency}, a matični instrument u ${parentCurrency}`,
    priceSharesDay: (instrument, date) => `i druga cijena instrumenta „${instrument}” je za ${dayLabel(date)}`,
    overHundred: (name) => `polje ${name} je veće od 100`,
    notACountry: (name, text) => `${name} „${text}” nije oznaka države, na primjer US, ni regija: world, europe, north-america, asia-pacific, emerging-markets`,
    fundMixNotWhole: (instrument, mix, sum) => `retci instrumenta „${instrument}” za ${mix} zbrajaju se na ${formatQuantity(sum, LABEL_PLACES)} %, a ne na 100 %`,
    fundMixGroupShared: (instrument, group) => `i drugi redak instrumenta „${instrument}” je za ${group}`,
    targetsNotWhole: (mix, sum) => `ciljevi za ${mix} zbrajaju se na ${formatQuantity(sum, LABEL_PLACES)} %, a ne na 100 %`,
    targetGroupShared: (group) => `i drugi cilj je za ${group}`,
    checkShared: (check) => `i drugi zapis mijenja provjeru ${check}`,
    mailReaderShared: (recipe) => `i drugi zapis čita poštu recepta ${recipe}`,
    settingNotACity: (key, text) => `${key} „${text}” nije ni šifra iz tablice prireza Porezne za 2023. ni none`,
    mailReaderNoRecipe: 'ne navodi recept',
    mailReaderNoSender: 'uključeno je, ali nema pošiljatelja',
    mailWithoutStart: 'rows_from mail traži starts_on, prvi dan od kojega izvješće donosi retke',
    startWithoutMail: 'starts_on i also_from vrijede za račun čiji retci stižu poštom',
    notSources: (text) =>
      `sources "${text}" nije popis odakle stižu njegovi retci: mail, provider-file ili by-hand redom, svaki sljedeći s danom od kojega preuzima, nakon dana iznad, i mail na prvom mjestu sa svojim danom`,
    checkChangesNothing: 'polje threshold je prazno ili jednako zadanom, a off nije true, pa zapis ništa ne mijenja',
    unsearchable: (search) => mailHr.searchFault(search),
  },
  bookProblem: (problem) => investmentBookProblemIn(hr.problems, problem),
  writeRefusal: (refusal) => investmentWriteRefusalIn(holdingsHr, storedHr.refusals, hr.bookProblem, refusal),
}

export const words = language === 'hr' ? hr : en

/** How a trade's side, an income's and a cash movement's kind and a mix read in a record's label. English keeps them as the file stores them. */
const CROATIAN_LABEL_CHOICES: LabelChoices = {
  'trade-side': (text) => choiceIn(recordHr.sides, text)?.toLowerCase() ?? null,
  'income-kind': (text) => choiceIn(recordHr.incomeKinds, text)?.toLowerCase() ?? null,
  'cash-movement-kind': (text) => choiceIn(recordHr.movementKinds, text)?.toLowerCase() ?? null,
  mix: (text) => choiceIn(recordHr.mixes, text),
}

/** An Investments record's label in the language on screen. */
export function investmentsLabelInWords(label: RecordLabel): string {
  return labelInWords(label, language === 'hr' ? CROATIAN_LABEL_CHOICES : {})
}
