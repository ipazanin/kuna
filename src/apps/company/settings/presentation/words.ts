import type { RecordNoun } from '../../../../shared/storage/domain/recordKind'
import { agreeing } from '../../../../shared/storage/domain/words'
import { language } from '../../../../shared/text/language'
import { plural } from '../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import { en as settingsEn, hr as settingsHr } from '../domain/words'
import { en as editorEn, hr as editorHr } from '../../workbook/presentation/words'
import type { DraftFieldProblem } from '../../workbook/domain/recordDrafts'
import type { CurrencyFault } from '../domain/settings'
import type { AccountFieldProblem } from '../domain/accountDrafts'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A category is kategorija, a family grupa and a bucket skupina. A role keeps its name as the tab stores it, and a bucket takes its Croatian name in quotes.
// A row of a tab is redak. A tab editor's buttons name the kind in the nominative, as in Novi klijent, since Croatian cannot put every noun in the accusative from its forms.

/** A field problem of the accounts editor in one language's words. */
function accountFieldIn(said: typeof en.fields, draftField: (problem: DraftFieldProblem) => string, currencyFault: (fault: CurrencyFault) => string, problem: AccountFieldProblem): string {
  switch (problem.kind) {
    case 'period':
      return said.period[problem.problem]
    case 'currency':
      return currencyFault(problem.fault)
    default:
      return draftField(problem)
  }
}

export const en = {
  title: 'Settings',
  description: "How the company's books are set up and where they are kept. A save writes what you changed to the books, on Drive or in this browser, checks it reads back, and offers Undo.",
  tabs: 'Parts of the settings',
  booksFile: 'Books file',
  /** Why a category or an account in use cannot be renamed or deleted, as its locked field says. */
  inUse: (users: string) => `Used by ${users}, so it keeps its name and its row`,
  saved: 'Settings saved',
  notSaved: 'Not saved',
  /** Settings, General: the settings tab's keys as cards, with one Save under them. */
  general: {
    title: 'The workbook',
    subtitle: 'Its name, money and review label, from the settings tab.',
    summary: 'The company, the currency and the review label',
    companyName: settingsEn.settingLabels.companyName,
    companyNameHelp: 'Shown under the app name and used in the name of an exported file.',
    notSet: 'Not set',
    currency: settingsEn.settingLabels.currency,
    currencyHelp: 'The money in the ledger. One currency per workbook.',
    searchCurrencies: 'Search currencies',
    numberLocale: settingsEn.settingLabels.numberLocale,
    amountsRead: (preview: string) => `Amounts read ${preview}. Blank follows the language, and dates always do.`,
    preview: (positive: string, negative: string) => `${positive} and −${negative}`,
    localeHelp: 'A tag such as en-GB, de-DE or en-US, or blank to follow the language.',
    followLanguage: 'Follow the language',
    reviewLabel: settingsEn.settingLabels.reviewLabel,
    reviewLabelHelp: "What flagged_by will say on a row a person confirms in the app. rule and ai are the categoriser's.",
    cardIbans: settingsEn.settingLabels.cardIbans,
    cardIbansHelp: "The bank's card settlement accounts. A row paid to one of them reads as a card purchase.",
    ownerPay: settingsEn.settingLabels.ownerPay,
    ownerPayHelp: 'Shows owner pay and owner earns. Off hides them, and rows in the owner-pay bucket then count as operating cost, so every total stays the same.',
    bucketLabels: 'Bucket labels',
    bucketLabelsHelp: 'What each bucket is called on screen. The categories tab keeps the bucket names on the right.',
    save: 'Save settings',
    discard: 'Discard changes',
  },
  /** The card of what the reader could not use, under Settings, General. */
  problems: {
    title: 'Rows the app could not use as written',
    subtitle: 'Each is left out, or read with its default, until it is fixed in the workbook.',
    count: (count: number): EnglishForms => ({ one: `${count} row`, other: `${count} rows` }),
    none: 'None, every row reads as written',
    allRead: 'Every row of the workbook reads as written.',
    removeKey: 'Remove the key',
    removeKeyNamed: (key: string) => `Remove ${key} from the settings tab`,
    onRows: (count: number): EnglishForms => ({
      one: `Set on ${count} row. Keep one in the workbook, then remove it here.`,
      other: `Set on ${count} rows. Keep one in the workbook, then remove it here.`,
    }),
    removed: 'Setting removed',
    removedNote: (key: string) => `${key} is off the settings tab. Settings keep no Undo.`,
    notRemoved: 'Not removed',
  },
  accounts: {
    title: 'Accounts',
    count: (count: number): EnglishForms => ({ one: `${count} account`, other: `${count} accounts` }),
    subtitle: (currency: string) =>
      `Your bank accounts, by the names ledger rows use. A blank currency means ${currency}. An account the bank's statements fill takes them from the statements folder, by mail or dropped there, and no sheet or copied row.`,
    columns: { account: 'Account', label: 'Shown as', iban: 'IBAN', currency: 'Currency', bank: 'Bank', rowsFrom: 'Rows come in', startsOn: 'From', delete: 'Delete' },
    rowsFrom: { mail: "Bank's statements", providerFile: 'Camt file you import', byHand: 'By hand' },
    sources: {
      firstFrom: 'From, blank for its start',
      then: 'Then',
      add: 'Add a later source',
      remove: 'Remove this source',
      source: (place: number) => (place === 1 ? 'Rows come in' : `Source ${place}`),
      fromDay: (day: string) => `from ${day}`,
    },
    handover: {
      title: (count: number): EnglishForms => ({ one: `Saving takes out ${count} row`, other: `Saving takes out ${count} rows` }),
      more: (count: number) => `And ${count} more.`,
      paying: (row: string) => `${row}, pays an invoice`,
      paysInvoice: (count: number): EnglishForms => ({
        one: `${count} of them pays an invoice, which shows unpaid until the new row pays it.`,
        other: `${count} of them pay invoices, which show unpaid until the new rows pay them.`,
      }),
      brings: 'The new source brings its own rows. Undo puts these back until it does.',
    },
    none: 'No accounts yet. Add the accounts your ledger rows name.',
    sharedBank: (bank: string, currency: string, count: number): EnglishForms => ({
      one: `${bank} holds ${count} ${currency} account, so a recipe cannot tell which one a file is for.`,
      other: `${bank} holds ${count} ${currency} accounts, so a recipe cannot tell which one a file is for.`,
    }),
    removeNew: 'Remove this new account',
    deleteName: (name: string) => `Delete ${name || 'this account'}`,
    add: 'Add account',
    discard: 'Discard changes',
    save: 'Save accounts',
    saved: 'Accounts saved',
  },
  /** Settings, Books file. */
  books: {
    title: 'Company books',
    newBooks: 'New books',
    invoiceFolder: 'Your invoices folder, with every invoice in it, which Kuna finds wherever it is',
    export: 'Export to Excel',
    import: 'Import a file',
    switch: 'Switch data source',
    keepOnDrive: 'Keep on Google Drive',
  },
  tabNames: { general: 'General', accounts: 'Accounts', assistant: 'Assistant' },
  /** A card that edits one kind a person keeps by hand, named by the kind's noun. */
  factTab: {
    count: (noun: RecordNoun, count: number) => `${count} ${count === 1 ? noun.en.one : noun.en.many}`,
    none: (noun: RecordNoun) => `No ${noun.en.many} yet.`,
    add: (noun: RecordNoun) => `Add ${noun.en.one}`,
    save: (noun: RecordNoun) => `Save ${noun.en.many}`,
    removeNew: (noun: RecordNoun) => `Remove this new ${noun.en.one}`,
    deleteOne: (noun: RecordNoun) => `Delete this ${noun.en.one}`,
    delete: 'Delete',
    choose: 'Choose',
    leftOut: (reason: string) => `Left out: ${reason}`,
    discard: 'Discard changes',
    notSaved: 'Not saved',
  },
  clientColumns: {
    client: 'Client',
    name: 'Name',
    iban: 'IBANs',
    address: 'Address',
    country: 'Country',
    tax_id: 'Tax ID',
    invoice_mail: 'Invoice mail to',
    mail_language: 'Mail language',
    reverse_charge: 'Reverse charge',
  },
  /** What the accounts editor says beside a sources field it cannot save. */
  fields: {
    period: {
      'day-needed': "Each later source, and the bank's statement mail first, needs the day it starts on.",
      'not-a-day': 'A day, such as 1 Jan 2026',
      'after-earlier': 'Each source starts after the one above.',
      'same-as-earlier': 'A source follows another source, not itself.',
    },
  },
  accountField: (problem: AccountFieldProblem): string => accountFieldIn(en.fields, editorEn.draftField, settingsEn.settings.currencyFault, problem),
}

export const hr: Translation<typeof en> = {
  title: 'Postavke',
  description: 'Kako je postavljena datoteka tvrtke i gdje se čuva. Spremanje upisuje promjene u datoteku, na Driveu ili u ovom pregledniku, provjerava da se ispravno čita i nudi poništavanje.',
  tabs: 'Dijelovi postavki',
  booksFile: 'Datoteka',
  inUse: (users) => `U upotrebi je (${users}), pa zadržava naziv i svoj redak`,
  saved: 'Postavke su spremljene',
  notSaved: 'Nije spremljeno',
  general: {
    title: 'Osnovno',
    subtitle: 'Naziv, valuta i oznaka provjere, s lista „settings”.',
    summary: 'Tvrtka, valuta i oznaka provjere',
    companyName: settingsHr.settingLabels.companyName,
    companyNameHelp: 'Prikazuje se ispod naziva aplikacije i ulazi u naziv izvezene datoteke.',
    notSet: 'Nije postavljeno',
    currency: settingsHr.settingLabels.currency,
    currencyHelp: 'Novac u evidenciji. Jedna valuta po datoteci.',
    searchCurrencies: 'Pretraži valute',
    numberLocale: settingsHr.settingLabels.numberLocale,
    amountsRead: (preview) => `Iznosi se pišu kao ${preview}. Prazno slijedi jezik, a datumi ga uvijek slijede.`,
    preview: (positive, negative) => `${positive} i −${negative}`,
    localeHelp: 'Oznaka poput en-GB, de-DE ili en-US, ili prazno da slijedi jezik.',
    followLanguage: 'Prema jeziku',
    reviewLabel: settingsHr.settingLabels.reviewLabel,
    reviewLabelHelp: 'Što će flagged_by pisati na stavci koju netko potvrdi u aplikaciji. „rule” i „ai” upisuje automatsko razvrstavanje.',
    cardIbans: settingsHr.settingLabels.cardIbans,
    cardIbansHelp: 'Bankovni računi za namiru kartičnih plaćanja. Stavka plaćena na jedan od njih čita se kao kupnja karticom.',
    ownerPay: settingsHr.settingLabels.ownerPay,
    ownerPayHelp: 'Prikazuje isplate vlasniku i zaradu vlasnika. Isključen ih skriva, a stavke skupine „Isplate vlasniku” tada se broje kao poslovni rashodi, pa svi zbrojevi ostaju isti.',
    bucketLabels: 'Nazivi skupina',
    bucketLabelsHelp: 'Kako se svaka skupina zove na zaslonu. List „categories” zadržava nazive skupina koji stoje uz polja.',
    save: 'Spremi postavke',
    discard: 'Odbaci promjene',
  },
  problems: {
    title: 'Retci koje aplikacija nije mogla upotrijebiti kako su napisani',
    subtitle: 'Svaki se izostavlja ili čita sa zadanom vrijednošću dok se ne ispravi u datoteci.',
    count: (count) => ({ one: `${count} redak`, few: `${count} retka`, other: `${count} redaka` }),
    none: 'Nijedan, svaki se redak čita kako je napisan',
    allRead: 'Svaki se redak datoteke čita kako je napisan.',
    removeKey: 'Ukloni ključ',
    removeKeyNamed: (key) => `Ukloni ${key} s lista „settings”`,
    onRows: (count) => ({
      one: `Postavljeno u ${count} retku. Zadržite jedan u datoteci, a zatim ga uklonite ovdje.`,
      few: `Postavljeno u ${count} retka. Zadržite jedan u datoteci, a zatim ga uklonite ovdje.`,
      other: `Postavljeno u ${count} redaka. Zadržite jedan u datoteci, a zatim ga uklonite ovdje.`,
    }),
    removed: 'Postavka je uklonjena',
    removedNote: (key) => `${key} više nije na listu „settings”. Postavke se ne mogu poništiti.`,
    notRemoved: 'Nije uklonjeno',
  },
  accounts: {
    title: 'Računi u banci',
    count: (count) => ({ one: `${count} račun`, few: `${count} računa`, other: `${count} računa` }),
    subtitle: (currency) =>
      `Vaši računi u banci, po nazivima koje koriste stavke evidencije. Prazna valuta znači ${currency}. Račun koji pune izvodi banke dobiva ih iz mape izvoda, poštom ili spremljene ondje, a ne prima tablicu ni prepisane stavke.`,
    columns: { account: 'Račun', label: 'Prikazuje se kao', iban: 'IBAN', currency: 'Valuta', bank: 'Banka', rowsFrom: 'Stavke dolaze', startsOn: 'Od', delete: 'Obriši' },
    rowsFrom: { mail: 'Izvodi banke', providerFile: 'Camt datoteka koju uvezete', byHand: 'Ručno' },
    sources: {
      firstFrom: 'Od, prazno za njegov početak',
      then: 'Zatim',
      add: 'Dodaj kasniji izvor',
      remove: 'Ukloni ovaj izvor',
      source: (place) => (place === 1 ? 'Stavke dolaze' : `Izvor ${place}`),
      fromDay: (day) => `od ${day}`,
    },
    handover: {
      title: (count) => ({ one: `Spremanje uklanja ${count} stavku`, few: `Spremanje uklanja ${count} stavke`, other: `Spremanje uklanja ${count} stavki` }),
      more: (count) => `I još ${count}.`,
      paying: (row) => `${row}, plaća račun`,
      paysInvoice: (count) => ({
        one: `${count} od njih plaća račun, koji se prikazuje neplaćenim dok ga nova stavka ne plati.`,
        few: `${count} od njih plaćaju račune, koji se prikazuju neplaćenima dok ih nove stavke ne plate.`,
        other: `${count} od njih plaća račune, koji se prikazuju neplaćenima dok ih nove stavke ne plate.`,
      }),
      brings: 'Novi izvor donosi svoje stavke. Poništavanje vraća ove dok ih ne donese.',
    },
    none: 'Još nema računa. Dodajte račune koje navode stavke evidencije.',
    sharedBank: (bank, currency, count) => ({
      one: `${bank} ima ${count} račun u valuti ${currency}, pa recept ne može razaznati za koji je datoteka.`,
      few: `${bank} ima ${count} računa u valuti ${currency}, pa recept ne može razaznati za koji je datoteka.`,
      other: `${bank} ima ${count} računa u valuti ${currency}, pa recept ne može razaznati za koji je datoteka.`,
    }),
    removeNew: 'Ukloni ovaj novi račun',
    deleteName: (name) => (name === '' ? 'Obriši ovaj račun' : `Obriši „${name}”`),
    add: 'Dodaj račun',
    discard: 'Odbaci promjene',
    save: 'Spremi račune',
    saved: 'Računi su spremljeni',
  },
  books: {
    title: 'Datoteka tvrtke',
    newBooks: 'Nova datoteka',
    invoiceFolder: 'Vaša mapa računa, sa svim računima u njoj, koju Kuna pronalazi gdje god bila',
    export: 'Izvezi u Excel',
    import: 'Uvezi datoteku',
    switch: 'Promijeni izvor podataka',
    keepOnDrive: 'Čuvaj na Google Driveu',
  },
  tabNames: { general: 'Općenito', accounts: 'Računi u banci', assistant: 'Asistent' },
  factTab: {
    count: (noun, count) => `${count} ${plural({ one: noun.hr.one, few: noun.hr.few, other: noun.hr.other }, count)}`,
    none: (noun) => `Još nema ${noun.hr.other}.`,
    add: (noun) => `${agreeing(noun.hr, 'Novi', 'Nova', 'Novo')} ${noun.hr.one}`,
    save: () => 'Spremi promjene',
    removeNew: () => 'Ukloni ovaj novi redak',
    deleteOne: () => 'Obriši ovaj redak',
    delete: 'Obriši',
    choose: 'Odaberi',
    leftOut: (reason) => `Izostavljeno: ${reason}`,
    discard: 'Odbaci promjene',
    notSaved: 'Nije spremljeno',
  },
  clientColumns: {
    client: 'Klijent',
    name: 'Naziv',
    iban: 'IBAN-ovi',
    address: 'Adresa',
    country: 'Država',
    tax_id: 'Porezni broj',
    invoice_mail: 'E-pošta za račune',
    mail_language: 'Jezik poruke',
    reverse_charge: 'Prijenos porezne obveze',
  },
  fields: {
    period: {
      'day-needed': 'Svaki sljedeći izvor, i pošta banke s izvodima na prvom mjestu, treba dan od kojega počinje.',
      'not-a-day': 'Dan, na primjer 1. 1. 2026.',
      'after-earlier': 'Svaki izvor počinje nakon onoga iznad.',
      'same-as-earlier': 'Izvor slijedi drugi izvor, ne sebe.',
    },
  },
  accountField: (problem) => accountFieldIn(hr.fields, editorHr.draftField, settingsHr.settings.currencyFault, problem),
}

export const words = language === 'hr' ? hr : en
