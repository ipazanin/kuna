import { language } from '../../../../../shared/text/language'
import { listInWords } from '../../../../../shared/text/listInWords'
import { plural } from '../../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../../shared/text/translation'
import { dayText, labelWords, labelled, numberText } from '../../../../../shared/storage/domain/recordCodec'
import { textOf } from '../../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../../shared/storage/domain/storedFields'
import { dayInWords, moneyInWords } from '../../../workbook/domain/words'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A stored choice such as pd-nn, and TRUE and FALSE, stay as the settings tab writes them.

export const en = {
  /** What each company fact setting is called on its screen, which every sentence naming a setting uses. */
  settingNames: {
    registered: 'Company registered on',
    loanInterest: "Interest the owner's loans carry, % a year",
    citReturn: 'Corporate tax return',
    vatPrinciple: 'VAT falls due',
    doubled: 'Depreciation rates are doubled',
  },
  /** The words that name a record of each kind, as its stored fields read. */
  labels: {
    scenarioRow: (fields: StoredFields) => labelWords([textOf(fields.scenario), textOf(fields.component), labelled('from', dayText(fields.from))]),
    ownerAdvance: (fields: StoredFields) => labelWords([textOf(fields.description), numberText(fields.amount), dayText(fields.date)]),
  },
  /** The rate a company fact's field takes, which the facts card and the settings tab say. */
  facts: {
    rateRange: 'use a rate from 0% to 100% with at most two decimals, such as 2%',
  },
  /** How a refusal counts the pack's records that name a grant or a scenario. */
  uses: {
    planTabRows: (count: number): EnglishForms => ({ one: `${count} plan tab row`, other: `${count} plan tab rows` }),
    assets: (count: number): EnglishForms => ({ one: `${count} asset`, other: `${count} assets` }),
    trips: (count: number): EnglishForms => ({ one: `${count} travel order`, other: `${count} travel orders` }),
  },
  /** Why an item an advance names pays nothing back, as the problems card lists it and a refused write says. */
  reading: {
    advanceItemNotAPayment: (item: string) => `no payment to the owner on a reimbursement category holds the item ${item}, so it pays nothing back`,
    advanceItemNamedBefore: (item: string) => `an older advance names the item ${item} already, so it pays this one nothing back`,
    advanceRepaidMore: (repaid: string) => `the items that paid it back add up to ${repaid}, more than the owner paid`,
  },
  /** Why a write to the pack's tabs is refused. */
  writes: {
    alreadyAScenario: (slug: string) => `"${slug}" is already a scenario. Pick another name.`,
    scenarioStopped: (scenario: string, reason: string) => `${scenario}: ${reason}`,
    planTab: (reason: string) => `The plan tab: ${reason}`,
    tripStillNamed: (trip: string, count: number) => `Travel order ${trip} still has legs or costs (${count}) that name it. Delete them with it.`,
  },
  /** The labels and reasons of the salaries set against the bank. */
  salaries: {
    paidToNoEmployee: 'Paid to no employee on the employees tab',
    noAgreedGross: 'the employees tab names no agreed_gross for an employee who is not the director',
    noCity: 'the employees tab names no residence_city',
    notEmployed: (month: string) => `the employment does not reach into ${month}`,
    paidTo: (name: string) => `Paid to ${name}`,
    paidOn: 'Paid on',
    payees: {
      pensionPillarOne: 'Paid to the state budget, pension pillar I',
      pensionPillarTwo: 'Paid to the pillar II account',
      health: 'Paid to the health insurance fund',
      incomeTax: 'Paid to the other payees, income tax',
    },
    sum: 'Sum',
  },
  /** Why the register keeps a row whole, as `the assets "Desk" and "Lamp" claim it as payment`. */
  assetsClaiming: (names: readonly string[]) => {
    const quoted = listInWords(names.map((name) => `"${name}"`))
    return names.length === 1 ? `the asset ${quoted} claims it as payment` : `the assets ${quoted} claim it as payment`
  },
  /** Why an item a travel order names stays as it is, and how to change it, which follows "stays as". */
  tripFiling: (number: string) => `travel order ${number} names it. Unlink it on the trip's Settlement tab to change it`,
  /** Why an item an owner advance names as what paid it back stays as it is, and how to change it, which follows "stays as". */
  advanceRepaid: (advance: string) => `the owner advance "${advance}" names it as paid back. Take it off the advance's Paid back by to change it`,
  /** The labels of what the owner's benefits and loans would cost or save. */
  owner: {
    inYear: (name: string, year: number) => `${name} in ${year}`,
    taxAvoidedIn: (year: number) => `Tax avoided in ${year}`,
    asDividendIn: (year: number) => `As a dividend in ${year}`,
    taxAvoided: 'Tax avoided against a dividend',
    asDividend: 'As a dividend, net',
    daysOwed: (days: number, year: number) => `${days} ${days === 1 ? 'day' : 'days'} owed in ${year} on the loan of`,
    loanBenefit: (year: number) => `Benefit in kind on the owner's loans in ${year}`,
    noTaxLoss: 'Not worked out: the company has no tax loss',
    relatedPartyNone: 'Interest on the owner loans at the related-party rate, none charged',
    relatedPartyLess: (rate: string) => `Interest on the owner loans at the related-party rate, less the ${rate} they carry`,
    profitBeforeTax: 'Profit before tax',
    profitAfterTaxes: 'Profit after corporate and dividend tax',
  },
  /** What names a trip, a leg or a cost whose fields name nothing, and why a trip's link to a bank row does not hold. */
  tripReading: {
    unnumbered: 'unnumbered travel order',
    leg: 'leg',
    cost: 'cost',
    rowGone: (field: string, rowId: string) => `no payment on the ledger carries its ${field} ${rowId}, so it is linked to no bank row`,
    noAdvanceToLink: 'advance_row links an advance, and the order has none',
    rowLinkedTwice: (field: string, number: string) => `the row in ${field} is linked to travel order ${number} as well`,
  },
}

export const hr: Translation<typeof en> = {
  settingNames: {
    registered: 'Tvrtka registrirana',
    loanInterest: 'Kamata na pozajmice vlasniku, % godišnje',
    citReturn: 'Prijava poreza na dobit',
    vatPrinciple: 'Obračun PDV-a',
    doubled: 'Stope amortizacije su udvostručene',
  },
  labels: {
    scenarioRow: (fields) => labelWords([textOf(fields.scenario), textOf(fields.component), labelled('od', dayInWords(fields.from))]),
    ownerAdvance: (fields) => labelWords([textOf(fields.description), moneyInWords(fields.amount), dayInWords(fields.date)]),
  },
  facts: {
    rateRange: 'upišite stopu od 0 % do 100 % s najviše dvije decimale, na primjer 2 %',
  },
  uses: {
    planTabRows: (count) => ({ one: `${count} stavka plana`, few: `${count} stavke plana`, other: `${count} stavki plana` }),
    assets: (count) => ({ one: `${count} sredstvo`, few: `${count} sredstva`, other: `${count} sredstava` }),
    trips: (count) => ({ one: `${count} putni nalog`, few: `${count} putna naloga`, other: `${count} putnih naloga` }),
  },
  reading: {
    advanceItemNotAPayment: (item) => `stavku ${item} ne drži nijedna isplata vlasniku na kategoriji povrata troškova, pa ništa ne vraća`,
    advanceItemNamedBefore: (item) => `stavku ${item} već navodi stariji predujam, pa ovome ništa ne vraća`,
    advanceRepaidMore: (repaid) => `stavke kojima je vraćen zbrajaju se u ${repaid}, više nego što je vlasnik platio`,
  },
  writes: {
    alreadyAScenario: (slug) => `„${slug}” već je scenarij. Odaberite drugi naziv.`,
    scenarioStopped: (scenario, reason) => `${scenario}: ${reason}`,
    planTab: (reason) => `List „plan”: ${reason}`,
    tripStillNamed: (trip, count) => `Putni nalog ${trip} još navode dionice ili troškovi (${count}). Obrišite ih zajedno s njim.`,
  },
  salaries: {
    paidToNoEmployee: 'Isplaćeno nikome s lista „employees”',
    noAgreedGross: 'list „employees” ne navodi agreed_gross za zaposlenika koji nije direktor',
    noCity: 'list „employees” ne navodi residence_city',
    notEmployed: (month) => `zaposlenje ne seže u ${month}`,
    paidTo: (name) => `Isplaćeno: ${name}`,
    paidOn: 'Isplaćeno',
    payees: {
      pensionPillarOne: 'Uplaćeno u državni proračun, I. mirovinski stup',
      pensionPillarTwo: 'Uplaćeno na račun II. stupa',
      health: 'Uplaćeno zavodu za zdravstveno osiguranje',
      incomeTax: 'Uplaćeno ostalim primateljima, porez na dohodak',
    },
    sum: 'Zbroj',
  },
  assetsClaiming: (names) => {
    const quoted = listInWords(names.map((name) => `„${name}”`))
    return names.length === 1 ? `sredstvo ${quoted} vodi je kao plaćanje` : `sredstva ${quoted} vode je kao plaćanje`
  },
  tripFiling: (number) => `je navodi putni nalog ${number}. Da biste je promijenili, uklonite vezu na kartici Obračun putnog naloga`,
  advanceRepaid: (advance) => `je predujam vlasnika „${advance}” navodi kao povrat. Da biste je promijenili, maknite je iz polja Vraćeno isplatom na predujmu`,
  owner: {
    inYear: (name, year) => `${name}, ${year}.`,
    taxAvoidedIn: (year) => `Ušteda na porezu u ${year}.`,
    asDividendIn: (year) => `Kao dividenda u ${year}.`,
    taxAvoided: 'Ušteda na porezu u odnosu na dividendu',
    asDividend: 'Kao dividenda, neto',
    daysOwed: (days, year) => `${days} ${plural({ one: 'dan', few: 'dana', other: 'dana' }, days)} duga u ${year}. na pozajmicu od`,
    loanBenefit: (year) => `Primitak u naravi na pozajmice vlasnika u ${year}.`,
    noTaxLoss: 'Nije izračunato: društvo nema porezni gubitak',
    relatedPartyNone: 'Kamata na pozajmice vlasnika po stopi za povezane osobe, nije obračunata',
    relatedPartyLess: (rate) => `Kamata na pozajmice vlasnika po stopi za povezane osobe, umanjena za ${rate} koje nose`,
    profitBeforeTax: 'Dobit prije oporezivanja',
    profitAfterTaxes: 'Dobit nakon poreza na dobit i poreza na dividendu',
  },
  tripReading: {
    unnumbered: 'putni nalog bez broja',
    leg: 'dionica',
    cost: 'trošak',
    rowGone: (field, rowId) => `nijedno plaćanje u evidenciji nema njegov ${field} ${rowId}, pa nije povezan ni s jednom bankovnom stavkom`,
    noAdvanceToLink: 'advance_row povezuje predujam, a nalog ga nema',
    rowLinkedTwice: (field, number) => `stavka iz ${field} povezana je i s putnim nalogom ${number}`,
  },
}

export const words = language === 'hr' ? hr : en
