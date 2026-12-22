import type { ChangeFaults, CostFaults } from '../domain/changeTexts'
import type { OfferFaults } from '../domain/offerTexts'
import { loanTermsErrors, words as bankWords } from '../../bankLoans/presentation/words'
import { MOST_INSTALMENTS } from '../../workbook/domain/bankLoanReading'
import { words as loansWords } from '../../words'
import { civilDate } from '../../../../shared/calendar/civilDate'
import { language } from '../../../../shared/text/language'
import type { EnglishForms, Translation } from '../../../../shared/text/translation'
import { withFullStop } from '../../../../shared/text/withFullStop'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A bank loan is kredit. Scenarios sets offers of both
// repayment types side by side, so its instalment is rata (1 rata, 2 rate, 5 rata), on an offer's page too. An offer's edit page takes the
// words of its repayment type.
// An extra payment is prijevremena otplata, a scenario scenarij and a move to another bank prelazak u drugu banku.
// A name the reader typed cannot be inflected, so it stands in „…” quotes.
// A Croatian day or month, such as 20. 3. 2029. or ožujak 2048., ends with its own full stop, so a sentence that ends on one adds none.

type ChangeKind = 'extra-payment' | 'regular-extra-payment' | 'rate-change' | 'move' | 'term-change'

export const en = {
  title: 'Scenarios',
  description: 'Weigh new loans and offers side by side. Try changes to a loan you have on its own page.',
  newScenario: 'New scenario',
  picker: {
    offers: (most: number) => `Offers to compare, up to ${most}`,
    against: 'Compare against',
    full: (most: number) => `${most} are picked. Unpick one to pick another.`,
  },
  summary: {
    rate: (rate: string, type: string) => `${rate} ${type}`,
    offer: (principal: string, count: number): EnglishForms => ({ one: `${principal} over 1 instalment`, other: `${principal} over ${count} instalments` }),
    upfront: (amount: string) => `${amount} up front`,
    monthly: (amount: string) => `${amount} a month`,
    yearly: (amount: string) => `${amount} a year`,
    extra: (amount: string, day: string, effect: string) => `Extra ${amount} on ${day}, ${effect}.`,
    regular: (amount: string, every: string, day: string, effect: string) => `Extra ${amount} ${every} from ${day}, ${effect}.`,
    regularUntil: (amount: string, every: string, days: string, effect: string) => `Extra ${amount} ${every} ${days}, ${effect}.`,
    every: { month: 'every month', year: 'every year' },
    rateChange: (rate: string, day: string) => `The rate is ${rate} from ${day}.`,
    move: (lender: string, day: string, rate: string, count: number): EnglishForms => ({
      one: `${lender === '' ? 'A new loan' : `A new loan from ${lender}`} pays this one off on ${day}: ${rate} over 1 instalment`,
      other: `${lender === '' ? 'A new loan' : `A new loan from ${lender}`} pays this one off on ${day}: ${rate} over ${count} instalments`,
    }),
    moveCosts: (costs: string) => `, costs ${costs}`,
    paidBackBy: (day: string) => ` Its costs are paid back by ${day}.`,
    neverPaidBack: ' Its costs are never paid back.',
    termChange: (span: string, day: string) => `${span} left from ${day}.`,
    noChanges: 'No changes yet.',
  },
  lines: {
    instalment: 'Monthly instalment',
    payoff: 'Paid off',
    interest: 'Interest',
    extra: 'Extra you put in',
    costs: 'Costs',
    subsidyPays: 'Subsidy pays',
    total: 'You pay in all',
    eks: "Kuna's EKS estimate",
    bankEks: 'EKS the bank printed',
    leftOver: 'Ahead by the earliest payoff',
  },
  /** Under the monthly instalment, where it changes: the last one. */
  lastInstalment: (amount: string) => `last ${amount}`,
  captions: {
    estimateAfter: (day: string) => `an estimate from ${day}`,
    total: 'principal, interest, extra and costs, less the subsidy',
    eks: 'every payment and cost, the subsidy left out',
    leftOver: (day: string, rate: string) => `by ${day}, with what the money not paid would earn at ${rate}`,
  },
  /** Under a subsidy line's figure, when the scenario means paying the subsidy back. */
  paidBack: 'then paid back',
  /** How many percentage points higher or lower one rate is than another, such as "0.12 points higher". */
  points: (points: string, higher: boolean): EnglishForms => ({ one: `${points} point ${higher ? 'higher' : 'lower'}`, other: `${points} points ${higher ? 'higher' : 'lower'}` }),
  /** How much sooner or later a scenario is paid off, such as "2 y 7 m sooner". */
  span: { years: (count: number) => `${count} y`, months: (count: number) => `${count} m`, sooner: (span: string) => `${span} sooner`, later: (span: string) => `${span} later` },
  refusals: {
    notADueDate: (day: string, loan: string) => `${day} is not a due date of ${loan}.`,
    rateSharesDay: (day: string) => `Two rate changes start on ${day}.`,
    termSharesDay: (day: string) => `Two term changes start on ${day}.`,
    termPastEnd: (day: string, loan: string) => `The term from ${day} runs past the last instalment of ${loan}.`,
    noFirstRate: (day: string) => `No rate starts at the first instalment on ${day}.`,
    moveNotBeforePayoff: (day: string) => `The loan is paid off by ${day}, so it cannot move then.`,
    twoMoves: 'A scenario moves to another bank once at most.',
  },
  charts: {
    owed: 'Owed over time',
    owedSubtitle: 'From the payout to each payoff, at each month end.',
    interest: 'Interest over the loan',
    interestSubtitle: 'The interest you pay, added up month by month.',
    variableFrom: (day: string) => `Variable from ${day}, so every line after it is an estimate.`,
    flat: 'A line goes flat once its loan is paid off.',
    /** The entries are whole sentences, one per scenario. */
    owedDescription: (entries: string) => `What each scenario owes at each month end. ${entries}`,
    owedEntry: (letter: string, name: string, payoff: string) => `${letter}, ${name}, is paid off in ${payoff}.`,
    interestDescription: (entries: string) => `The interest you pay over the loan, added up month by month. ${entries}`,
    interestEntry: (letter: string, name: string, total: string) => `${letter}, ${name}, comes to ${total}.`,
  },
  table: {
    title: 'Side by side',
    subtitle: (letter: string) => `Over the whole loan. A tick marks the best of a line that has a better way. The figure under each is the difference to ${letter}.`,
    label: 'Offers side by side',
    baseNote: 'The base',
    best: 'the best',
    lineHeading: 'Line',
    termsDiffer: 'The offers run for different numbers of instalments, so interest and the total get no tick: a shorter loan always pays less interest. Fill in what your savings earn to weigh them.',
    savings: 'What your savings earn, %',
    savingsHelp: 'A yearly rate, such as 2.5. A line then counts what money you do not pay in would earn.',
    savingsPlaceholder: '2.5',
    subsidyTitle: (letters: string): EnglishForms => ({ one: `${letters} means paying the subsidy back`, other: `${letters} mean paying the subsidy back` }),
    subsidy: (day: string, paid: string) =>
      `The contract asks for it back after a repayment during the subsidy or in the two years after it, up to ${day}. Up to the repayment the subsidy has paid at most ${paid}, the most it could ask back. Kuna does not know the amount, so You pay in all leaves it out.`,
    /** Letters in a list, such as "B, C and D". */
    letters: (first: string, last: string) => `${first} and ${last}`,
    refusedTitle: (letter: string, name: string) => `Kuna cannot work out ${letter}, ${name}`,
  },
  list: {
    title: 'Your offers',
    subtitle: 'Every offer you keep. None of them counts as a loan.',
    notCompared: 'Not compared',
    lessInterest: (amount: string) => `${amount} less interest`,
    moreInterest: (amount: string) => `${amount} more interest`,
    sameInterest: 'the same interest',
    copyName: (name: string) => `Copy of ${name}`,
    copied: 'Scenario copied',
    deleted: 'Scenario deleted',
    notCopied: 'Not copied',
  },
  empty: {
    title: 'No offers yet',
    description: 'Type in a loan you are weighing, with its amount, rate and term, and compare it with others.',
  },
  editor: {
    addTitle: 'Add a scenario',
    editTitle: 'Edit scenario',
    description: 'A loan you are weighing. Nothing is saved until you save.',
    rate: 'Yearly rate, %',
    years: 'Years',
    months: 'Months',
    termError: 'From 1 month to 50 years, the months from 0 to 11',
    more: 'More terms',
    moreHelp: 'Nothing here changes a figure until you fill it in.',
    moreWrong: 'A field here is not filled in right.',
    name: 'Name, optional',
    payout: 'Paid out on',
    payoutHelp: 'Today unless you change it.',
    firstInstalmentHelp: 'Left blank, a month after the payout.',
    fixedFor: 'Fixed for, years',
    fixedForHelp: 'Blank keeps it fixed to the end.',
    fixedForError: 'Whole years shorter than the term',
    thenVariable: 'Then variable, %',
    changes: 'Extra payments and later changes',
    eksFlag: "EKS differs from the bank's",
    kinds: {
      'extra-payment': 'Extra payment',
      'regular-extra-payment': 'Regular extra payment',
      'rate-change': 'Rate change',
      move: 'Move to another bank',
      'term-change': 'Term change',
    } satisfies Record<ChangeKind, string>,
    remove: (kind: string) => `Remove ${kind.toLowerCase()}`,
    unfinished: 'Not finished yet',
    amount: 'Amount',
    paidOn: 'Paid on',
    every: 'Every',
    month: 'Month',
    year: 'Year',
    until: 'Until',
    untilHelp: 'Left blank, it runs until the loan is paid off.',
    untilError: 'On or after the first payment',
    effect: 'After each payment',
    rateType: 'Rate',
    plusPoints: (count: number): EnglishForms => ({ one: '+1 point', other: `+${count} points` }),
    rateHint: 'The law caps a variable rate on a housing loan in euros at each reset.',
    lender: 'New bank',
    lenderPlaceholder: 'The bank',
    upfront: 'One-off costs',
    monthly: 'Costs each month',
    yearly: 'Costs each year',
    costsHelp: 'Such as the processing fee, the valuation and insurance.',
    costError: 'An amount of zero or more with at most two decimals',
    chooseDue: 'Choose a due date',
    searchDue: 'Search due dates',
    dueError: 'Choose a due date',
    bankEks: 'EKS the bank printed, %',
    bankEksHelp: 'Left blank, Kuna shows its own estimate alone.',
    outcome: 'This offer',
    asYouType: 'Worked out as you type.',
    refused: 'Kuna cannot work this one out',
    noPlan: 'Fill in the amount, the rate and the term to see what it comes to.',
    /** The name an offer saved without one gets, such as "€100,000.00 at 4% over 10 y". */
    autoName: (amount: string, rate: string, span: string) => `${amount} at ${rate} over ${span}`,
    headline: (amount: string, month: string) => `${amount} a month, paid off ${month}`,
    headlineFalling: (first: string, last: string, month: string) => `${first} falling to ${last}, paid off ${month}`,
    headlineRising: (first: string, last: string, month: string) => `${first} rising to ${last}, paid off ${month}`,
    delete: 'Delete scenario',
    added: 'Scenario added',
    saved: 'Scenario saved',
  },
  page: {
    title: 'Scenario',
    allScenarios: 'All scenarios',
    missing: 'This offer is not in the Loans file. It may have been deleted.',
    edit: 'Edit',
    copy: 'Copy',
    offer: 'The offer',
    term: 'Term',
    instalments: (count: number): EnglishForms => ({ one: '1 instalment', other: `${count} instalments` }),
    firstInstalment: 'First instalment',
    effects: { 'shorter-term': { label: 'Shorter term' }, 'lower-instalment': { label: 'Lower instalment' } },
    figures: 'What it comes to',
    figuresSubtitle: 'Over the whole loan.',
    changes: 'Rates and changes',
    changesSubtitle: 'Each rate from its first due date, and every extra payment or change, in the order they come.',
    against: 'Against your other offers',
    againstSubtitle: 'A tick marks the best of a line that has a better way. The figure under each is the difference to this offer.',
    leftOut: (count: number): EnglishForms => ({ one: '1 more offer is on Scenarios.', other: `${count} more offers are on Scenarios.` }),
  },
}

export const hr: Translation<typeof en> = {
  title: 'Scenariji',
  description: 'Usporedite nove kredite i ponude jednu uz drugu. Promjene kredita koji imate isprobajte na njegovoj stranici.',
  newScenario: 'Novi scenarij',
  picker: {
    offers: (most) => `Ponude za usporedbu, najviše ${most}`,
    against: 'Usporedi s',
    full: (most) => `Odabrano ih je ${most}. Uklonite jedan da biste odabrali drugi.`,
  },
  summary: {
    rate: (rate, type) => `${rate} ${type}`,
    offer: (principal, count) => ({ one: `${principal} u ${count} rati`, few: `${principal} u ${count} rate`, other: `${principal} u ${count} rata` }),
    upfront: (amount) => `${amount} jednokratno`,
    monthly: (amount) => `${amount} mjesečno`,
    yearly: (amount) => `${amount} godišnje`,
    extra: (amount, day, effect) => `Prijevremena otplata ${amount} ${day}, ${effect}.`,
    regular: (amount, every, day, effect) => `Prijevremena otplata ${amount} ${every} od ${day}, ${effect}.`,
    regularUntil: (amount, every, days, effect) => `Prijevremena otplata ${amount} ${every} ${days}, ${effect}.`,
    every: { month: 'svaki mjesec', year: 'svake godine' },
    rateChange: (rate, day) => `Kamatna stopa od ${day} je ${rate}.`,
    move: (lender, day, rate, count) => {
      const who = lender === '' ? 'Novi kredit' : `Novi kredit banke „${lender}”`
      return {
        one: `${who} otplaćuje ovaj ${day}: ${rate} u ${count} rati`,
        few: `${who} otplaćuje ovaj ${day}: ${rate} u ${count} rate`,
        other: `${who} otplaćuje ovaj ${day}: ${rate} u ${count} rata`,
      }
    },
    moveCosts: (costs) => `, troškovi ${costs}`,
    paidBackBy: (day) => ` Troškovi se vrate do ${day}`,
    neverPaidBack: ' Troškovi se nikad ne vrate.',
    termChange: (span, day) => `Od ${day} još ${withFullStop(span)}`,
    noChanges: 'Još nema promjena.',
  },
  lines: {
    instalment: 'Mjesečna rata',
    payoff: 'Otplaćen',
    interest: 'Kamata',
    extra: 'Vaše prijevremene otplate',
    costs: 'Troškovi',
    subsidyPays: 'Subvencija plaća',
    total: 'Ukupno plaćate',
    eks: 'Kunina procjena EKS‑a',
    bankEks: 'EKS koji je banka navela',
    leftOver: 'Prednost do najranije otplate',
  },
  lastInstalment: (amount) => `posljednja ${amount}`,
  captions: {
    estimateAfter: (day) => `procjena od ${day}`,
    total: 'glavnica, kamata, prijevremene otplate i troškovi, umanjeno za subvenciju',
    eks: 'sve rate i troškovi, bez subvencije',
    leftOver: (day, rate) => `do ${day}, s onim što bi neuplaćeni novac zaradio uz ${rate}`,
  },
  paidBack: 'zatim se vraća',
  points: (points, higher) => {
    const than = higher ? 'više' : 'manje'
    return { one: `${points} postotni bod ${than}`, few: `${points} postotna boda ${than}`, other: `${points} postotnih bodova ${than}` }
  },
  span: { years: (count) => `${count} g.`, months: (count) => `${count} mj.`, sooner: (span) => `${span} ranije`, later: (span) => `${span} kasnije` },
  refusals: {
    notADueDate: (day, loan) => `${day} nije dospijeće kredita „${loan}”.`,
    rateSharesDay: (day) => `Dvije promjene kamatne stope počinju ${day}`,
    termSharesDay: (day) => `Dvije promjene roka otplate počinju ${day}`,
    termPastEnd: (day, loan) => `Rok otplate od ${day} traje dulje od posljednje rate kredita „${loan}”.`,
    noFirstRate: (day) => `Nijedna kamatna stopa ne počinje s prvom ratom ${day}`,
    moveNotBeforePayoff: (day) => `Kredit je otplaćen do ${day}, pa tada ne može prijeći u drugu banku.`,
    twoMoves: 'Scenarij prelazi u drugu banku najviše jednom.',
  },
  charts: {
    owed: 'Dug kroz vrijeme',
    owedSubtitle: 'Od isplate do svake otplate, na kraju svakog mjeseca.',
    interest: 'Kamata kroz kredit',
    interestSubtitle: 'Kamata koju plaćate, zbrojena iz mjeseca u mjesec.',
    variableFrom: (day) => `Promjenjiva od ${day}, pa je svaka linija nakon toga procjena.`,
    flat: 'Linija se izravna kad je kredit otplaćen.',
    owedDescription: (entries) => `Dug svakog scenarija na kraju svakog mjeseca. ${entries}`,
    owedEntry: (letter, name, payoff) => `${letter} (${name}), kraj otplate: ${payoff}`,
    interestDescription: (entries) => `Kamata koju plaćate kroz cijeli kredit, zbrojena iz mjeseca u mjesec. ${entries}`,
    interestEntry: (letter, name, total) => `${letter} (${name}): ${total}.`,
  },
  table: {
    title: 'Usporedno',
    subtitle: (letter) => `Kroz cijeli kredit. Kvačica označava najbolji iznos retka koji ima bolji smjer. Iznos ispod svakog razlika je u odnosu na ${letter}.`,
    label: 'Ponude usporedno',
    baseNote: 'Polazni',
    best: 'najbolji',
    lineHeading: 'Redak',
    termsDiffer: 'Ponude imaju različit broj rata, pa kamata i ukupan iznos nemaju kvačicu: kraći kredit uvijek plaća manje kamate. Upišite prinos svoje štednje da ih odvagnete.',
    savings: 'Prinos vaše štednje, %',
    savingsHelp: 'Godišnja stopa, na primjer 2,5. Jedan redak tada računa što bi zaradio novac koji ne uplatite.',
    savingsPlaceholder: '2,5',
    subsidyTitle: (letters) => ({ one: `${letters} znači povrat subvencije`, few: `${letters} znače povrat subvencije`, other: `${letters} znače povrat subvencije` }),
    subsidy: (day, paid) =>
      `Ugovor traži povrat nakon prijevremene otplate tijekom subvencije ili u dvije godine nakon nje, do ${day} Do prijevremene otplate subvencija plati najviše ${paid}, što je najviše što se može tražiti natrag. Kuna ne zna iznos, pa ga Ukupno plaćate ne uključuje.`,
    letters: (first, last) => `${first} i ${last}`,
    refusedTitle: (letter, name) => `Kuna ne može izračunati ${letter} (${name})`,
  },
  list: {
    title: 'Vaše ponude',
    subtitle: 'Sve ponude koje čuvate. Nijedna se ne računa kao kredit.',
    notCompared: 'Nije u usporedbi',
    lessInterest: (amount) => `${amount} manje kamate`,
    moreInterest: (amount) => `${amount} više kamate`,
    sameInterest: 'ista kamata',
    copyName: (name) => `${name} (kopija)`,
    copied: 'Scenarij je kopiran',
    deleted: 'Scenarij je obrisan',
    notCopied: 'Nije kopirano',
  },
  empty: {
    title: 'Još nema ponuda',
    description: 'Upišite kredit koji razmatrate, s iznosom, kamatnom stopom i rokom otplate, i usporedite ga s drugima.',
  },
  editor: {
    addTitle: 'Dodaj scenarij',
    editTitle: 'Uredi scenarij',
    description: 'Kredit koji razmatrate. Ništa se ne sprema dok ne spremite.',
    rate: 'Godišnja kamatna stopa, %',
    years: 'Godine',
    months: 'Mjeseci',
    termError: 'Od 1 mjeseca do 50 godina, mjeseci od 0 do 11',
    more: 'Više uvjeta',
    moreHelp: 'Ništa ovdje ne mijenja izračun dok ga ne ispunite.',
    moreWrong: 'Jedno polje ovdje nije dobro ispunjeno.',
    name: 'Naziv, nije obavezan',
    payout: 'Datum isplate',
    payoutHelp: 'Danas, osim ako ga promijenite.',
    firstInstalmentHelp: 'Ako ostane prazno, mjesec dana nakon isplate.',
    fixedFor: 'Fiksna, godina',
    fixedForHelp: 'Prazno znači fiksna do kraja.',
    fixedForError: 'Cijele godine, kraće od roka otplate',
    thenVariable: 'Zatim promjenjiva, %',
    changes: 'Prijevremene otplate i kasnije promjene',
    eksFlag: 'EKS se razlikuje od bankina',
    kinds: {
      'extra-payment': 'Prijevremena otplata',
      'regular-extra-payment': 'Redovita prijevremena otplata',
      'rate-change': 'Promjena kamatne stope',
      move: 'Prelazak u drugu banku',
      'term-change': 'Promjena roka',
    },
    remove: (kind) => `Ukloni: ${kind.toLowerCase()}`,
    unfinished: 'Još nije dovršeno',
    amount: 'Iznos',
    paidOn: 'Datum otplate',
    every: 'Učestalost',
    month: 'Mjesečno',
    year: 'Godišnje',
    until: 'Do',
    untilHelp: 'Ako ostane prazno, traje do otplate kredita.',
    untilError: 'Na dan prve otplate ili kasnije',
    effect: 'Nakon svake otplate',
    rateType: 'Kamatna stopa',
    plusPoints: (count) => ({ one: `+${count} postotni bod`, few: `+${count} postotna boda`, other: `+${count} postotnih bodova` }),
    rateHint: 'Zakon ograničava promjenjivu kamatnu stopu stambenog kredita u eurima pri svakoj promjeni.',
    lender: 'Nova banka',
    lenderPlaceholder: 'Banka',
    upfront: 'Jednokratni troškovi',
    monthly: 'Mjesečni troškovi',
    yearly: 'Godišnji troškovi',
    costsHelp: 'Na primjer naknada za obradu, procjena nekretnine i osiguranje.',
    costError: 'Iznos od nule naviše s najviše dvije decimale',
    chooseDue: 'Odaberi dospijeće',
    searchDue: 'Pretraži dospijeća',
    dueError: 'Odaberi dospijeće',
    bankEks: 'EKS koji je banka navela, %',
    bankEksHelp: 'Ako ostane prazno, Kuna prikazuje samo svoju procjenu.',
    outcome: 'Ova ponuda',
    asYouType: 'Izračunava se dok upisujete.',
    refused: 'Kuna ovo ne može izračunati',
    noPlan: 'Upišite iznos, kamatnu stopu i rok otplate da vidite koliko iznosi.',
    autoName: (amount, rate, span) => `${amount} uz ${rate} na ${span}`,
    headline: (amount, month) => `${amount} mjesečno, otplaćen ${month}`,
    headlineFalling: (first, last, month) => `${first} pa sve manje do ${last}, otplaćen ${month}`,
    headlineRising: (first, last, month) => `${first} pa sve više do ${last}, otplaćen ${month}`,
    delete: 'Obriši scenarij',
    added: 'Scenarij je dodan',
    saved: 'Scenarij je spremljen',
  },
  page: {
    title: 'Scenarij',
    allScenarios: 'Svi scenariji',
    missing: 'Ove ponude nema u datoteci kredita. Možda je obrisana.',
    edit: 'Uredi',
    copy: 'Kopiraj',
    offer: 'Ponuda',
    term: 'Rok otplate',
    instalments: (count) => ({ one: `${count} rata`, few: `${count} rate`, other: `${count} rata` }),
    firstInstalment: 'Prva rata',
    effects: { 'shorter-term': { label: 'Kraći rok otplate' }, 'lower-instalment': { label: 'Niža rata' } },
    figures: 'Koliko iznosi',
    figuresSubtitle: 'Kroz cijeli kredit.',
    changes: 'Kamatne stope i promjene',
    changesSubtitle: 'Svaka kamatna stopa od svojeg prvog dospijeća te svaka prijevremena otplata ili promjena, redom kojim dolaze.',
    against: 'U usporedbi s drugim ponudama',
    againstSubtitle: 'Kvačica označava najbolji iznos retka koji ima bolji smjer. Iznos ispod svakog razlika je u odnosu na ovu ponudu.',
    leftOut: (count) => ({ one: `Još ${count} ponuda je na Scenarijima.`, few: `Još ${count} ponude su na Scenarijima.`, other: `Još ${count} ponuda je na Scenarijima.` }),
  },
}

export const words = language === 'hr' ? hr : en

/** The sentence under each cost field that is wrong, or null. */
export function costErrors(faults: CostFaults): Readonly<Record<keyof CostFaults, string | null>> {
  const text = (wrong: boolean): string | null => (wrong ? words.editor.costError : null)
  return { upfront: text(faults.upfront), monthly: text(faults.monthly), yearly: text(faults.yearly) }
}

type ChangeField = Exclude<keyof ChangeFaults, 'costs'>

/** The sentence under each field of a change that is wrong, or null, for the fields its kind shows. */
export type ChangeErrors = Readonly<Partial<Record<ChangeField | keyof CostFaults, string | null>>>

const EXAMPLE_DAY = civilDate(2027, 3, 1)

const CHANGE_FAULTS: Readonly<Record<NonNullable<ChangeFaults[ChangeField]>, () => string>> = {
  'no-amount': () => loansWords.form.anAmount,
  'no-date': () => loansWords.form.aDate(EXAMPLE_DAY),
  'before-payout': () => bankWords.extraDialog.afterPayout,
  'no-due': () => words.editor.dueError,
  'before-start': () => words.editor.untilError,
  'no-rate': () => bankWords.rateFields.rateError,
  'no-count': () => bankWords.loanForm.instalmentsError,
  'too-many': () => bankWords.loanForm.tooMany(MOST_INSTALMENTS),
}

/** What a change's block says under each of its fields. */
export function changeErrors(faults: ChangeFaults): ChangeErrors {
  const { costs, ...fields } = faults
  return {
    ...Object.fromEntries(Object.entries(fields).map(([field, fault]) => [field, fault === null || fault === undefined ? null : CHANGE_FAULTS[fault]()])),
    ...(costs === undefined ? {} : costErrors(costs)),
  }
}

/** The sentence under each field of an offer that is wrong, or null. */
export type OfferErrors = Readonly<Record<keyof OfferFaults, string | null>>

/** What the offer's fields say under each that is wrong. */
export function offerErrors(faults: OfferFaults): OfferErrors {
  const rateError = (fault: 'no-rate' | null): string | null => (fault === null ? null : bankWords.rateFields.rateError)
  return {
    ...loanTermsErrors(faults),
    rate: rateError(faults.rate),
    term: faults.term === null ? null : words.editor.termError,
    fixedYears: faults.fixedYears === null ? null : words.editor.fixedForError,
    thenVariable: rateError(faults.thenVariable),
    bankEks: rateError(faults.bankEks),
  }
}
