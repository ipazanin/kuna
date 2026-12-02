import { language } from '../../../../shared/text/language'
import { listInWords } from '../../../../shared/text/listInWords'
import { plural } from '../../../../shared/text/translation'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import type { VatTreatment } from '../../workbook/domain/vatTreatment'
import { croatianBucket, croatianBucketName } from '../../workbook/domain/bucketNames'
import { en as editorEn, hr as editorHr } from '../../workbook/presentation/words'
import type { CategoryFieldProblem } from '../domain/categoryDrafts'
import type { DraftFieldProblem } from '../../workbook/domain/recordDrafts'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Dodaj, Odbaci, Vrati.
// A category is kategorija, a family grupa and a bucket skupina. A role keeps its name as the tab stores it, and a bucket takes its Croatian name in quotes.

/** A field problem of the categories editor in one language's words. */
function categoryFieldIn(said: typeof en.fields, draftField: (problem: DraftFieldProblem) => string, problem: CategoryFieldProblem): string {
  switch (problem.kind) {
    case 'not-a-bucket':
      return said.notABucket
    case 'unknown-roles':
      return said.unknownRoles(problem.roles.length, problem.roles.join(', '))
    case 'unknown-vat':
      return said.unknownVat
    case 'share-range':
      return said.shareRange
    case 'only-operating':
      return said.onlyOperating
    case 'role-first':
      return said.roleFirst(problem.role)
    default:
      return draftField(problem)
  }
}

export const en = {
  saveBeforeDelete: 'Save or discard your changes first, because deleting a category in use saves right away.',
  saveBeforeOpen: 'Save or discard your changes first, because opening a page leaves them behind.',
  /** Why a category in use cannot be renamed or deleted, as its locked field says. */
  inUse: (users: string) => `Used by ${users}, so it keeps its name and its row`,
  categories: {
    title: 'Categories',
    count: (count: number): EnglishForms => ({ one: `${count} category`, other: `${count} categories` }),
    subtitle:
      'The bucket decides where a row counts. Each category once, with category, family and bucket filled. A category in use keeps its name, and deleting it moves its rows and rules to another.',
    saved: 'Categories saved',
    notSaved: 'Not saved',
    filled: (count: number): EnglishForms => ({ one: `${count} row without a share took the new default.`, other: `${count} rows without a share took the new default.` }),
    find: 'Find a category',
    openPage: 'Open',
    openPageOf: (name: string) => `Open ${name}`,
    searchShort: 'Search categories',
    searchLong: 'Search by name, family, bucket or role',
    searchLabel: 'Search the categories',
    clearSearch: 'Clear the search',
    sheetTitle: 'Filter the categories',
    filters: 'Filters',
    on: (count: number) => `, ${count} on`,
    everyBucket: 'Every bucket',
    /** A bucket among the choices, by the id the categories tab stores. */
    bucketChoice: (bucket: string) => bucket,
    anyRole: 'Any role',
    byBucket: 'Filter by bucket',
    byRole: 'Filter by role',
    anyTaxClass: 'Any tax class',
    byTaxClass: 'Filter by tax class',
    withShare: 'Has an owner share',
    unsaved: 'Unsaved changes',
    show: 'Show categories',
    shownOf: (shown: number, total: number) => `${shown} of ${total} categories`,
    kept: (count: number): EnglishForms => ({
      one: `${count} of them shows only for an unsaved change or an error.`,
      other: `${count} of them show only for an unsaved change or an error.`,
    }),
    clearFilters: 'Clear filters',
    columns: {
      category: 'Category',
      label: 'Shown as',
      family: 'Family',
      bucket: 'Bucket',
      colour: 'Colour',
      taxClass: 'Tax class',
      roles: 'Roles',
      vat: 'VAT',
      ownerShare: 'Owner share',
      delete: 'Delete',
    },
    pickClass: 'Pick a tax class',
    vatSet: 'Set by the tax class',
    /** What the editor says under a field the row's tax class constrains. */
    classes: {
      pick: 'Pick a tax class for this category.',
      notClassified: 'Not classified yet. Kuna counts it by its bucket and VAT until you pick.',
      oneClass: (classes: readonly string[]) => `Kuna counts a category one way, and this one has ${listInWords(classes.map((name) => `"${name}"`))}.`,
      vat: (treatments: readonly string[]) => `This tax class allows only ${listInWords(treatments, 'or')}.`,
      bucket: (buckets: readonly string[]) => `This tax class allows only ${listInWords(buckets, 'or')}.`,
    },
    classesNote: 'The accountant keeps the books and decides each booking. Kuna uses these classes for its estimates.',
    /** A VAT treatment among the choices, by its name, while the tab stores its code. */
    vatTreatments: {
      none: 'No VAT',
      'deductible-25': 'Input VAT 25\u00a0%',
      'deductible-13': 'Input VAT 13\u00a0%',
      'deductible-5': 'Input VAT 5\u00a0%',
      'reverse-charge': 'Reverse charge',
      'foreign-vat': 'Foreign VAT',
      representation: 'Representation',
      'car-50': 'Passenger car, 50\u00a0%',
    } satisfies Record<VatTreatment, string>,
    noMatch: 'No category matches these filters.',
    choose: 'Choose',
    colourOf: (name: string) => `Colour of ${name || 'this category'}`,
    bucketColour: 'Bucket colour',
    bucketsColour: (bucket: string) => `The ${bucket} bucket's colour.`,
    colourAlone: (swatch: string, bucket: string) => `${swatch}. No other ${bucket} category looks like it.`,
    colourLooksLike: (others: string) => `Hard to tell apart from ${others} on a chart.`,
    shareLabel: 'Owner share, in percent',
    deleteName: (name: string) => `Delete ${name || 'this category'}`,
    /** Deleting a category in use, whose rows and rules move to another in the same write. */
    moveAndDelete: {
      title: (name: string) => `Delete ${name}`,
      into: 'Move everything filed under it to',
      pick: 'Choose a category',
      moves: (uses: string) => `Moves ${uses}. Each row keeps who filed it and takes the owner share of the category it moves to.`,
      kept: (uses: string) => `Kuna cannot read some records that still name this category, so the move cannot change them: ${uses}. Fix them on their screen, then delete the category here.`,
      open: (place: string) => `Open ${place}`,
      savesAtOnce: 'This saves right away, not with Save categories. Undo in the toast takes it back.',
      bucketsMove: (from: string, to: string) => `The category is in ${from} and the one you picked is in ${to}, so the figures of the rows it moves leave one line of the reports and join another.`,
      cancel: 'Cancel',
      close: 'Close',
      confirm: 'Delete and move',
      deleted: (name: string, into: string) => `Deleted ${name}, moved into ${into}`,
      notDeleted: 'Not deleted',
    },
    add: 'Add category',
    discard: 'Discard changes',
    save: 'Save categories',
  },
  roles: {
    search: 'Search roles',
    none: 'None',
    label: 'Roles',
    unknown: (role: string) => `${role}, not a role the app knows`,
  },
  /**
   * The card of the categories the pack cannot count one way yet, or not as new books count them, and of the starting categories
   * the books lack, on Sorting and in an import's summary, with the suggestions dismissed.
   */
  categoriesToSort: {
    title: 'Categories to sort',
    help: 'Each line names a category that may not count the way you mean, or one that new books start with and yours lack, and what to do about it.',
    toSort: 'To sort',
    missingTag: 'Missing',
    dismissedTag: 'Dismissed',
    add: 'Add',
    addNamed: (name: string) => `Add ${name} and its rules`,
    added: (name: string) => `Added ${name}`,
    notAdded: 'Not added',
    dismiss: 'Dismiss',
    dismissNamed: (name: string) => `Dismiss the suggestion for ${name}`,
    dismissedToast: (name: string) => `Suggestion for ${name} dismissed`,
    notDismissed: 'Not dismissed',
    dismissed: 'You dismissed the suggestion.',
    dismissedOn: (day: string) => `You dismissed the suggestion on ${day}.`,
    restore: 'Restore',
    restoreNamed: (name: string) => `Restore the suggestion for ${name}`,
    restored: 'Suggestion restored',
    notRestored: 'Not restored',
  },
  /** What the categories editor says beside a field it cannot save. */
  fields: {
    notABucket: 'Not one of the six buckets',
    unknownRoles: (count: number, roles: string) => `Not ${count === 1 ? 'a role' : 'roles'} the app knows: ${roles}`,
    unknownVat: 'Not a VAT treatment the app knows',
    shareRange: 'A whole number from 0 to 100',
    onlyOperating: 'Only an operating category holds a share',
    roleFirst: (role: string) => `Give a category the ${role} role first`,
  },
  categoryField: (problem: CategoryFieldProblem): string => categoryFieldIn(en.fields, editorEn.draftField, problem),
  page: {
    category: 'Category',
    addTitle: 'Add a category',
    editTitle: 'Edit a category',
    edit: 'Edit',
    add: 'Add',
    save: 'Save',
    delete: 'Delete',
    slugHelp: 'Lower case, with hyphens between words. Rules and rows name the category by it.',
    allCategories: 'All categories',
    income: 'Income',
    costs: 'Costs',
    moved: 'Moved outside profit and loss',
    details: 'Details',
    rowCount: 'Rows',
    newest: 'Newest row',
    incomeByMonth: 'Income by month',
    costsByMonth: 'Costs by month',
    movedByMonth: 'Moved by month',
    newestFirst: 'Newest first.',
    rules: 'Rules',
    rulesSubtitle: 'In the order they are tried. Each opens the Rules tab with the rule marked.',
    rows: 'Rows',
    noRows: 'No row is filed under this category yet.',
    missing: 'No such category',
    missingHelp: 'It may have been deleted or renamed. Sorting lists every category the books keep.',
  },
}

export const hr: Translation<typeof en> = {
  saveBeforeDelete: 'Najprije spremite ili odbacite promjene, jer se brisanje kategorije u upotrebi sprema odmah.',
  saveBeforeOpen: 'Najprije spremite ili odbacite promjene, jer ih otvaranje stranice ne čuva.',
  inUse: (users) => `U upotrebi je (${users}), pa zadržava naziv i svoj redak`,
  categories: {
    title: 'Kategorije',
    count: (count) => ({ one: `${count} kategorija`, few: `${count} kategorije`, other: `${count} kategorija` }),
    subtitle:
      'Skupina određuje gdje se stavka broji. Svaka kategorija samo jednom, s popunjenom kategorijom, grupom i skupinom. Kategorija koja se koristi zadržava naziv, a njezinim brisanjem stavke i pravila prelaze u drugu.',
    saved: 'Kategorije su spremljene',
    notSaved: 'Nije spremljeno',
    filled: (count) => ({
      one: `${count} stavka bez udjela preuzela je novi zadani udio.`,
      few: `${count} stavke bez udjela preuzele su novi zadani udio.`,
      other: `${count} stavki bez udjela preuzelo je novi zadani udio.`,
    }),
    find: 'Traženje kategorija',
    openPage: 'Otvori',
    openPageOf: (name) => `Otvori „${name}”`,
    searchShort: 'Pretraži kategorije',
    searchLong: 'Pretraži po nazivu, grupi, skupini ili ulozi',
    searchLabel: 'Pretraži kategorije',
    clearSearch: 'Očisti pretragu',
    sheetTitle: 'Filtriraj kategorije',
    filters: 'Filtri',
    on: (count) => `, uključenih: ${count}`,
    everyBucket: 'Sve skupine',
    bucketChoice: (bucket) => croatianBucketName(bucket),
    anyRole: 'Bilo koja uloga',
    byBucket: 'Filtriraj po skupini',
    byRole: 'Filtriraj po ulozi',
    anyTaxClass: 'Bilo koji porezni tretman',
    byTaxClass: 'Filtriraj po poreznom tretmanu',
    withShare: 'Ima udio vlasnika',
    unsaved: 'Nespremljene promjene',
    show: 'Prikaži kategorije',
    shownOf: (shown, total) => `${shown} od ${total} ${plural({ one: 'kategorije', few: 'kategorije', other: 'kategorija' }, total)}`,
    kept: (count) => ({
      one: `Od toga se ${count} prikazuje samo zbog nespremljene promjene ili pogreške.`,
      few: `Od toga se ${count} prikazuju samo zbog nespremljene promjene ili pogreške.`,
      other: `Od toga se ${count} prikazuje samo zbog nespremljene promjene ili pogreške.`,
    }),
    clearFilters: 'Ukloni filtre',
    columns: {
      category: 'Kategorija',
      label: 'Prikazuje se kao',
      family: 'Grupa',
      bucket: 'Skupina',
      colour: 'Boja',
      taxClass: 'Porezni tretman',
      roles: 'Uloge',
      vat: 'PDV',
      ownerShare: 'Udio vlasnika',
      delete: 'Obriši',
    },
    pickClass: 'Odaberi porezni tretman',
    vatSet: 'Određuje ga porezni tretman',
    classes: {
      pick: 'Odaberite porezni tretman ove kategorije.',
      notClassified: 'Još nije razvrstana. Kuna je broji po skupini i PDV-u dok ne odaberete.',
      oneClass: (classes) => `Kuna kategoriju broji na jedan način, a ova ima ${listInWords(classes.map((name) => `„${name}”`))}.`,
      vat: (treatments) => `Ovaj porezni tretman dopušta samo ${listInWords(treatments, 'or')}.`,
      bucket: (buckets) => `Ovaj porezni tretman dopušta samo skupinu ${listInWords(buckets, 'or')}.`,
    },
    classesNote: 'Knjige vodi računovođa i on odlučuje o svakom knjiženju. Kuna ove porezne tretmane koristi za svoje procjene.',
    vatTreatments: {
      none: 'Bez PDV-a',
      'deductible-25': 'Pretporez 25\u00a0%',
      'deductible-13': 'Pretporez 13\u00a0%',
      'deductible-5': 'Pretporez 5\u00a0%',
      'reverse-charge': 'Prijenos porezne obveze',
      'foreign-vat': 'Strani PDV',
      representation: 'Reprezentacija',
      'car-50': 'Osobni automobil, 50\u00a0%',
    },
    noMatch: 'Nijedna kategorija ne odgovara ovim filtrima.',
    choose: 'Odaberi',
    colourOf: (name) => (name === '' ? 'Boja ove kategorije' : `Boja kategorije „${name}”`),
    bucketColour: 'Boja skupine',
    bucketsColour: (bucket) => `Boja skupine ${croatianBucket(bucket)}.`,
    colourAlone: (swatch, bucket) => `${swatch}. Nijedna druga kategorija skupine ${croatianBucket(bucket)} ne izgleda kao ona.`,
    colourLooksLike: (others) => `Na grafikonu se teško razlikuje od: ${others}.`,
    shareLabel: 'Udio vlasnika, u postocima',
    deleteName: (name) => (name === '' ? 'Obriši ovu kategoriju' : `Obriši „${name}”`),
    moveAndDelete: {
      title: (name) => `Obriši „${name}”`,
      into: 'Premjesti sve što je razvrstano pod nju u',
      pick: 'Odaberi kategoriju',
      moves: (uses) => `Premješta: ${uses}. Svaka stavka zadržava onoga tko ju je razvrstao i preuzima udio vlasnika kategorije u koju prelazi.`,
      kept: (uses) =>
        `Kuna ne može pročitati neke zapise koji još navode ovu kategoriju, pa ih premještanje ne može promijeniti: ${uses}. Ispravite ih na njihovu zaslonu, a zatim obrišite kategoriju ovdje.`,
      open: (place) => `Otvori: ${place}`,
      savesAtOnce: 'Ovo se sprema odmah, bez gumba Spremi kategorije. Poništi u obavijesti vraća promjenu.',
      bucketsMove: (from, to) => `Kategorija je u skupini „${from}”, a odabrana u skupini „${to}”, pa iznosi premještenih stavki napuštaju jedan redak izvješća i prelaze u drugi.`,
      cancel: 'Odustani',
      close: 'Zatvori',
      confirm: 'Obriši i premjesti',
      deleted: (name, into) => `Obrisano: „${name}”, premješteno u „${into}”`,
      notDeleted: 'Nije obrisano',
    },
    add: 'Dodaj kategoriju',
    discard: 'Odbaci promjene',
    save: 'Spremi kategorije',
  },
  roles: {
    search: 'Pretraži uloge',
    none: 'Nijedna',
    label: 'Uloge',
    unknown: (role) => `„${role}”, uloga koju aplikacija ne poznaje`,
  },
  categoriesToSort: {
    title: 'Kategorije za razvrstavanje',
    help: 'Svaki redak navodi kategoriju koja se možda ne broji kako želite ili kategoriju s kojom nove datoteke počinju, a vašima nedostaje, te što s njom učiniti.',
    toSort: 'Za razvrstavanje',
    missingTag: 'Nedostaje',
    dismissedTag: 'Odbačeno',
    add: 'Dodaj',
    addNamed: (name) => `Dodaj ${name} i njezina pravila`,
    added: (name) => `Dodano: ${name}`,
    notAdded: 'Nije dodano',
    dismiss: 'Odbaci',
    dismissNamed: (name) => `Odbaci prijedlog za ${name}`,
    dismissedToast: (name) => `Prijedlog za ${name} je odbačen`,
    notDismissed: 'Nije odbačeno',
    dismissed: 'Odbacili ste prijedlog.',
    dismissedOn: (day) => `Dana ${day} odbacili ste prijedlog.`,
    restore: 'Vrati',
    restoreNamed: (name) => `Vrati prijedlog za ${name}`,
    restored: 'Prijedlog je vraćen',
    notRestored: 'Nije vraćeno',
  },
  fields: {
    notABucket: 'Nije jedna od šest skupina',
    unknownRoles: (count, roles) => `${plural({ one: 'Uloga koju', few: 'Uloge koje', other: 'Uloge koje' }, count)} aplikacija ne poznaje: ${roles}`,
    unknownVat: 'Aplikacija ne poznaje taj PDV tretman',
    shareRange: 'Cijeli broj od 0 do 100',
    onlyOperating: `Udio može imati samo kategorija skupine ${croatianBucket('operating')}`,
    roleFirst: (role) => `Najprije nekoj kategoriji dajte ulogu ${role}`,
  },
  categoryField: (problem) => categoryFieldIn(hr.fields, editorHr.draftField, problem),
  page: {
    category: 'Kategorija',
    addTitle: 'Dodaj kategoriju',
    editTitle: 'Uredi kategoriju',
    edit: 'Uredi',
    add: 'Dodaj',
    save: 'Spremi',
    delete: 'Obriši',
    slugHelp: 'Malim slovima, s crticama između riječi. Pravila i stavke po njemu imenuju kategoriju.',
    allCategories: 'Sve kategorije',
    income: 'Prihodi',
    costs: 'Troškovi',
    moved: 'Izvan računa dobiti i gubitka',
    details: 'Pojedinosti',
    rowCount: 'Stavke',
    newest: 'Zadnja stavka',
    incomeByMonth: 'Prihodi po mjesecima',
    costsByMonth: 'Troškovi po mjesecima',
    movedByMonth: 'Po mjesecima',
    newestFirst: 'Najnoviji prvo.',
    rules: 'Pravila',
    rulesSubtitle: 'Redom kojim se isprobavaju. Svako otvara karticu Pravila s označenim pravilom.',
    rows: 'Stavke',
    noRows: 'U ovoj kategoriji još nema nijedne stavke.',
    missing: 'Nema takve kategorije',
    missingHelp: 'Možda je obrisana ili preimenovana. Razvrstavanje navodi svaku kategoriju koju knjige vode.',
  },
}

export const words = language === 'hr' ? hr : en

/** A VAT treatment as the categories editor names it, or as stored for one it does not know. */
export function vatTreatmentLabel(treatment: string): string {
  return Object.entries(words.categories.vatTreatments).find(([value]) => value === treatment)?.[1] ?? treatment
}
