import { language } from '../../../../shared/text/language'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import { en as settingsEn, hr as settingsHr } from '../../settings/domain/words'
import { en as editorEn, hr as editorHr } from '../../workbook/presentation/words'
import type { DraftFieldProblem } from '../../workbook/domain/recordDrafts'
import type { CurrencyFault } from '../../settings/domain/settings'
import type { AccountFieldProblem } from '../domain/accountDrafts'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A bank account is račun u banci, since račun alone is an invoice here. A ledger row is stavka.

/** A field problem of an account in one language's words. */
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
  title: 'Accounts',
  account: 'Account',
  description: "The company's bank accounts, each at the balance of its newest row.",
  add: 'Add account',
  noAccounts: 'No accounts yet',
  noAccountsDescription: 'Add the bank accounts your statements come from, by the names ledger rows use.',
  closedAccounts: 'Closed',
  columns: { account: 'Account', details: 'Bank and source', balance: 'Balance', asOf: 'As of' },
  noRows: 'No rows yet',
  notOnTab: 'Not among your accounts yet',
  notRead: 'The books cannot read it as written. Edit it to fix it.',
  ibanEnding: (iban: string) => `IBAN ending ${iban.slice(-4)}`,
  allAccounts: 'All accounts',
  edit: 'Edit',
  addThis: 'Add to your accounts',
  missing: 'No such account',
  missingHelp: 'It may have been deleted or renamed. Accounts lists every account the books keep.',
  balance: 'Balance',
  asOf: (day: string, count: number): EnglishForms => ({ one: `As of ${day}, ${count} row`, other: `As of ${day}, ${count} rows` }),
  closed: 'Closed',
  trendDefinition: 'The balance of its newest row. The line is its balance at the end of each of the last 90 days, from its first row if that came later.',
  sources: {
    title: 'Where its rows come from',
    subtitle: "Each source brings the rows of its days. Change them on the account's edit page.",
    empty: 'No source yet',
    fromStart: 'From its start',
    until: (to: string) => `From its start to ${to}`,
    onwards: (from: string) => `From ${from} on`,
    counts: {
      automation: (count: number): EnglishForms => ({ one: '1 from the mail', other: `${count} from the mail` }),
      'provider-file': (count: number): EnglishForms => ({ one: '1 from a file', other: `${count} from files` }),
      'by-hand': (count: number): EnglishForms => ({ one: '1 by hand', other: `${count} by hand` }),
    },
    noRows: 'No rows yet',
  },
  rows: {
    subtitle: 'The five the bank booked last on this account',
    all: (count: number): EnglishForms => ({ one: `All ${count} row`, other: `All ${count} rows` }),
  },
  rowsFrom: { mail: "Bank's statements", providerFile: 'Camt file you import', byHand: 'By hand' },
  details: 'Details',
  page: {
    addTitle: 'Add an account',
    editTitle: 'Edit an account',
    description: 'A bank account of the company, by the name its ledger rows use, with where its rows come from on which days.',
    name: 'Name in the ledger',
    nameHelp: 'Lower case with hyphens, such as main. Ledger rows name the account by it.',
    inUse: (users: string) => `Used by ${users}, so it keeps its name.`,
    renameOther: 'Rename the other account',
    nameTaken: (name: string) => `Another account already has the short name "${name}". Give this one its own.`,
    label: 'Shown as',
    iban: 'IBAN',
    currency: 'Currency',
    booksCurrency: (code: string) => `The books' currency, ${code}`,
    findCurrency: 'Find a currency',
    bank: 'Bank',
    rowsFrom: 'Where its rows come from',
    sourcesHelp: "Each later source takes over on its day. The bank's statement mail needs its first day, as the mail search starts there.",
    sourceOf: (place: number) => (place === 1 ? 'First source' : `Source ${place}`),
    firstFrom: 'From',
    firstFromHelp: 'Blank takes its rows from its start.',
    startsOn: 'From',
    addSource: 'Add a later source',
    removeSource: 'Remove this source',
    delete: 'Delete',
    saveTakingOut: 'Save and take out rows',
    added: 'Account added',
    saved: 'Account saved',
    deleted: 'Account deleted',
    notAdded: 'Not added',
    notSaved: 'Not saved',
    notDeleted: 'Not deleted',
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
  sharedBank: (bank: string, currency: string, count: number): EnglishForms => ({
    one: `${bank} holds ${count} ${currency} account, so a recipe cannot tell which one a file is for.`,
    other: `${bank} holds ${count} ${currency} accounts, so a recipe cannot tell which one a file is for.`,
  }),
  fromDay: (day: string) => `from ${day}`,
  /** What the account's edit page says beside a sources field it cannot save. */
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
  title: 'Računi u banci',
  account: 'Račun u banci',
  description: 'Računi tvrtke u banci, svaki sa stanjem svoje najnovije stavke.',
  add: 'Dodaj račun',
  noAccounts: 'Još nema računa',
  noAccountsDescription: 'Dodajte račune u banci s kojih dolaze izvodi, pod nazivima koje koriste stavke evidencije.',
  closedAccounts: 'Zatvoreni',
  columns: { account: 'Račun', details: 'Banka i izvor', balance: 'Stanje', asOf: 'Na dan' },
  noRows: 'Još nema stavki',
  notOnTab: 'Još nije među vašim računima',
  notRead: 'Datoteka ga ne može pročitati kako je zapisan. Uredite ga da ga ispravite.',
  ibanEnding: (iban) => `IBAN završava na ${iban.slice(-4)}`,
  allAccounts: 'Svi računi',
  edit: 'Uredi',
  addThis: 'Dodaj među račune',
  missing: 'Nema takvog računa',
  missingHelp: 'Možda je obrisan ili preimenovan. Računi u banci navode svaki račun koji knjige vode.',
  balance: 'Stanje',
  asOf: (day, count) => ({ one: `Na dan ${day}, ${count} stavka`, few: `Na dan ${day}, ${count} stavke`, other: `Na dan ${day}, ${count} stavki` }),
  closed: 'Zatvoren',
  trendDefinition: 'Stanje njegove najnovije stavke. Crta je stanje na kraju svakog od zadnjih 90 dana, od prve stavke ako je došla kasnije.',
  sources: {
    title: 'Odakle dolaze stavke',
    subtitle: 'Svaki izvor donosi stavke svojih dana. Mijenjate ih na stranici za uređivanje računa.',
    empty: 'Još nema izvora',
    fromStart: 'Od početka',
    until: (to) => `Od početka do ${to}`,
    onwards: (from) => `Od ${from} nadalje`,
    counts: {
      automation: (count) => ({ one: `${count} iz pošte`, few: `${count} iz pošte`, other: `${count} iz pošte` }),
      'provider-file': (count) => ({ one: `${count} iz datoteke`, few: `${count} iz datoteka`, other: `${count} iz datoteka` }),
      'by-hand': (count) => ({ one: `${count} ručno`, few: `${count} ručno`, other: `${count} ručno` }),
    },
    noRows: 'Još nema stavki',
  },
  rows: {
    subtitle: 'Pet koje je banka zadnje proknjižila na ovom računu',
    all: (count) => ({ one: `Sve stavke (${count})`, few: `Sve stavke (${count})`, other: `Sve stavke (${count})` }),
  },
  rowsFrom: { mail: 'Izvodi banke', providerFile: 'Camt datoteka koju uvezete', byHand: 'Ručno' },
  details: 'Pojedinosti',
  page: {
    addTitle: 'Dodaj račun u banci',
    editTitle: 'Uredi račun u banci',
    description: 'Račun tvrtke u banci, pod nazivom koji koriste njegove stavke evidencije, s izvorom njegovih stavki po danima.',
    name: 'Naziv u evidenciji',
    nameHelp: 'Malim slovima s crticama, na primjer main. Stavke evidencije navode račun po njemu.',
    inUse: (users) => `U upotrebi je (${users}), pa zadržava naziv.`,
    renameOther: 'Preimenuj drugi račun',
    nameTaken: (name) => `Drugi račun već ima kratki naziv „${name}”. Dajte ovome vlastiti.`,
    label: 'Prikazuje se kao',
    iban: 'IBAN',
    currency: 'Valuta',
    booksCurrency: (code) => `Valuta datoteke, ${code}`,
    findCurrency: 'Pretraži valute',
    bank: 'Banka',
    rowsFrom: 'Odakle dolaze stavke',
    sourcesHelp: 'Svaki sljedeći izvor preuzima od svog dana. Pošta banke s izvodima treba svoj prvi dan, jer pretraga pošte počinje od njega.',
    sourceOf: (place) => (place === 1 ? 'Prvi izvor' : `Izvor ${place}`),
    firstFrom: 'Od',
    firstFromHelp: 'Prazno uzima njegove stavke od početka.',
    startsOn: 'Od',
    addSource: 'Dodaj kasniji izvor',
    removeSource: 'Ukloni ovaj izvor',
    delete: 'Obriši',
    saveTakingOut: 'Spremi i ukloni stavke',
    added: 'Račun je dodan',
    saved: 'Račun je spremljen',
    deleted: 'Račun je obrisan',
    notAdded: 'Nije dodano',
    notSaved: 'Nije spremljeno',
    notDeleted: 'Nije obrisano',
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
  sharedBank: (bank, currency, count) => ({
    one: `${bank} ima ${count} račun u valuti ${currency}, pa recept ne može razaznati za koji je datoteka.`,
    few: `${bank} ima ${count} računa u valuti ${currency}, pa recept ne može razaznati za koji je datoteka.`,
    other: `${bank} ima ${count} računa u valuti ${currency}, pa recept ne može razaznati za koji je datoteka.`,
  }),
  fromDay: (day) => `od ${day}`,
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
