import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { AssetBookProblem } from '../domain/assetBookProblem'
import { bookFaultIn, dependentRefusalIn, en as storedEn, hr as storedHr, labelInWords } from '../../../../shared/storage/application/words'
import { isBookFault } from '../../../../shared/storage/domain/storedFields'
import type { DependentRefusal } from '../../../../shared/storage/domain/writeRules'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A field keeps its name as the file stores it, such as first_registration.
// English keeps the file's dates, and Croatian writes them its own way.

/** A problem the Assets file's reading finds, in one language's words. */
function assetBookProblemIn(said: typeof en.problems, problem: AssetBookProblem): string {
  if (isBookFault(problem)) return bookFaultIn(said.faults, problem)
  switch (problem.kind) {
    case 'price-without-bought':
      return said.priceWithoutBought
    case 'region-not-home':
      return said.regionNotHome
    case 'registration-not-car':
      return said.registrationNotCar
    case 'not-a-loan':
      return said.notALoan(problem.loan)
    case 'loan-shared':
      return said.loanShared
    case 'value-below-zero':
      return said.valueBelowZero
    case 'no-asset':
      return said.noAsset
    case 'valuation-before-bought':
      return said.valuationBeforeBought(problem.date, problem.asset, problem.bought)
    case 'valuation-shares-day':
      return said.valuationSharesDay(problem.asset, problem.date)
    case 'share-before-bought':
      return said.shareBeforeBought(problem.from, problem.asset, problem.bought)
    case 'share-changes-same-day':
      return said.shareChangesSameDay(problem.asset, problem.from)
  }
}

export const en = {
  /** Why the Assets file's reading leaves a record out or doubts it. */
  problems: {
    faults: storedEn.faults,
    priceWithoutBought: 'price is filled without bought, the day it was paid',
    regionNotHome: 'region is for a flat or house only',
    registrationNotCar: 'first_registration is for a car only',
    notALoan: (loan: string) => `loan "${loan}" is not the bare UUID of a bank loan`,
    loanShared: 'names the same bank loan as another asset, so neither shows what is yours after it. A loan goes on one asset',
    valueBelowZero: 'value is below zero',
    noAsset: 'names no asset in the file',
    valuationBeforeBought: (date: CivilDate, asset: string, bought: CivilDate) => `date ${date} is before "${asset}" was bought on ${bought}`,
    valuationSharesDay: (asset: string, date: CivilDate) => `another valuation of "${asset}" is on ${date} too`,
    shareBeforeBought: (from: CivilDate, asset: string, bought: CivilDate) => `from ${from} is before "${asset}" was bought on ${bought}`,
    shareChangesSameDay: (asset: string, from: CivilDate) => `another share change of "${asset}" is from ${from} too`,
  },
  bookProblem: (problem: AssetBookProblem): string => assetBookProblemIn(en.problems, problem),
  writeRefusal: (refusal: DependentRefusal<AssetBookProblem>): string => dependentRefusalIn(storedEn.refusals, refusal, en.bookProblem, labelInWords),
}

export const hr: Translation<typeof en> = {
  problems: {
    faults: storedHr.faults,
    priceWithoutBought: 'price je popunjen bez polja bought, dana plaćanja',
    regionNotHome: 'region vrijedi samo za stan ili kuću',
    registrationNotCar: 'first_registration vrijedi samo za automobil',
    notALoan: (loan) => `loan „${loan}” nije UUID kredita`,
    loanShared: 'navodi isti kredit kao druga stavka imovine, pa se ni kod jedne ne prikazuje vaš dio nakon kredita. Kredit ide uz jednu stavku imovine',
    valueBelowZero: 'value je manji od nule',
    noAsset: 'u datoteci nema imovine koju navodi',
    valuationBeforeBought: (date, asset, bought) => `datum ${dayLabel(date)} je prije kupnje „${asset}” ${dayLabel(bought)}`,
    valuationSharesDay: (asset, date) => `i druga procjena „${asset}” ima datum ${dayLabel(date)}`,
    shareBeforeBought: (from, asset, bought) => `from ${dayLabel(from)} je prije kupnje „${asset}” ${dayLabel(bought)}`,
    shareChangesSameDay: (asset, from) => `i druga promjena udjela „${asset}” vrijedi od ${dayLabel(from)}`,
  },
  bookProblem: (problem) => assetBookProblemIn(hr.problems, problem),
  writeRefusal: (refusal) => dependentRefusalIn(storedHr.refusals, refusal, hr.bookProblem, labelInWords),
}

export const words = language === 'hr' ? hr : en
