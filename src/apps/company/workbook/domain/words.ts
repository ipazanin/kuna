import { dayLabel } from '../../../../shared/calendar/dayLabel'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { Money } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { dayText, labelWords, labelled, numberText } from '../../../../shared/storage/domain/recordCodec'
import { textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredField, StoredFields } from '../../../../shared/storage/domain/storedFields'
import { capitalised } from '../../../../shared/text/capitalised'
import { language } from '../../../../shared/text/language'
import { numbersInWords } from '../../../../shared/text/numbersInWords'
import type { Translation } from '../../../../shared/text/translation'
import { listInWords } from '../../../../shared/text/listInWords'
import { slugInWords } from './slugInWords'
import type { SlugNoun, SlugProblem, SlugRefusal } from './slug'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A ledger row on screen is stavka and a row of a tab in the file redak. A field keeps its name as the file stores it, such as owner_share.

/** A Croatian noun alone and of one, as in "kategorija" and "naziv kategorije". */
const SLUG_NOUNS: Readonly<Record<SlugNoun, { readonly one: string; readonly of: string }>> = {
  category: { one: 'kategorija', of: 'kategorije' },
  account: { one: 'račun u banci', of: 'računa u banci' },
  client: { one: 'klijent', of: 'klijenta' },
  grant: { one: 'potpora', of: 'potpore' },
  scenario: { one: 'scenarij', of: 'scenarija' },
  employee: { one: 'zaposlenik', of: 'zaposlenika' },
}

/** "a category", "an account". */
function withArticle(noun: string): string {
  return `${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun}`
}

/** The names of the categories and families new books start with, as Croatian screens show them while the file gives no label. */
const SEEDED_NAMES: ReadonlyMap<string, string> = new Map([
  ['unknown', 'Nepoznato'],
  ['income', 'Prihodi'],
  ['operating', 'Poslovni rashodi'],
  ['taxes', 'Porezi'],
  ['owner', 'Vlasnik'],
  ['financing', 'Financiranje'],
  ['neutral', 'Neutralno'],
  ['revenue', 'Prihod'],
  ['grant-income', 'Prihod od potpora'],
  ['client-refund', 'Povrat klijentu'],
  ['other-income', 'Ostali prihodi'],
  ['interest-income', 'Prihodi od kamata'],
  ['software-subscriptions', 'Pretplate na softver'],
  ['equipment', 'Oprema'],
  ['contractors', 'Vanjski suradnici'],
  ['accounting-and-legal', 'Računovodstvo i pravne usluge'],
  ['office-rent', 'Najam ureda'],
  ['office-supplies', 'Uredski materijal'],
  ['telecom', 'Telekomunikacije'],
  ['travel', 'Putovanja'],
  ['representation', 'Reprezentacija'],
  ['car-costs', 'Troškovi automobila'],
  ['car-insurance-interest-tax-and-fees', 'Osiguranje, kamate i pristojbe za automobil'],
  ['insurance', 'Osiguranje'],
  ['training', 'Edukacija'],
  ['marketing', 'Marketing'],
  ['bank-fees', 'Bankovne naknade'],
  ['fines', 'Kazne'],
  ['other-costs', 'Ostali troškovi'],
  ['vat', 'PDV'],
  ['corporate-income-tax', 'Porez na dobit'],
  ['payroll-contributions', 'Doprinosi na plaću'],
  ['payroll-tax', 'Porez na plaću'],
  ['dividend-tax', 'Porez na dividendu'],
  ['local-fees', 'Lokalne naknade'],
  ['late-payment-interest', 'Zatezne kamate'],
  ['salary-net', 'Neto plaća'],
  ['dividend', 'Dividenda'],
  ['rent-owner', 'Najamnina vlasniku'],
  ['benefits-from-company-costs', 'Koristi od troškova tvrtke'],
  ['owner-loan-out', 'Zajam vlasniku'],
  ['owner-loan-repaid', 'Vlasnik vraća zajam'],
  ['loan-received', 'Primljeni zajam'],
  ['loan-repayment', 'Otplata zajma'],
  ['reimbursement-to-owner', 'Povrat troškova vlasniku'],
  ['reimbursement-from-owner', 'Povrat troškova od vlasnika'],
  ['internal-transfer', 'Interni prijenos'],
  ['share-capital', 'Temeljni kapital'],
])

/** A category or family by Kuna's Croatian name for it, else its slug in words. */
function croatianName(slug: string): string {
  return SEEDED_NAMES.get(slug) ?? slugInWords(slug)
}

/** A date field as the day Croatian writes, anything else as its text. */
export function dayInWords(field: StoredField | undefined): string {
  const day = field?.date ?? null
  return day === null ? textOf(field) : dayLabel(day)
}

/** An amount field as Croatian writes the money, anything else as its text. */
export function moneyInWords(field: StoredField | undefined): string {
  const money = field?.money ?? null
  return money === null ? textOf(field) : formatMoney(money)
}

export const en = {
  /** The words that name a record of each kind, as its stored fields read. */
  labels: {
    ledgerRow: (fields: StoredFields) =>
      labelWords([dayText(fields.date), textOf(fields.counterparty) || textOf(fields.description), numberText(fields.amount), labelled('balance', numberText(fields.balance))]),
    splitPart: (fields: StoredFields) => labelWords([textOf(fields.category), numberText(fields.amount), dayText(fields.date)]),
    item: (fields: StoredFields) => labelWords([slugInWords(textOf(fields.category)), numberText(fields.amount)]),
    dismissal: (fields: StoredFields) => labelWords([textOf(fields.key), dayText(fields.dismissed_on)]),
    billingItem: (fields: StoredFields) => labelWords([textOf(fields.item), textOf(fields.client), dayText(fields.date), numberText(fields.amount)]),
  },
  /** What a category or family is called while the file gives it no label: Kuna's name for one new books start with, else its slug in words. */
  unlabelled: (slug: string) => slugInWords(slug),
  splits: {
    keptWhole: (account: string, date: CivilDate, why: string) => `the ${account} row of ${dayLabel(date)} stays whole, since ${why}`,
    refusedKeptWhole: (account: string, date: CivilDate, amount: Money, why: string) => `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} stays whole, since ${why}.`,
    refusedItemNamed: (account: string, date: CivilDate, amount: Money, why: string) => `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} stays as ${why}.`,
    refusedPlacedMoney: (account: string, date: CivilDate, amount: Money, invoices: readonly string[]) =>
      `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} pays ${invoices.length === 1 ? 'invoice' : 'invoices'} ${numbersInWords(invoices)}. Change what it puts on ${invoices.length === 1 ? 'it' : 'each'} in the invoice dialog.`,
  },
  items: {
    noLabelsBeforeItems: 'Books from before items keep no labels. Update the file on Settings, Books file first.',
    fileTheSplit: (account: string, date: CivilDate, amount: Money) =>
      `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} is split in parts, each in its own category. Change its split to file it otherwise.`,
  },
  labelRecords: {
    blankName: 'A label needs a name.',
    nameTaken: (name: string) => `Another label is called ${name} once case and accents are set aside, so use that one.`,
    stillCarried: (name: string) => `The label ${name} stays while a part of a row carries it. Delete it on Labels, which takes it off them too.`,
  },
  slugs: {
    needsName: (noun: SlugNoun) => `${capitalised(withArticle(noun))} needs a name`,
    notAName: (slug: string, noun: SlugNoun) => `"${slug}" is not ${withArticle(noun)} name the app can use: write it in lower-case letters and digits with single hyphens, such as ai-services`,
    addedTwice: (slug: string) => `"${slug}" is added twice.`,
    already: (slug: string, noun: SlugNoun) => `"${slug}" is already ${withArticle(noun)}.`,
    inUse: (slug: string, deleted: boolean, users: string) => `"${slug}" cannot be ${deleted ? 'deleted' : 'renamed'}, since it is used by ${users}.`,
  },
  slugProblem: (problem: SlugProblem): string => (problem.kind === 'blank' ? en.slugs.needsName(problem.noun) : en.slugs.notAName(problem.slug, problem.noun)),
  slugRefusal: (refusal: SlugRefusal): string => {
    switch (refusal.kind) {
      case 'blank':
      case 'not-a-slug':
        return `${en.slugProblem(refusal)}.`
      case 'added-twice':
        return en.slugs.addedTwice(refusal.slug)
      case 'already':
        return en.slugs.already(refusal.slug, refusal.noun)
      case 'in-use':
        return en.slugs.inUse(refusal.slug, refusal.deleted, listInWords(refusal.uses))
    }
  },
  /** Why a new IBAN on the accounts or the clients tab is refused. */
  notAnIban: (iban: string) => `"${iban}" is not a valid IBAN.`,
}

export const hr: Translation<typeof en> = {
  labels: {
    ledgerRow: (fields) =>
      labelWords([dayInWords(fields.date), textOf(fields.counterparty) || textOf(fields.description), moneyInWords(fields.amount), labelled('saldo', moneyInWords(fields.balance))]),
    splitPart: (fields) => labelWords([textOf(fields.category), moneyInWords(fields.amount), dayInWords(fields.date)]),
    item: (fields) => labelWords([croatianName(textOf(fields.category)), moneyInWords(fields.amount)]),
    dismissal: (fields) => labelWords([textOf(fields.key), dayInWords(fields.dismissed_on)]),
    billingItem: (fields) => labelWords([textOf(fields.item), textOf(fields.client), dayInWords(fields.date), moneyInWords(fields.amount)]),
  },
  unlabelled: croatianName,
  splits: {
    keptWhole: (account, date, why) => `stavka računa „${account}” od ${dayLabel(date)} ostaje cijela jer ${why}`,
    refusedKeptWhole: (account, date, amount, why) => `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} ostaje cijela jer ${why}.`,
    refusedItemNamed: (account, date, amount, why) => `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} ostaje kako ${why}.`,
    refusedPlacedMoney: (account, date, amount, invoices) =>
      `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} plaća ${invoices.length === 1 ? 'račun' : 'račune'} ${numbersInWords(invoices)}. Iznos ${invoices.length === 1 ? 'na njemu' : 'na svakome'} promijenite u prozoru računa.`,
  },
  items: {
    noLabelsBeforeItems: 'Datoteke iz vremena prije dijelova ne vode oznake. Najprije ažurirajte datoteku u Postavkama, Datoteka.',
    fileTheSplit: (account, date, amount) =>
      `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} podijeljena je na dijelove, svaki u svojoj kategoriji. Da biste je razvrstali drukčije, promijenite podjelu.`,
  },
  labelRecords: {
    blankName: 'Oznaka treba naziv.',
    nameTaken: (name) => `Već postoji oznaka ${name}, bez obzira na velika slova i kvačice, pa upotrijebite nju.`,
    stillCarried: (name) => `Oznaka ${name} ostaje dok je nosi neki dio stavke. Izbrišite je u Oznakama, što je skida i s njih.`,
  },
  slugs: {
    needsName: (noun) => `${capitalised(SLUG_NOUNS[noun].one)} mora imati naziv`,
    notAName: (slug, noun) => `„${slug}” nije naziv ${SLUG_NOUNS[noun].of} koji aplikacija može koristiti: napišite ga malim slovima i znamenkama s pojedinačnim crticama, na primjer ai-services`,
    addedTwice: (slug) => `Naziv „${slug}” dodan je dvaput.`,
    already: (slug, noun) => `„${slug}” već postoji kao ${SLUG_NOUNS[noun].one}.`,
    inUse: (slug, deleted, users) => `„${slug}” ne može se ${deleted ? 'obrisati' : 'preimenovati'} jer je u upotrebi (${users}).`,
  },
  slugProblem: (problem) => (problem.kind === 'blank' ? hr.slugs.needsName(problem.noun) : hr.slugs.notAName(problem.slug, problem.noun)),
  slugRefusal: (refusal) => {
    switch (refusal.kind) {
      case 'blank':
      case 'not-a-slug':
        return `${hr.slugProblem(refusal)}.`
      case 'added-twice':
        return hr.slugs.addedTwice(refusal.slug)
      case 'already':
        return hr.slugs.already(refusal.slug, refusal.noun)
      case 'in-use':
        return hr.slugs.inUse(refusal.slug, refusal.deleted, listInWords(refusal.uses))
    }
  },
  notAnIban: (iban) => `„${iban}” nije ispravan IBAN.`,
}

export const words = language === 'hr' ? hr : en
