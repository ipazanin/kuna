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
import { plural } from '../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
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

/** The ledger row a split is kept by, as English names it. */
function englishRow(account: string, date: CivilDate, amount: Money, balance: Money): string {
  return `${account} row of ${dayLabel(date)} with the amount ${formatMoney(amount)} and the balance ${formatMoney(balance)}`
}

/** The ledger row a split is kept by, as Croatian names it. */
function croatianRow(account: string, date: CivilDate, amount: Money, balance: Money): string {
  return `stavka računa ${account} od ${dayLabel(date)} s iznosom ${formatMoney(amount)} i saldom ${formatMoney(balance)}`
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
  categories: {
    notAllFilled: 'category, family and bucket are not all filled',
    notABucket: (bucket: string) => `"${bucket}" is not a bucket`,
    unknownVat: (vat: string, slug: string) => `vat "${vat}" is not a VAT treatment, so ${slug} reads as none`,
    definedTwice: (slug: string) => `"${slug}" is defined on more than one row, so none of them counts`,
  },
  ledger: {
    noDate: 'no date',
    notADateCell: (text: string) => `the date "${text}" is not a date cell`,
    noAccount: 'no account',
    noAmount: (field: string) => `no ${field}`,
    notANumber: (field: string, text: string) => `the ${field} "${text}" is not a number`,
  },
  splits: {
    noAccount: 'no account',
    noRow: (account: string, date: CivilDate, amount: Money, balance: Money) => `the ledger holds no ${englishRow(account, date, amount, balance)}`,
    severalRows: (count: number, account: string, date: CivilDate, amount: Money, balance: Money) => `${count} ledger rows are the ${englishRow(account, date, amount, balance)}`,
    noRowWithId: (rowId: string, account: string, date: CivilDate, amount: Money, balance: Money) =>
      `the ledger holds no row with the id ${rowId}, which was the ${englishRow(account, date, amount, balance)}`,
    severalRowsWithId: (count: number, rowId: string) => `${count} ledger rows carry the id ${rowId}`,
    sharesKey: (account: string, date: CivilDate, amount: Money, balance: Money) => `the ${englishRow(account, date, amount, balance)} shares its key with another ledger row`,
    unreadableParts: (count: number): EnglishForms => ({ one: 'a part of this split cannot be read', other: `${count} parts of this split cannot be read` }),
    onePart: 'a split has at least two parts, and this one has one',
    partZero: (label: string) => `the part "${label}" is zero`,
    partOtherSign: (label: string) => `the part "${label}" has the other sign to the row`,
    partNoCategory: (label: string) => `the part "${label}" has no category`,
    partNotOnTab: (category: string, label: string) => `"${category}" of the part "${label}" is not on the categories tab`,
    partsAddUp: (total: Money, row: Money) => `the parts add up to ${formatMoney(total)} and the row is ${formatMoney(row)}`,
    countsWhole: (reasons: string) => `${reasons}, so the ledger row counts whole`,
    keptWhole: (account: string, date: CivilDate, why: string) => `the ${account} row of ${dayLabel(date)} stays whole, since ${why}`,
    refusedKeptWhole: (account: string, date: CivilDate, amount: Money, why: string) => `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} stays whole, since ${why}.`,
    refusedItemNamed: (account: string, date: CivilDate, amount: Money, why: string) => `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} stays as ${why}.`,
    refusedPlacedMoney: (account: string, date: CivilDate, amount: Money, invoices: readonly string[]) =>
      `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} pays ${invoices.length === 1 ? 'invoice' : 'invoices'} ${numbersInWords(invoices)}. Change what it puts on ${invoices.length === 1 ? 'it' : 'each'} in the invoice dialog.`,
  },
  items: {
    noRowId: 'no row_id',
    noRow: (rowId: string) => `the ledger holds no row with the id ${rowId}`,
    noItems: 'the items tab holds no part of this row, so it waits on To review',
    noCategoryBeside: (label: string) => `the part "${label}" has no category, which only the one part of a row may lack`,
    waitsOnReview: (reasons: string) => `${reasons}, so the ledger row counts whole and waits on To review`,
    noInvoice: (invoice: string) => `the invoices tab holds no invoice ${invoice}, so this item pays none`,
    noLabel: (label: string) => `the labels tab holds no label ${label}, so this item carries none`,
    noLabelsBeforeItems: 'Books from before items keep no labels. Update the file on Settings, Books file first.',
    fileTheSplit: (account: string, date: CivilDate, amount: Money) =>
      `The ${account} row of ${dayLabel(date)} for ${formatMoney(amount)} is split in parts, each in its own category. Change its split to file it otherwise.`,
  },
  labelRecords: {
    blankName: 'A label needs a name.',
    nameTaken: (name: string) => `Another label is called ${name} once case and accents are set aside, so use that one.`,
    stillCarried: (name: string) => `The label ${name} stays while a part of a row carries it. Delete it on Labels, which takes it off them too.`,
  },
  accounts: {
    noName: 'no account name',
    otherCurrency: (slug: string, currency: string, workbook: string) => `${slug} is in ${currency} but the workbook counts in ${workbook}, so its amounts read as ${workbook}`,
    namedTwice: (slug: string) => `${slug} is named on more than one row, so none of them counts`,
    mailWithoutStart: "rows_from mail needs starts_on, the first day the bank's statements bring rows of",
    startWithoutMail: "starts_on and also_from are for an account whose rows come from the bank's statements",
    notSources: (text: string) =>
      `sources "${text}" is not a list of where its rows come from: mail, provider-file or by-hand in order, each later one with the day it takes over, after the day above, and mail first with its day`,
  },
  dismissals: {
    noKey: 'no key',
    dismissedTwice: (key: string) => `${key} is dismissed on more than one row, so none of them counts`,
  },
  invoices: {
    noNumber: 'no invoice number',
    noClient: 'no client',
    notANumber: (amount: string) => `the amount "${amount}" is not a number`,
    issuedNotADate: (issued: string) => `the issue date "${issued}" is not a date cell`,
    dueNotADate: (due: string) => `the due date "${due}" is not a date cell`,
    listedTwice: (number: string, client: string) => `invoice ${number} for ${client} is listed on more than one row, so none of them counts`,
    clientMissing: (client: string, number: string) => `${client} is not on the clients tab, so no payment can be matched to invoice ${number}`,
    periodUnread: (refused: string) => `${refused}, so the issue date stands for the delivery period`,
    /** `problems` names each problem of the lines, as sentences. */
    badLines: (problems: string) => `lines reads as blank, so a re-export starts from one line of the item at the amount. ${problems}`,
  },
  clients: {
    noName: 'no client name',
    noIban: 'no IBAN',
    unknownLanguage: (tag: string) => `"${tag}" is not a language such as en or hr, so the mail is written in English`,
    reverseCharge: (text: string) => `reverse_charge "${text}" is neither TRUE nor FALSE, so it reads as FALSE`,
    onSeveralRows: (slug: string, rows: number) => `${slug} is on ${rows} rows, so none of them counts. Put all its IBANs in the first row, separated by commas, and delete the others`,
    sharedIban: (iban: string) => `${iban} is on another client too, so a payment from it counts for neither`,
    /** `problems` names each problem of the invoice lines, joined. */
    badLines: (problems: string) => `invoice_lines reads as blank, so each open plan row makes a line of the invoice. ${capitalised(problems)}`,
  },
  billing: {
    noItem: 'no item',
    noDate: 'no date',
    noClient: 'no client',
    clientMissing: (client: string) => `"${client}" is not on the clients tab`,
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
  categories: {
    notAllFilled: 'category, family i bucket nisu svi popunjeni',
    notABucket: (bucket) => `„${bucket}” nije skupina`,
    unknownVat: (vat, slug) => `polje vat „${vat}” nije PDV tretman, pa se za „${slug}” čita kao „none”`,
    definedTwice: (slug) => `„${slug}” je definirana u više redaka, pa se nijedan ne broji`,
  },
  ledger: {
    noDate: 'polje date je prazno',
    notADateCell: (text) => `datum „${text}” nije ćelija s datumom`,
    noAccount: 'polje account je prazno',
    noAmount: (field) => `polje ${field} je prazno`,
    notANumber: (field, text) => `${field} „${text}” nije broj`,
  },
  splits: {
    noAccount: 'polje account je prazno',
    noRow: (account, date, amount, balance) => `u evidenciji nema ove stavke: ${croatianRow(account, date, amount, balance)}`,
    severalRows: (count, account, date, amount, balance) =>
      `${capitalised(croatianRow(account, date, amount, balance))} u evidenciji je ${count} ${plural({ one: 'put', few: 'puta', other: 'puta' }, count)}`,
    noRowWithId: (rowId, account, date, amount, balance) => `u evidenciji nema stavke s ID-om ${rowId}, a to je bila ${croatianRow(account, date, amount, balance)}`,
    severalRowsWithId: (count, rowId) =>
      `ID ${rowId} ${plural({ one: 'ima', few: 'imaju', other: 'ima' }, count)} ${count} ${plural({ one: 'stavka', few: 'stavke', other: 'stavki' }, count)} evidencije`,
    sharesKey: (account, date, amount, balance) => `${croatianRow(account, date, amount, balance)} dijeli ključ s drugom stavkom evidencije`,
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
    keptWhole: (account, date, why) => `stavka računa „${account}” od ${dayLabel(date)} ostaje cijela jer ${why}`,
    refusedKeptWhole: (account, date, amount, why) => `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} ostaje cijela jer ${why}.`,
    refusedItemNamed: (account, date, amount, why) => `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} ostaje kako ${why}.`,
    refusedPlacedMoney: (account, date, amount, invoices) =>
      `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} plaća ${invoices.length === 1 ? 'račun' : 'račune'} ${numbersInWords(invoices)}. Iznos ${invoices.length === 1 ? 'na njemu' : 'na svakome'} promijenite u prozoru računa.`,
  },
  items: {
    noRowId: 'polje row_id je prazno',
    noRow: (rowId) => `u evidenciji nema stavke s ID-om ${rowId}`,
    noItems: 'u kartici items nema nijednog dijela ove stavke, pa čeka provjeru',
    noCategoryBeside: (label) => `dio „${label}” nema kategoriju, a bez nje smije biti samo jedini dio stavke`,
    waitsOnReview: (reasons) => `${reasons}, pa se stavka evidencije broji cijela i čeka provjeru`,
    noInvoice: (invoice) => `u kartici invoices nema računa ${invoice}, pa ovaj dio ne plaća nijedan račun`,
    noLabel: (label) => `u kartici labels nema oznake ${label}, pa ovaj dio ne nosi nijednu`,
    noLabelsBeforeItems: 'Datoteke iz vremena prije dijelova ne vode oznake. Najprije ažurirajte datoteku u Postavkama, Datoteka.',
    fileTheSplit: (account, date, amount) =>
      `Stavka računa „${account}” od ${dayLabel(date)} na ${formatMoney(amount)} podijeljena je na dijelove, svaki u svojoj kategoriji. Da biste je razvrstali drukčije, promijenite podjelu.`,
  },
  labelRecords: {
    blankName: 'Oznaka treba naziv.',
    nameTaken: (name) => `Već postoji oznaka ${name}, bez obzira na velika slova i kvačice, pa upotrijebite nju.`,
    stillCarried: (name) => `Oznaka ${name} ostaje dok je nosi neki dio stavke. Izbrišite je u Oznakama, što je skida i s njih.`,
  },
  accounts: {
    noName: 'polje account je prazno',
    otherCurrency: (slug, currency, workbook) => `„${slug}” je u valuti ${currency}, a datoteka broji u valuti ${workbook}, pa se njegovi iznosi čitaju kao ${workbook}`,
    namedTwice: (slug) => `„${slug}” je naveden u više redaka, pa se nijedan ne broji`,
    mailWithoutStart: 'rows_from mail traži starts_on, prvi dan od kojega izvodi banke donose retke',
    startWithoutMail: 'starts_on i also_from vrijede za račun čiji retci stižu iz izvoda banke',
    notSources: (text: string) =>
      `sources "${text}" nije popis odakle stižu njegovi retci: mail, provider-file ili by-hand redom, svaki sljedeći s danom od kojega preuzima, nakon dana iznad, i mail na prvom mjestu sa svojim danom`,
  },
  dismissals: {
    noKey: 'polje key je prazno',
    dismissedTwice: (key) => `${key} je odbačen u više redaka, pa se nijedan ne broji`,
  },
  invoices: {
    noNumber: 'polje number je prazno',
    noClient: 'polje client je prazno',
    notANumber: (amount) => `iznos „${amount}” nije broj`,
    issuedNotADate: (issued) => `datum izdavanja „${issued}” nije ćelija s datumom`,
    dueNotADate: (due) => `dospijeće „${due}” nije ćelija s datumom`,
    listedTwice: (number, client) => `račun ${number} za „${client}” naveden je u više redaka, pa se nijedan ne broji`,
    clientMissing: (client, number) => `„${client}” nije u popisu klijenata, pa se s računom ${number} ne može povezati nijedna uplata`,
    periodUnread: (refused) => `${refused}, pa datum izdavanja vrijedi i za razdoblje isporuke`,
    badLines: (problems) => `lines se čita kao prazno, pa ponovni izvoz počinje od jedne stavke s opisom iz polja item i ukupnim iznosom. ${problems}`,
  },
  clients: {
    noName: 'polje client je prazno',
    noIban: 'polje iban je prazno',
    unknownLanguage: (tag) => `„${tag}” nije jezik poput „en” ili „hr”, pa se poruka piše na engleskom`,
    reverseCharge: (text) => `reverse_charge „${text}” nije ni TRUE ni FALSE, pa se čita kao FALSE`,
    onSeveralRows: (slug, rows) =>
      `„${slug}” je u ${rows} ${plural({ one: 'retku', few: 'retka', other: 'redaka' }, rows)}, pa se nijedan ne broji. Sve njegove IBAN-ove upišite u prvi redak, odvojene zarezima, a ostale retke obrišite`,
    sharedIban: (iban) => `${iban} je i kod drugog klijenta, pa se uplata s njega ne broji ni za jednog`,
    badLines: (problems) => `invoice_lines se čita kao prazno, pa svaki otvoreni redak plana daje jednu stavku računa. ${capitalised(problems)}`,
  },
  billing: {
    noItem: 'polje item je prazno',
    noDate: 'polje date je prazno',
    noClient: 'polje client je prazno',
    clientMissing: (client) => `„${client}” nije u popisu klijenata`,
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
