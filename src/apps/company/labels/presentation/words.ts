import { language } from '../../../../shared/text/language'
import type { CroatianForms, EnglishForms, Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A label is oznaka, which is feminine, and a part of a ledger row dio stavke, which is masculine.

export const en = {
  title: 'Labels',
  subtitle:
    'A name that groups parts of ledger rows across categories and months, such as a conference or an office fit-out. Each label shows its result, income less costs, or only its costs when it has no income, as the cash screens count profit and loss, and changes no category.',
  add: 'Add a label',
  empty: {
    title: 'No labels yet',
    description: 'Add a label such as Berlin 2027 or Office fit-out, then pick its rows on Transactions and put it on them.',
    beforeItems: 'Once the books are updated above, add a label such as Berlin 2027 or Office fit-out, then pick its rows on Transactions and put it on them.',
  },
  parts: (count: number): EnglishForms => ({ one: '1 part', other: `${count} parts` }),
  newest: (day: string) => `newest ${day}`,
  noParts: 'No rows yet',
  deleteHelp: (parts: string) => `Deleting it takes it off ${parts}. Their categories stay.`,
  added: 'Label added',
  saved: 'Label saved',
  deleted: 'Label deleted',
  notAdded: 'Not added',
  notSaved: 'Not saved',
  notDeleted: 'Not deleted',
  page: {
    label: 'Label',
    allLabels: 'All labels',
    edit: 'Edit',
    addTitle: 'Add a label',
    editTitle: 'Edit a label',
    name: 'Name',
    add: 'Add',
    save: 'Save',
    delete: 'Delete',
    result: 'Result',
    costs: 'Costs',
    details: 'Details',
    partCount: 'Parts',
    newest: 'Newest part',
    byCategory: 'By category',
    costsByCategory: 'Costs by category',
    resultByMonth: 'Result by month',
    costsByMonth: 'Costs by month',
    newestFirst: 'Newest first.',
    rows: 'Rows',
    /** The caption of a part that carries the label but counts in no line of profit and loss, such as a repayment to the owner. */
    inNoLine: 'Counts in no line',
    noRows: 'No row carries this label yet. Pick its rows on Transactions and put it on them.',
    missing: 'No such label',
    missingHelp: 'It may have been deleted. Sorting lists every label the books keep.',
  },
}

export const hr: Translation<typeof en> = {
  title: 'Oznake',
  subtitle:
    'Naziv koji grupira dijelove stavki evidencije preko kategorija i mjeseci, kao konferencija ili uređenje ureda. Svaka oznaka prikazuje svoj rezultat, prihod umanjen za troškove, ili samo troškove kad nema prihoda, kako ih broje gotovinski prikazi, i ne mijenja kategoriju.',
  add: 'Dodaj oznaku',
  empty: {
    title: 'Još nema oznaka',
    description: 'Dodajte oznaku kao Berlin 2027 ili Uređenje ureda, pa u Transakcijama odaberite njezine stavke i stavite je na njih.',
    beforeItems: 'Kad ažurirate knjige gore, dodajte oznaku kao Berlin 2027 ili Uređenje ureda, pa u Transakcijama odaberite njezine stavke i stavite je na njih.',
  },
  parts: (count): CroatianForms => ({ one: `${count} dio`, few: `${count} dijela`, other: `${count} dijelova` }),
  newest: (day) => `zadnji ${day}`,
  noParts: 'Još nema stavki',
  deleteHelp: (parts) => `Brisanjem se skida sa svih dijelova koji je nose (${parts}). Kategorije im ostaju.`,
  added: 'Oznaka dodana',
  saved: 'Oznaka spremljena',
  deleted: 'Oznaka obrisana',
  notAdded: 'Nije dodano',
  notSaved: 'Nije spremljeno',
  notDeleted: 'Nije obrisano',
  page: {
    label: 'Oznaka',
    allLabels: 'Sve oznake',
    edit: 'Uredi',
    addTitle: 'Dodaj oznaku',
    editTitle: 'Uredi oznaku',
    name: 'Naziv',
    add: 'Dodaj',
    save: 'Spremi',
    delete: 'Obriši',
    result: 'Rezultat',
    costs: 'Troškovi',
    details: 'Pojedinosti',
    partCount: 'Dijelovi',
    newest: 'Zadnji dio',
    byCategory: 'Po kategorijama',
    costsByCategory: 'Troškovi po kategorijama',
    resultByMonth: 'Rezultat po mjesecima',
    costsByMonth: 'Troškovi po mjesecima',
    newestFirst: 'Najnoviji prvo.',
    rows: 'Stavke',
    inNoLine: 'Ne ulazi ni u jedan redak',
    noRows: 'Ovu oznaku još ne nosi nijedna stavka. U Transakcijama odaberite njezine stavke i stavite je na njih.',
    missing: 'Nema takve oznake',
    missingHelp: 'Možda je obrisana. Razvrstavanje navodi svaku oznaku koju knjige vode.',
  },
}

export const words = language === 'hr' ? hr : en
