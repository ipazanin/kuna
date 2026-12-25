import type { FundMix, FundMixFaults, MixFault } from '../domain/fundMixDraft'
import type { HoldingGroup } from '../domain/holdingsList'
import type { InstrumentFault, InstrumentFaults } from '../domain/instrumentDraft'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { FundDistribution, InstrumentType, Quoting } from '../../workbook/domain/instrument'
import type { Mix, Region, Sector } from '../../workbook/domain/mixGroup'
import type { PeriodsChangeRefusal } from '../../../../shared/app/accountSource'
import { yearOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { language } from '../../../../shared/text/language'
import { plural } from '../../../../shared/text/translation'
import type { Translation } from '../../../../shared/text/translation'
import { withFullStop } from '../../../../shared/text/withFullStop'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A lot is partija in Croatian, the units bought on one day at one cost.

export const en = {
  title: 'Holdings',
  holding: 'Holding',
  saleBeyond: (instrument: string, date: CivilDate) => `The sale of "${instrument}" on ${dayLabel(date)} would sell more than its account holds that day.`,
  transferBeyond: (instrument: string, date: CivilDate) => `The transfer of "${instrument}" on ${dayLabel(date)} would move more units than its account holds that day.`,
  splitEmpties: (instrument: string, date: CivilDate) => `The split of "${instrument}" on ${dayLabel(date)} would leave a lot with no units.`,
  quoteCurrencyKept: (instrument: string, currency: CurrencyCode) => `"${instrument}" stays quoted in ${currency} while records name it, since they are all in that currency.`,
  byMix: { sector: 'by sector', currency: 'by currency', country: 'by country', class: 'by class', account: 'by account' } satisfies Record<Mix, string>,
  targetsOfTwoMixes: (added: string, kept: string) => `Targets are set for one mix at a time, so targets ${added} cannot stay beside targets ${kept}.`,
  mailOwnsAccount: (account: string) => `Another source brings the rows of "${account}" on that day, so a row typed, copied or imported does not go on it. You can still fix a row it holds.`,
  startInFiledYear: (year: number, firstOpen: CivilDate) => `${year} is a filed tax year. Pick ${dayLabel(firstOpen)} or later.`,
  rowsOfAnotherSource: (count: number) =>
    `${count === 1 ? 'One row' : `${count} rows`} of the old source would stay on days the new source fills. Save from the account's dialog, which takes them out.`,
  importKeyHeld: 'Kuna holds this row of the file already, so it is not booked a second time. Sync to see it.',
  undoAfterHandover: "The new source has brought rows on those days since, so Undo would keep both. Move the day back in the account's dialog instead.",
  classes: {
    stocks: 'Stocks',
    bonds: 'Bonds',
    'money-market': 'Money market',
    crypto: 'Crypto',
    gold: 'Gold',
    cash: 'Cash and currencies',
  } satisfies Record<HoldingGroup, string>,
  types: { share: 'Share', fund: 'Fund or ETF', bond: 'Bond', gold: 'Physical gold', crypto: 'Crypto coin' } satisfies Record<InstrumentType, string>,
  distributions: { accumulating: 'Accumulating', distributing: 'Distributing' } satisfies Record<FundDistribution, string>,
  sectors: {
    'information-technology': 'Information technology',
    financials: 'Financials',
    'health-care': 'Health care',
    'consumer-discretionary': 'Consumer discretionary',
    'consumer-staples': 'Consumer staples',
    industrials: 'Industrials',
    energy: 'Energy',
    materials: 'Materials',
    utilities: 'Utilities',
    'real-estate': 'Real estate',
    'communication-services': 'Communication services',
  } satisfies Record<Sector, string>,
  regions: {
    world: 'World',
    europe: 'Europe',
    'north-america': 'North America',
    'asia-pacific': 'Asia and Pacific',
    'emerging-markets': 'Emerging markets',
  } satisfies Record<Region, string>,
  quotings: { unit: 'Per unit', percent: 'Percent of nominal (a bond)', gram: 'Per gram (physical gold)' } satisfies Record<Quoting['kind'], string>,
  manual: 'Entered by hand',
  targets: {
    whole: 'Targets add up to 100%',
    percentError: 'A percent above 0, at most 100, or blank',
  },
  notAsked: 'Kuna could not ask just now. Try again in a moment.',
  errors: {
    name: 'A name',
    symbol: 'A symbol',
    isin: 'An ISIN such as US0378331005, or blank',
    isinTaken: (name: string) => `${name} has this ISIN already`,
    exchange: 'Four letters or digits, or blank',
    currency: 'Pick a currency',
    ter: 'A yearly cost in percent such as 0.20, or blank',
    quotedType: (type: string) => `This way of quoting goes with the type ${type}`,
    coupon: 'A yearly coupon in percent such as 3.5',
    couponOfBond: 'Only a bond quoted in percent has a coupon',
    maturity: 'Pick a date',
    maturityOfBond: 'Only a bond quoted in percent has a maturity',
    mixGroup: 'Choose a group',
    mixGroupTwice: 'On another line too',
    mixPercent: 'A percent above 0, at most 100',
    mixWhole: 'Lines that add up to 100%',
  },
}

export const hr: Translation<typeof en> = {
  title: 'Pozicije',
  holding: 'Pozicija',
  saleBeyond: (instrument, date) => `Prodaja instrumenta „${instrument}” ${dayLabel(date)} prodala bi više nego što račun toga dana ima.`,
  transferBeyond: (instrument, date) => `Prijenos instrumenta „${instrument}” ${dayLabel(date)} prenio bi više jedinica nego što račun toga dana ima.`,
  splitEmpties: (instrument, date) => `Podjela instrumenta „${instrument}” ${dayLabel(date)} ostavila bi partiju bez ijedne jedinice.`,
  quoteCurrencyKept: (instrument, currency) => `„${instrument}” i dalje kotira u ${currency} dok ga zapisi navode, jer su svi u toj valuti.`,
  byMix: { sector: 'po sektoru', currency: 'po valuti', country: 'po državi', class: 'po klasi', account: 'po računu' },
  targetsOfTwoMixes: (added, kept) => `Ciljevi se postavljaju za jednu raspodjelu odjednom, pa ciljevi ${added} ne mogu stajati uz ciljeve ${kept}.`,
  mailOwnsAccount: (account) =>
    `${withFullStop(`Drugi izvor donosi retke računa „${account}” za taj dan, pa upisani, prepisani ili uvezeni redak ne ide na njega`)} Redak koji već ima i dalje možete ispraviti.`,
  startInFiledYear: (year, firstOpen) => withFullStop(`Porez za ${year}. je prijavljen. Odaberite od ${dayLabel(firstOpen)}`),
  rowsOfAnotherSource: (count) =>
    `${plural({ one: `${count} redak starog izvora ostao bi`, few: `${count} retka starog izvora ostala bi`, other: `${count} redaka starog izvora ostalo bi` }, count)} na danima koje puni novi izvor. Spremite u dijalogu računa, koji ih uklanja.`,
  importKeyHeld: 'Kuna već ima ovaj redak datoteke, pa se ne upisuje drugi put. Sinkronizirajte da ga vidite.',
  undoAfterHandover: 'Novi izvor od tada je donio retke za te dane, pa bi poništavanje zadržalo oba. Umjesto toga vratite dan u dijalogu računa.',
  classes: {
    stocks: 'Dionice',
    bonds: 'Obveznice',
    'money-market': 'Novčani fondovi',
    crypto: 'Kriptovalute',
    gold: 'Zlato',
    cash: 'Novac i valute',
  },
  types: { share: 'Dionica', fund: 'Fond ili ETF', bond: 'Obveznica', gold: 'Fizičko zlato', crypto: 'Kriptovaluta' },
  distributions: { accumulating: 'Akumulirajući', distributing: 'Distribuirajući' },
  sectors: {
    'information-technology': 'Informacijska tehnologija',
    financials: 'Financije',
    'health-care': 'Zdravstvo',
    'consumer-discretionary': 'Ciklička potrošnja',
    'consumer-staples': 'Osnovna potrošnja',
    industrials: 'Industrija',
    energy: 'Energija',
    materials: 'Materijali',
    utilities: 'Komunalne usluge',
    'real-estate': 'Nekretnine',
    'communication-services': 'Komunikacijske usluge',
  },
  regions: {
    world: 'Svijet',
    europe: 'Europa',
    'north-america': 'Sjeverna Amerika',
    'asia-pacific': 'Azija i Pacifik',
    'emerging-markets': 'Tržišta u razvoju',
  },
  quotings: { unit: 'Po jedinici', percent: 'Postotak nominale (obveznica)', gram: 'Po gramu (fizičko zlato)' },
  manual: 'Ručni unos',
  targets: {
    whole: 'Ciljevi zajedno trebaju činiti 100 %',
    percentError: 'Postotak veći od 0, najviše 100, ili prazno',
  },
  notAsked: 'Kuna sada nije mogla pitati. Pokušajte ponovno za trenutak.',
  errors: {
    name: 'Upiši naziv',
    symbol: 'Upiši simbol',
    isin: 'ISIN, na primjer US0378331005, ili prazno',
    isinTaken: (name) => `${name} već ima taj ISIN`,
    exchange: 'Četiri slova ili znamenke, ili prazno',
    currency: 'Odaberi valutu',
    ter: 'Godišnji trošak u postotku, na primjer 0,20, ili prazno',
    quotedType: (type) => `Uz ovaj način kotiranja ide vrsta: ${type}`,
    coupon: 'Godišnji kupon u postotku, na primjer 3,5',
    couponOfBond: 'Kupon ima samo obveznica koja kotira u postotku',
    maturity: 'Odaberi datum',
    maturityOfBond: 'Dospijeće ima samo obveznica koja kotira u postotku',
    mixGroup: 'Odaberi skupinu',
    mixGroupTwice: 'Već je u drugom retku',
    mixPercent: 'Postotak veći od 0, najviše 100',
    mixWhole: 'Retci koji se zbrajaju na 100 %',
  },
}

export const words = language === 'hr' ? hr : en

/** A refused change of an account's periods, in one language's words. */
export function sourcesRefusalIn(said: typeof en, refusal: PeriodsChangeRefusal, undoing: boolean): string {
  if (refusal.kind === 'filed') return said.startInFiledYear(yearOf(refusal.day ?? refusal.firstOpen), refusal.firstOpen)
  return undoing ? said.undoAfterHandover : said.rowsOfAnotherSource(refusal.count)
}

/** The sentence under each field of the holding dialog that is wrong, or null. */
export type InstrumentErrors = Readonly<Record<keyof InstrumentFaults, string | null>>

function instrumentFaultText(fault: InstrumentFault | null): string | null {
  if (fault === null) return null
  switch (fault.kind) {
    case 'isinTaken':
      return words.errors.isinTaken(fault.holder)
    case 'quotedType':
      return words.errors.quotedType(words.types[fault.type])
    default:
      return words.errors[fault.kind]
  }
}

/** What the holding dialog says under each field a check found wrong. */
export function instrumentErrors(faults: InstrumentFaults): InstrumentErrors {
  return {
    name: instrumentFaultText(faults.name),
    type: instrumentFaultText(faults.type),
    coupon: instrumentFaultText(faults.coupon),
    maturity: instrumentFaultText(faults.maturity),
    symbol: instrumentFaultText(faults.symbol),
    isin: instrumentFaultText(faults.isin),
    exchange: instrumentFaultText(faults.exchange),
    currency: instrumentFaultText(faults.currency),
    ter: instrumentFaultText(faults.ter),
  }
}

export interface MixLineErrors {
  readonly group: string | null
  readonly percent: string | null
}

export interface FundMixErrors {
  readonly lines: Readonly<Record<FundMix, readonly MixLineErrors[]>>
  /** Why a mix with lines does not add up to 100%, or null. */
  readonly whole: Readonly<Record<FundMix, string | null>>
}

function mixFaultText(fault: MixFault | null): string | null {
  return fault === null ? null : words.errors[fault.kind]
}

/** What the mix rows say under each line and under each mix a check found wrong. */
export function fundMixErrors(faults: FundMixFaults): FundMixErrors {
  const lines = (mix: FundMix): MixLineErrors[] => faults.lines[mix].map((line) => ({ group: mixFaultText(line.group), percent: mixFaultText(line.percent) }))
  return {
    lines: { sector: lines('sector'), country: lines('country') },
    whole: { sector: mixFaultText(faults.whole.sector), country: mixFaultText(faults.whole.country) },
  }
}
