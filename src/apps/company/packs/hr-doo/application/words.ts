import type { CivilDate } from '../../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../../shared/calendar/dayLabel'
import { formatRate } from '../../../../../shared/money/moneyFormat'
import { plainAmount } from '../../../../../shared/money/money'
import { shareFromPercent, shareFromRatio } from '../../../../../shared/money/percent'
import type { Language } from '../../../../../shared/text/language'
import { listInWords } from '../../../../../shared/text/listInWords'
import type { Translation } from '../../../../../shared/text/translation'
import { en as settingsEn, hr as settingsHr } from '../../../settings/domain/words'
import { croatianBucket } from '../../../workbook/domain/bucketNames'
import { counted } from '../../../workbook/domain/slug'
import type { SlugRefusal } from '../../../workbook/domain/slug'
import { en as bookEn, hr as bookHr } from '../../../workbook/application/recordWords'
import { companyLabelInWords } from '../../../workbook/application/words'
import { ITEM_RECORDS } from '../../../workbook/domain/coreKinds'
import { keyOfRecordId } from '../../../../../shared/storage/domain/recordId'
import type { AdvanceItemProblem } from '../domain/advanceRepayments'
import { companyFactsErrors } from '../domain/companyFacts'
import type { CompanyFactsDraft, CompanyFactsField } from '../domain/companyFacts'
import type { HrDooKeptReason } from '../domain/hrDooKeptReason'
import type { HrDooProblem, YearEndTieParts } from '../domain/hrDooProblem'
import type { HrDooWriteRefusal } from '../domain/hrDooWriteRefusal'
import { planGuardInWords, scenarioGuardInWords } from './guardWords'
import { scenarioName } from '../domain/scenarios/startingScenarios'
import { TRIP_ITEM_FIELDS, TRIP_ROW_FIELDS } from '../domain/trips/tripBankRows'
import type { TripRowProblem } from '../domain/trips/tripBankRows'
import type { TripFault } from '../domain/trips/tripReading'
import type { TripProblem } from '../domain/trips/tripRules'
import { en as domainEn, hr as domainHr } from '../domain/words'
import type { LocalUnitProblem } from '../ruleset/localUnits'
import { en as rulesetEn, hr as rulesetHr, localUnitProblemIn } from '../ruleset/words'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A field keeps its name as the tab stores it, such as residence_city.
// A stored choice such as pd-nn, and TRUE and FALSE, stay as the settings tab writes them.

type ProblemWords = typeof en.problems

function tieParts(said: ProblemWords, parts: YearEndTieParts): string {
  switch (parts) {
    case 'income-less-expenses':
      return said.incomeLessExpenses
    case 'asset-lines':
      return said.assetLines
    case 'equity-and-liabilities':
      return said.equityAndLiabilities
  }
}

function tripFaultIn(said: ProblemWords, fault: TripFault): string {
  switch (fault.kind) {
    case 'none':
      return said.none(fault.field)
    case 'not-a-moment':
      return said.notAMoment(fault.field, fault.text)
    case 'not-whole-from':
      return said.notWholeFrom(fault.field, fault.text, fault.least)
    case 'km-rate-above-zero':
      return said.kmRateAboveZero
    case 'go-together':
      return said.goTogether(fault.first, fault.second)
    case 'odometer-backwards':
      return said.odometerBackwards(fault.start, fault.end)
    case 'not-meals':
      return said.notMeals(fault.entry, fault.most)
    case 'not-foreign-amount':
      return said.notForeignAmount(fault.text)
    case 'not-a-currency':
      return said.notACurrency(fault.text)
  }
}

function tripProblemIn(said: ProblemWords, problem: TripProblem): string {
  switch (problem.kind) {
    case 'number-twice':
      return said.numberTwice(problem.number)
    case 'no-traveller':
      return said.noTraveller(problem.traveller)
    case 'unknown-country':
      return said.unknownCountry(problem.country)
    case 'returned-without-left':
      return said.returnedWithoutLeft
    case 'returned-before-left':
      return said.returnedBeforeLeft
    case 'abroad-needs-borders':
      return said.abroadNeedsBorders
    case 'borders-at-home':
      return said.bordersAtHome
    case 'borders-out-of-order':
      return said.bordersOutOfOrder
    case 'borders-outside-trip':
      return said.bordersOutsideTrip
    case 'too-many-days':
      return said.tooManyDays(problem.days, problem.longest)
    case 'lasted-too-long':
      return said.lastedTooLong(problem.longest)
    case 'car-without-private-car':
      return said.carWithoutPrivateCar
    case 'private-car-needs-car':
      return said.privateCarNeedsCar
    case 'private-car-needs-odometer':
      return said.privateCarNeedsOdometer
    case 'legs-beyond-odometer':
      return said.legsBeyondOdometer(problem.legs, problem.driven)
    case 'meals-without-times':
      return said.mealsWithoutTimes
    case 'too-many-meals':
      return said.tooManyMeals(problem.meals, problem.lines)
    case 'settled-without-times':
      return said.settledWithoutTimes
    case 'settled-without-report':
      return said.settledWithoutReport
    case 'no-trip':
      return said.noTrip
  }
}

/** Why one item an advance names does not count as what paid it back, in the reading words given. */
function advanceItemIn(said: typeof domainEn.reading, problem: AdvanceItemProblem): string {
  switch (problem.kind) {
    case 'not-a-payment':
      return said.advanceItemNotAPayment(keyOfRecordId(ITEM_RECORDS, problem.item))
    case 'named-before':
      return said.advanceItemNamedBefore(keyOfRecordId(ITEM_RECORDS, problem.item))
    case 'more-than-paid':
      return said.advanceRepaidMore(plainAmount(problem.repaid))
  }
}

/** What a problem with a trip's link to a bank row says, in the trip reading words given. */
function tripRowProblemIn(said: typeof domainEn.tripReading, problem: TripRowProblem): string {
  switch (problem.kind) {
    case 'row-gone':
      return said.rowGone(problem.byItems ? TRIP_ITEM_FIELDS[problem.link] : TRIP_ROW_FIELDS[problem.link], problem.named)
    case 'no-advance':
      return said.noAdvanceToLink
    case 'linked-twice':
      return said.rowLinkedTwice(TRIP_ROW_FIELDS[problem.link], problem.number)
  }
}

/** A name refusal with each use counted as the phrase given says it, such as "3 assets". */
function namedUses(refusal: SlugRefusal<number>, phrase: Parameters<typeof counted>[0]): SlugRefusal {
  return refusal.kind === 'in-use' ? { ...refusal, uses: refusal.uses.map(counted(phrase)) } : refusal
}

/** Why a write to the pack's records is refused, in one language's words. */
function hrDooRefusalIn(said: typeof domainEn, book: typeof bookEn, saidIn: Language, refusal: HrDooWriteRefusal): string {
  switch (refusal.kind) {
    case 'advance-item':
      return `${companyLabelInWords(refusal.advance)}: ${advanceItemIn(said.reading, refusal.problem)}`
    case 'grant-name':
      return book.slugRefusal(namedUses(refusal.refusal, said.uses.assets))
    case 'employee-name':
      return book.slugRefusal(namedUses(refusal.refusal, said.uses.trips))
    case 'scenario-name':
      return book.slugRefusal(namedUses(refusal.refusal, said.uses.planTabRows))
    case 'already-a-scenario':
      return said.writes.alreadyAScenario(refusal.scenario)
    case 'scenario-stopped':
      return said.writes.scenarioStopped(scenarioName(refusal.scenario), scenarioGuardInWords(refusal.guard, saidIn))
    case 'plan-guard':
      return planGuardInWords(refusal.guard, saidIn)
    case 'plan-tab':
      return said.writes.planTab(planGuardInWords(refusal.guard, saidIn))
    case 'trip-still-named':
      return said.writes.tripStillNamed(companyLabelInWords(refusal.trip), refusal.count)
    case 'trip-row':
      return `${refusal.trip}: ${tripRowProblemIn(said.tripReading, refusal.problem)}`
  }
}

/** Why the pack keeps a row whole or an item as it is, in one language's words. */
function hrDooKeptIn(said: typeof en.kept, why: HrDooKeptReason): string {
  switch (why.kind) {
    case 'assets-claim':
      return said.assetsClaim(why.assets)
    case 'trip-files':
      return said.tripFiles(why.trip)
    case 'advance-repaid':
      return said.advanceRepaid(why.description || dayLabel(why.date))
  }
}

/** A problem the pack's reading or its company fact settings find, in one language's words. */
function hrDooProblemIn(said: ProblemWords, problem: HrDooProblem): string {
  switch (problem.kind) {
    case 'listed-twice':
      return said.listedTwice(problem.key)
    case 'key-listed-twice':
      return said.keyListedTwice(problem.key)
    case 'no-grant-name':
      return said.noGrantName
    case 'fixed-then-assets-needs-parts':
      return said.fixedThenAssetsNeedsParts
    case 'straight-line-needs-period':
      return said.straightLineNeedsPeriod
    case 'parts-go-together':
      return said.partsGoTogether
    case 'parts-negative':
      return said.partsNegative
    case 'parts-add-up':
      return said.partsAddUp(plainAmount(problem.total), plainAmount(problem.amount))
    case 'not-whole-or-amount':
      return said.notWholeOrAmount(problem.field, problem.text)
    case 'no-date':
      return said.noDate
    case 'not-a-date-cell':
      return said.notADateCell(problem.text)
    case 'no-amount':
      return said.noAmount
    case 'no-label':
      return said.noLabel(problem.label)
    case 'not-a-number':
      return said.notANumber(problem.text)
    case 'zero':
      return said.zero
    case 'negative-advance':
      return said.negativeAdvance
    case 'no-category':
      return said.noCategory
    case 'not-on-categories':
      return said.notOnCategories(problem.category)
    case 'advance-bucket':
      return said.advanceBucket(problem.category, problem.bucket)
    case 'advance-item':
      return said.advanceItem(problem.problem)
    case 'no-asset-name':
      return said.noAssetName
    case 'not-a-flag':
      return said.notAFlag(problem.field, problem.text)
    case 'no-grant-on-tab':
      return said.noGrantOnTab(problem.grant)
    case 'asset-payment-unchecked':
      return said.unchecked(problem.byDateAndAmount, problem.day)
    case 'asset-no-linked-payment':
      return said.noLinkedPayment(problem.row)
    case 'no-employee-name':
      return said.noEmployeeName
    case 'residence-city':
      return said.residenceCity(problem.problem)
    case 'agreed-gross-above-zero':
      return said.agreedGrossAboveZero
    case 'not-whole-between':
      return said.notWholeBetween(problem.field, problem.text, problem.least, problem.most)
    case 'director-twice':
      return said.directorTwice
    case 'no-city':
      return said.noCity
    case 'shared-iban':
      return said.sharedIban(problem.iban)
    case 'no-scenario-name':
      return said.noScenarioName
    case 'outside-year':
      return said.outsideYear(problem.field, problem.day, problem.year)
    case 'not-a-tax-free-item':
      return said.notATaxFreeItem(problem.item)
    case 'not-an-amount-above-zero':
      return said.notAnAmountAboveZero(problem.text, problem.or === 'floor' ? said.orFloor : problem.or === 'max' ? said.orMax : '')
    case 'years-of-scenario':
      return said.yearsOfScenario(problem.scenario, problem.years)
    case 'same-component':
      return said.sameComponent(problem.scenario)
    case 'labels-differ':
      return said.labelsDiffer(problem.scenario)
    case 'no-konto':
      return said.noKonto
    case 'no-line':
      return said.noLine
    case 'not-a-line':
      return said.notALine(problem.line, problem.statement, problem.lines)
    case 'amount-not-a-number':
      return said.amountNotANumber(problem.text)
    case 'amount-not-a-date':
      return said.amountNotADate(problem.text)
    case 'amount-not-a-rate':
      return said.amountNotARate(problem.text)
    case 'rate-above-one':
      return said.rateAboveOne(problem.rate)
    case 'amount-not-whole':
      return said.amountNotWhole(problem.text)
    case 'categories-on-konto-only':
      return said.categoriesOnKontoOnly
    case 'not-on-categories-tab':
      return said.notOnCategoriesTab(problem.categories)
    case 'tie':
      return said.tie(problem.year, tieParts(said, problem.parts), plainAmount(problem.computed), problem.line, plainAmount(problem.stated), plainAmount(problem.apart))
    case 'plan-not-a-month':
      return said.plan.notAMonth(problem.text)
    case 'plan-no-item':
      return said.plan.noItem
    case 'plan-revenue-elsewhere':
      return said.plan.revenueElsewhere
    case 'plan-scenario-has-no-month':
      return said.plan.scenarioHasNoMonth
    case 'plan-no-scenario':
      return said.plan.noScenario
    case 'plan-purchase-needs-date':
      return said.plan.purchaseNeedsDate
    case 'plan-not-the-month-of':
      return said.plan.notTheMonthOf(problem.month, problem.date)
    case 'plan-dividend-needs-month':
      return said.plan.dividendNeedsMonth
    case 'plan-not-in-year':
      return said.plan.notInYear(problem.date, problem.year)
    case 'plan-scenario-listed-twice':
      return said.plan.listedTwice(said.plan.scenarioFrom(problem.from, problem.year))
    case 'plan-item-listed-twice':
      return said.plan.listedTwice(said.plan.itemFor(problem.item, problem.month, problem.year))
    case 'plan-not-a-scenario':
      return said.plan.notAScenario(problem.scenario)
    case 'plan-not-an-item':
      return said.plan.notAnItem(problem.item, problem.keywords)
    case 'trip-fault':
      return tripFaultIn(said, problem.fault)
    case 'trip-problem':
      return tripProblemIn(said, problem.problem)
    case 'trip-row':
      return said.tripRow(problem.problem)
    case 'fact-not-a-day':
      return said.facts.notADay(problem.value)
    case 'fact-neither':
      return said.facts.neither(problem.value, problem.choices)
    case 'fact-not-a-flag':
      return said.facts.notAFlag(problem.value)
    case 'fact-not-a-rate':
      return said.facts.notARate(problem.value)
    case 'fact-rate-above-one':
      return said.facts.rateAboveOne(problem.number)
    case 'fact-rate-needs-sign':
      return said.facts.rateNeedsSign(problem.number)
    case 'fact-rate-range':
      return said.facts.rateRange
  }
}

export const en = {
  /** Why a row of the pack's tabs cannot be read, as the problems card lists it, or why a company fact setting cannot be used. */
  problems: {
    listedTwice: (key: string) => `"${key}" is listed on more than one row, so none of them counts`,
    keyListedTwice: (key: string) => `${key} is listed on more than one row, so none of them counts`,
    noGrantName: 'no grant name',
    fixedThenAssetsNeedsParts: 'a fixed-then-assets release needs fixed_part and variable_part',
    straightLineNeedsPeriod: 'a straight-line release needs period_from and period_to',
    partsGoTogether: 'fixed_part and variable_part go together, and only one is filled',
    partsNegative: 'fixed_part and variable_part cannot be negative',
    partsAddUp: (total: string, amount: string) => `fixed_part and variable_part add up to ${total}, not the amount ${amount}`,
    notWholeOrAmount: (name: string, text: string) => `${name} "${text}" is neither whole nor an amount above zero`,
    noDate: 'no date',
    notADateCell: (text: string) => `the date "${text}" is not a date cell`,
    noAmount: 'no amount',
    noLabel: (label: string) => `the labels tab holds no label ${label}, so this cost carries none of it`,
    notANumber: (text: string) => `the amount "${text}" is not a number`,
    zero: 'the amount is zero',
    negativeAdvance: 'a negative amount is the owner’s private share of a company payment, which belongs on the splits tab. Press "Split" on its bank row on Transactions instead',
    noCategory: 'no category',
    notOnCategories: (slug: string) => `"${slug}" is not on the categories tab`,
    advanceBucket: (slug: string, bucket: string) => `"${slug}" is in the ${bucket} bucket, and an advance counts as an operating cost or a tax`,
    advanceItem: (problem: AdvanceItemProblem) => advanceItemIn(domainEn.reading, problem),
    noAssetName: 'no asset name',
    notAFlag: (name: string, text: string) => `${name} "${text}" is neither TRUE nor FALSE`,
    noGrantOnTab: (grant: string) => `${grant} is not on the grants tab, so the asset's depreciation releases no grant`,
    unchecked: (byDate: boolean, day: CivilDate) =>
      `${byDate ? `the capital purchase of ${day} may pay for it` : `its ledger_reference finds the bank row of ${day}`}, but the app has no standard VAT rate for that day to check the amount against, so the row is left unclaimed`,
    noLinkedPayment: (rowId: string) => `no payment on the ledger carries its row_id ${rowId}, so it claims no bank row`,
    noEmployeeName: 'no employee name',
    residenceCity: (problem: LocalUnitProblem) => `residence_city ${localUnitProblemIn(rulesetEn.localUnit, problem)}`,
    agreedGrossAboveZero: 'agreed_gross must be more than zero',
    notWholeBetween: (name: string, text: string, least: number, most: number) => `${name} "${text}" is not a whole number from ${least} to ${most}`,
    directorTwice: 'more than one row is marked director, so none of them counts. Mark one',
    noCity: 'no residence_city, which sets the income tax rates, so the payroll leaves this employee out',
    sharedIban: (iban: string) => `${iban} is on another employee too, so a payment to it counts for neither`,
    noScenarioName: 'no scenario name',
    outsideYear: (name: string, day: string, year: number) => `${name} ${day} is outside ${year}`,
    notATaxFreeItem: (item: string) => `"${item}" is not a tax-free item name, such as nontaxable:occasional-gift`,
    notAnAmountAboveZero: (text: string, alternative: string) => `amount "${text}" is not an amount above zero${alternative === '' ? '' : ` ${alternative}`}`,
    orFloor: 'or floor',
    orMax: 'or max',
    yearsOfScenario: (slug: string, years: readonly number[]) => `${slug} names the years ${listInWords(years.map(String))}, and a scenario is for one year, so none of its rows counts`,
    sameComponent: (slug: string) => `${slug} has this component for the same days on more than one row, so none of them counts`,
    labelsDiffer: (slug: string) => `the rows of ${slug} give its label differently, so it reads blank`,
    noKonto: 'no konto number in line',
    noLine: 'no line',
    notALine: (line: string, statement: string, lines: readonly string[]) => `"${line}" is not a line of ${statement}, which has ${lines.join(', ')}`,
    amountNotANumber: (text: string) => `amount "${text}" is not a number`,
    amountNotADate: (text: string) => `amount "${text}" is not a date cell, and this line is a date`,
    amountNotARate: (text: string) => `amount "${text}" is not a rate`,
    rateAboveOne: (rate: number) => `amount ${rate} reads as ${formatRate(shareFromRatio(rate))}. Enter the rate as a percentage cell, such as 10%`,
    amountNotWhole: (text: string) => `amount "${text}" is not a whole number`,
    categoriesOnKontoOnly: 'categories is read on konto rows only, so it is ignored here',
    notOnCategoriesTab: (categories: readonly string[]) => `${categories.map((category) => `"${category}"`).join(', ')} ${categories.length === 1 ? 'is' : 'are'} not on the categories tab`,
    tie: (year: number, parts: string, computed: string, line: string, stated: string, apart: string) => `${year}: ${parts} ${computed}, but ${line} is ${stated}, ${apart} apart`,
    incomeLessExpenses: 'income less expenses is',
    assetLines: 'the asset lines add up to',
    equityAndLiabilities: 'equity and liabilities add up to',
    /** The plan tab's rows. An item and a field keep their names as the tab stores them, such as owner_pay_scenario and month. */
    plan: {
      notAMonth: (text: string) => `month "${text}" is not a month from 1 to 12`,
      noItem: 'no item',
      revenueElsewhere: 'revenue is planned on the outgoing-plan tab, one row per item to invoice, so move this row there',
      scenarioHasNoMonth: 'an owner pay scenario holds from its date, so leave month blank',
      noScenario: 'no scenario in amount',
      purchaseNeedsDate: 'a purchase needs the day it is bought in date',
      notTheMonthOf: (month: number, date: CivilDate) => `month ${month} is not the month of date ${date}, so leave month blank`,
      dividendNeedsMonth: 'a dividend is paid in one month, so give its month',
      notInYear: (date: CivilDate, year: number) => `date ${date} is not in ${year}`,
      listedTwice: (words: string) => `${words} is listed on more than one row, so none of them counts`,
      notAScenario: (scenario: string) => `"${scenario}" is not a scenario on the scenarios tab`,
      notAnItem: (item: string, keywords: readonly string[]) => `"${item}" is neither ${keywords.join(', ')} nor a category on the categories tab`,
      scenarioFrom: (from: CivilDate | null, year: number) => `An owner pay scenario from ${from ?? `1 January ${year}`}`,
      itemFor: (item: string, monthNumber: number | null, year: number) => `${item} for ${monthNumber === null ? 'every month of' : `month ${monthNumber} of`} ${year}`,
    },
    none: (name: string) => `no ${name}`,
    notAMoment: (name: string, text: string) => `${name} "${text}" is not a day and time such as 2026-03-12 07:30`,
    notWholeFrom: (name: string, text: string, least: number) => `${name} "${text}" is not a whole number from ${least}`,
    kmRateAboveZero: 'km_rate must be more than zero',
    goTogether: (first: string, second: string) => `${first} and ${second} go together, and only one is filled`,
    odometerBackwards: (start: number, end: number) => `odometer_end ${end} is below odometer_start ${start}`,
    notMeals: (entry: string, most: number) => `"${entry}" in meals is not a count of meals from 0 to ${most}`,
    notForeignAmount: (text: string) => `foreign_amount "${text}" is not an amount above zero`,
    notACurrency: (text: string) => `currency "${text}" is not a currency code such as GBP`,
    numberTwice: (number: string) => `travel order ${number} is on more than one row, so none of them counts`,
    noTraveller: (slug: string) => `"${slug}" is not on the employees tab`,
    unknownCountry: (code: string) => `${code} is not a country the foreign per-diem table lists. Use a two-letter code such as GB`,
    returnedWithoutLeft: 'returned is filled and left is not',
    returnedBeforeLeft: 'returned is not after left',
    bordersAtHome: 'border_out and border_in belong to a trip abroad, and this one is in Croatia',
    bordersOutOfOrder: 'border_in is not after border_out',
    bordersOutsideTrip: 'the border times are outside the trip, from left to returned',
    abroadNeedsBorders: 'a settled trip abroad needs border_out and border_in',
    tooManyDays: (days: number, longest: number) => `${days} days is more than the ${longest} days in a row a business trip may last`,
    lastedTooLong: (longest: number) => `the trip lasted more than the ${longest} days in a row a business trip may last`,
    carWithoutPrivateCar: 'car, plate, km_rate and the odometer belong to a trip by private car',
    privateCarNeedsCar: 'a trip by private car needs the car, its plate and km_rate',
    privateCarNeedsOdometer: 'a settled trip by private car needs odometer_start and odometer_end',
    legsBeyondOdometer: (legs: number, driven: number) => `the legs add up to ${legs} km, more than the ${driven} km the odometer shows`,
    mealsWithoutTimes: 'meals needs left and returned, which set the lines of the per-diem table',
    tooManyMeals: (meals: number, lines: number) => `meals lists ${meals} lines, and the per-diem table has ${lines}`,
    settledWithoutTimes: 'a settled trip needs left and returned',
    settledWithoutReport: 'a settled trip needs the report on the trip',
    noTrip: 'it names no travel order that counts',
    tripRow: (problem: TripRowProblem) => tripRowProblemIn(domainEn.tripReading, problem),
    /** Why a company fact on the settings tab or in Settings, General cannot be used. */
    facts: {
      notADay: (value: string) => `"${value}" is not a date such as 2025-05-12`,
      neither: (value: string, choices: readonly string[]) => `"${value}" is neither ${choices.join(' nor ')}`,
      notAFlag: settingsEn.settings.notAFlag,
      notARate: (value: string) => `"${value}" is not a rate such as 2%`,
      rateAboveOne: (number: number) => `${number} reads as ${formatRate(shareFromRatio(number))}. Write the rate with its percent sign, such as 2%`,
      rateNeedsSign: (number: number) =>
        `${number} has no percent sign, so it could be ${formatRate(shareFromPercent(number))} or ${formatRate(shareFromRatio(number))}. Write the rate with its percent sign, such as 2%`,
      rateRange: domainEn.facts.rateRange,
    },
  },
  /** Why the pack keeps a row whole, which follows "since", or an item as it is, which follows "stays as" with how to change it. */
  kept: {
    assetsClaim: (names: readonly string[]) => {
      const quoted = listInWords(names.map((name) => `"${name}"`))
      return names.length === 1 ? `the asset ${quoted} claims it as payment` : `the assets ${quoted} claim it as payment`
    },
    tripFiles: (number: string) => `travel order ${number} names it. Unlink it on the trip's Settlement tab to change it`,
    advanceRepaid: (advance: string) => `the owner advance "${advance}" names it as paid back. Take it off the advance's Paid back by to change it`,
  },
  bookProblem: (problem: HrDooProblem): string => hrDooProblemIn(en.problems, problem),
  writeRefusal: (refusal: HrDooWriteRefusal): string => hrDooRefusalIn(domainEn, bookEn, 'en', refusal),
  keptReason: (why: HrDooKeptReason): string => hrDooKeptIn(en.kept, why),
}

export const hr: Translation<typeof en> = {
  problems: {
    listedTwice: (key) => `„${key}” naveden je u više redaka, pa se nijedan ne broji`,
    keyListedTwice: (key) => `${key} naveden je u više redaka, pa se nijedan ne broji`,
    noGrantName: 'potpora nema naziv',
    fixedThenAssetsNeedsParts: 'priznavanje fixed-then-assets treba polja fixed_part i variable_part',
    straightLineNeedsPeriod: 'priznavanje straight-line treba polja period_from i period_to',
    partsGoTogether: 'fixed_part i variable_part idu zajedno, a popunjeno je samo jedno',
    partsNegative: 'fixed_part i variable_part ne mogu biti negativni',
    partsAddUp: (total, amount) => `fixed_part i variable_part zajedno daju ${total}, a ne iznos ${amount}`,
    notWholeOrAmount: (name, text) => `${name} „${text}” nije ni „whole” ni iznos veći od nule`,
    noDate: 'polje date je prazno',
    notADateCell: (text) => `datum „${text}” nije ćelija s datumom`,
    noAmount: 'polje amount je prazno',
    noLabel: (label) => `u kartici labels nema oznake ${label}, pa je ovaj trošak ne nosi`,
    notANumber: (text) => `iznos „${text}” nije broj`,
    zero: 'iznos je nula',
    negativeAdvance: 'negativan iznos je vlasnikov privatni dio plaćanja tvrtke, koji pripada na list „splits”. Umjesto toga u Transakcijama na njegovoj bankovnoj stavci pritisnite „Podijeli”',
    noCategory: 'polje category je prazno',
    notOnCategories: (slug) => `„${slug}” nije na listu „categories”`,
    advanceBucket: (slug, bucket) => `„${slug}” je u skupini ${croatianBucket(bucket)}, a predujam se broji kao poslovni rashod ili porez`,
    advanceItem: (problem) => advanceItemIn(domainHr.reading, problem),
    noAssetName: 'sredstvo nema naziv',
    notAFlag: (name, text) => `${name} „${text}” nije ni TRUE ni FALSE`,
    noGrantOnTab: (grant) => `„${grant}” nije na listu „grants”, pa amortizacija sredstva ne priznaje nikakvu potporu`,
    unchecked: (byDate, day) =>
      `${byDate ? `nabava dugotrajne imovine od ${dayLabel(day)} možda ga plaća` : `njegovo polje ledger_reference pronalazi bankovnu stavku od ${dayLabel(day)}`}, ali aplikacija za taj dan nema opću stopu PDV-a za provjeru iznosa, pa stavka ostaje nepovezana`,
    noLinkedPayment: (rowId) => `nijedno plaćanje u evidenciji nema njegov row_id ${rowId}, pa nije povezano ni s jednom bankovnom stavkom`,
    noEmployeeName: 'zaposlenik nema naziv',
    residenceCity: (problem) => `residence_city ${localUnitProblemIn(rulesetHr.localUnit, problem)}`,
    agreedGrossAboveZero: 'agreed_gross mora biti veći od nule',
    notWholeBetween: (name, text, least, most) => `${name} „${text}” nije cijeli broj od ${least} do ${most}`,
    directorTwice: 'kao direktor označeno je više redaka, pa se nijedan ne broji. Označite jedan',
    noCity: 'polje residence_city je prazno, a ono određuje stope poreza na dohodak, pa obračun plaće izostavlja ovog zaposlenika',
    sharedIban: (iban) => `${iban} je i kod drugog zaposlenika, pa se isplata na njega ne broji ni za jednog`,
    noScenarioName: 'scenarij nema naziv',
    outsideYear: (name, day, year) => `${name} ${day} je izvan ${year}.`,
    notATaxFreeItem: (item) => `„${item}” nije naziv neoporezivog primitka, poput nontaxable:occasional-gift`,
    notAnAmountAboveZero: (text, alternative) => `amount „${text}” nije iznos veći od nule${alternative === '' ? '' : ` ${alternative}`}`,
    orFloor: 'ni „floor”',
    orMax: 'ni „max”',
    yearsOfScenario: (slug, years) => `„${slug}” navodi godine ${listInWords(years.map(String))}, a scenarij je za jednu godinu, pa se nijedan njegov redak ne broji`,
    sameComponent: (slug) => `„${slug}” ima ovu sastavnicu za iste dane u više redaka, pa se nijedan ne broji`,
    labelsDiffer: (slug) => `retci scenarija „${slug}” navode različite nazive, pa se naziv čita kao prazan`,
    noKonto: 'polje line ne navodi broj konta',
    noLine: 'polje line je prazno',
    notALine: (line, statement, lines) => `„${line}” nije pozicija izvještaja ${statement}, koji ima ${lines.join(', ')}`,
    amountNotANumber: (text) => `amount „${text}” nije broj`,
    amountNotADate: (text) => `amount „${text}” nije ćelija s datumom, a ova je pozicija datum`,
    amountNotARate: (text) => `amount „${text}” nije stopa`,
    rateAboveOne: (rate) => `amount ${rate} čita se kao ${formatRate(shareFromRatio(rate))}. Upišite stopu kao postotnu ćeliju, na primjer 10 %`,
    amountNotWhole: (text) => `amount „${text}” nije cijeli broj`,
    categoriesOnKontoOnly: 'polje categories čita se samo u retcima konta, pa se ovdje zanemaruje',
    notOnCategoriesTab: (categories) => `${categories.map((category) => `„${category}”`).join(', ')} ${categories.length === 1 ? 'nije' : 'nisu'} na listu „categories”`,
    tie: (year, parts, computed, line, stated, apart) => `${year}.: ${parts} ${computed}, a ${line} iznosi ${stated}, razlika ${apart}`,
    incomeLessExpenses: 'prihodi umanjeni za rashode iznose',
    assetLines: 'pozicije aktive zajedno iznose',
    equityAndLiabilities: 'kapital i obveze zajedno iznose',
    plan: {
      notAMonth: (text) => `month „${text}” nije mjesec od 1 do 12`,
      noItem: 'polje item je prazno',
      revenueElsewhere: 'prihod se planira na listu „outgoing-plan”, jedan redak po stavci za fakturiranje, pa premjestite ovaj redak ondje',
      scenarioHasNoMonth: 'scenarij isplata vlasniku vrijedi od svog datuma, pa ostavite polje month prazno',
      noScenario: 'polje amount ne navodi scenarij',
      purchaseNeedsDate: 'nabava treba dan kupnje u polju date',
      notTheMonthOf: (month, date) => `month ${month} nije mjesec datuma ${date}, pa ostavite polje month prazno`,
      dividendNeedsMonth: 'dividenda se isplaćuje u jednom mjesecu, pa navedite taj mjesec',
      notInYear: (date, year) => `datum ${date} nije u ${year}.`,
      listedTwice: (words) => `${words} naveden je u više redaka, pa se nijedan ne broji`,
      notAScenario: (scenario) => `„${scenario}” nije scenarij na listu „scenarios”`,
      notAnItem: (item, keywords) => `„${item}” nije ni ${keywords.join(', ')} ni kategorija na listu „categories”`,
      scenarioFrom: (from, year) => `Scenarij isplata vlasniku od ${from ?? `1. siječnja ${year}.`}`,
      itemFor: (item, monthNumber, year) => `${item} za ${monthNumber === null ? `svaki mjesec ${year}.` : `${monthNumber}. mjesec ${year}.`}`,
    },
    none: (name) => `polje ${name} je prazno`,
    notAMoment: (name, text) => `${name} „${text}” nije dan i vrijeme, na primjer 2026-03-12 07:30`,
    notWholeFrom: (name, text, least) => `${name} „${text}” nije cijeli broj od ${least} naviše`,
    kmRateAboveZero: 'km_rate mora biti veći od nule',
    goTogether: (first, second) => `${first} i ${second} idu zajedno, a popunjeno je samo jedno`,
    odometerBackwards: (start, end) => `odometer_end ${end} manji je od odometer_start ${start}`,
    notMeals: (entry, most) => `„${entry}” u polju meals nije broj obroka od 0 do ${most}`,
    notForeignAmount: (text) => `foreign_amount „${text}” nije iznos veći od nule`,
    notACurrency: (text) => `currency „${text}” nije oznaka valute, na primjer GBP`,
    numberTwice: (number) => `putni nalog ${number} naveden je u više redaka, pa se nijedan ne broji`,
    noTraveller: (slug) => `„${slug}” nije na listu „employees”`,
    unknownCountry: (code) => `${code} nije zemlja iz tablice inozemnih dnevnica. Upišite dvoslovnu oznaku, na primjer GB`,
    returnedWithoutLeft: 'polje returned je popunjeno, a left nije',
    returnedBeforeLeft: 'returned nije nakon left',
    bordersAtHome: 'border_out i border_in pripadaju putu u inozemstvo, a ovaj je u Hrvatskoj',
    bordersOutOfOrder: 'border_in nije nakon border_out',
    bordersOutsideTrip: 'vremena prelaska granice izvan su puta, od left do returned',
    abroadNeedsBorders: 'obračunani put u inozemstvo treba border_out i border_in',
    tooManyDays: (days, longest) => `${days} dana više je od ${longest} uzastopnih dana koliko službeni put smije trajati`,
    lastedTooLong: (longest) => `put je trajao dulje od ${longest} uzastopnih dana koliko službeni put smije trajati`,
    carWithoutPrivateCar: 'car, plate, km_rate i stanje brojila pripadaju putu privatnim automobilom',
    privateCarNeedsCar: 'put privatnim automobilom treba automobil, registraciju i km_rate',
    privateCarNeedsOdometer: 'obračunani put privatnim automobilom treba odometer_start i odometer_end',
    legsBeyondOdometer: (legs, driven) => `dionice zajedno daju ${legs} km, više od ${driven} km koliko pokazuje brojilo`,
    mealsWithoutTimes: 'polje meals treba left i returned, koji određuju retke tablice dnevnica',
    tooManyMeals: (meals, lines) => `meals navodi ${meals} redaka, a tablica dnevnica ima ${lines}`,
    settledWithoutTimes: 'obračunani put treba left i returned',
    settledWithoutReport: 'obračunani put treba izvješće s puta',
    noTrip: 'ne navodi putni nalog koji se broji',
    tripRow: (problem) => tripRowProblemIn(domainHr.tripReading, problem),
    facts: {
      notADay: (value) => `„${value}” nije datum poput 2025-05-12`,
      neither: (value, choices) => `„${value}” nije ni ${choices.join(' ni ')}`,
      notAFlag: settingsHr.settings.notAFlag,
      notARate: (value) => `„${value}” nije stopa poput 2 %`,
      rateAboveOne: (number) => `${number} se čita kao ${formatRate(shareFromRatio(number))}. Upišite stopu sa znakom postotka, na primjer 2 %`,
      rateNeedsSign: (number) =>
        `${number} nema znak postotka, pa može značiti ${formatRate(shareFromPercent(number))} ili ${formatRate(shareFromRatio(number))}. Upišite stopu sa znakom postotka, na primjer 2 %`,
      rateRange: domainHr.facts.rateRange,
    },
  },
  kept: {
    assetsClaim: (names) => {
      const quoted = listInWords(names.map((name) => `„${name}”`))
      return names.length === 1 ? `sredstvo ${quoted} vodi je kao plaćanje` : `sredstva ${quoted} vode je kao plaćanje`
    },
    tripFiles: (number) => `je navodi putni nalog ${number}. Da biste je promijenili, uklonite vezu na kartici Obračun putnog naloga`,
    advanceRepaid: (advance) => `je predujam vlasnika „${advance}” navodi kao povrat. Da biste je promijenili, maknite je iz polja Vraćeno isplatom na predujmu`,
  },
  bookProblem: (problem) => hrDooProblemIn(hr.problems, problem),
  writeRefusal: (refusal) => hrDooRefusalIn(domainHr, bookHr, 'hr', refusal),
  keptReason: (why) => hrDooKeptIn(hr.kept, why),
}

/** A problem of the pack's own as Company's problems carry it, in the language given. */
export function hrDooProblemInWords(problem: HrDooProblem, saidIn: Language): string {
  return (saidIn === 'hr' ? hr : en).bookProblem(problem)
}

/** A refusal of the pack's own as Company's refusals carry it, in the language given. */
export function hrDooRefusalInWords(refusal: HrDooWriteRefusal, saidIn: Language): string {
  return (saidIn === 'hr' ? hr : en).writeRefusal(refusal)
}

/** Why the pack keeps a row whole or an item as it is, as its part gives it, in the language given. */
export function hrDooKeptInWords(why: HrDooKeptReason, saidIn: Language): string {
  return (saidIn === 'hr' ? hr : en).keptReason(why)
}

/** The pack's settings keys by the label the facts card shows them, in the language given. */
export function hrDooSettingLabels(saidIn: Language): Readonly<Record<string, string>> {
  const names = (saidIn === 'hr' ? domainHr : domainEn).settingNames
  return {
    hr_company_registered: names.registered,
    hr_cit_return: names.citReturn,
    hr_vat_principle: names.vatPrinciple,
    hr_depreciation_doubled: names.doubled,
    hr_owner_loan_interest: names.loanInterest,
  }
}

/** What is wrong with the facts typed in the app, by field, in the language given. */
export function companyFactsErrorsInWords(facts: CompanyFactsDraft, saidIn: Language): Partial<Record<CompanyFactsField, string>> {
  const said = saidIn === 'hr' ? hr : en
  const worded: Partial<Record<CompanyFactsField, string>> = {}
  for (const [field, problem] of Object.entries(companyFactsErrors(facts)) as [CompanyFactsField, HrDooProblem][]) {
    worded[field] = said.bookProblem(problem)
  }
  return worded
}
