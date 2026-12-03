import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { dayLabel, daySpanInText } from '../../../../../../shared/calendar/dayLabel'
import type { MonthKey } from '../../../../../../shared/calendar/monthKey'
import { monthLabel } from '../../../../../../shared/calendar/monthLabel'
import { plainAmount } from '../../../../../../shared/money/money'
import type { Money } from '../../../../../../shared/money/money'
import { formatMoney } from '../../../../../../shared/money/moneyFormat'
import { capitalised } from '../../../../../../shared/text/capitalised'
import { withFullStop } from '../../../../../../shared/text/withFullStop'
import { language } from '../../../../../../shared/text/language'
import type { Translation } from '../../../../../../shared/text/translation'
import { monthCase } from '../../../../../../shared/calendar/monthCase'

// Croatian addresses the reader as vi, written lowercase inside a sentence. Buttons take the short imperative: Spremi, Poništi, Obriši.
// A pay mix is scenarij, the director floor najniža plaća direktora, a tax-free item neoporezivi primitak and pillar II II. mirovinski stup.
// A director basis and a tax-free item keep their names as the scenarios tab stores them, such as board-only and occasional-gift.

export const en = {
  /** A scenario row as a guard, a dialog and a chat card name it, such as "the salary of €3,000.00 from 1 Jul 2027". */
  component: {
    days: (from: CivilDate | null, to: CivilDate | null) => {
      if (from !== null && to !== null) return ` ${daySpanInText({ from, to })}`
      return `${from === null ? '' : ` from ${dayLabel(from)}`}${to === null ? '' : ` to ${dayLabel(to)}`}`
    },
    floorSalary: (days: string) => `the floor salary${days}`,
    salary: (amount: Money, days: string) => `the salary of ${formatMoney(amount)}${days}`,
    basis: (basis: string, days: string) => `the ${basis} director basis${days}`,
    rent: (amount: Money, days: string) => `the rent of ${formatMoney(amount)}${days}`,
    largestDividend: 'the largest dividend',
    dividend: (amount: Money) => `the dividend of ${formatMoney(amount)}`,
    item: (item: string, days: string) => `${item}${days}`,
  },
  /** What stops a scenario from being worked out. */
  guards: {
    sameDay: (first: string, second: string, kind: 'salary_gross' | 'director_basis' | 'rent_monthly', day: CivilDate) =>
      `${capitalised(first)} and ${second} both ${kind === 'salary_gross' ? 'set the salary' : kind === 'director_basis' ? 'set the director basis' : 'set the rent'} on ${dayLabel(day)}.`,
    twoSalaries: (first: string, second: string, month: MonthKey) =>
      `${capitalised(first)} and ${second} both pay a salary in ${monthLabel(month)}. A salary can change only from the first of a month.`,
    dividends: (count: number) => `The scenario sets ${count} dividends. A scenario pays one, out of the year's profit.`,
    employeeWithoutSalary: (basis: string, day: CivilDate) =>
      `${capitalised(basis)} makes the director an employee on ${dayLabel(day)}, a day no salary row covers. Add the salary, or end the row earlier.`,
    basisWithSalary: (basis: string, day: CivilDate, salary: string) => `${capitalised(basis)} holds on ${dayLabel(day)}, a day ${salary} pays. A director paid a salary is insured as an employee.`,
    notListed: (year: number) => `is not a tax-free payment the ruleset lists for ${year}`,
    noYearlyCap: "has no yearly cap to check a year's amount against",
    item: (item: string, why: string, yearly: readonly string[]) => `The item ${item} ${why}. Use one with a yearly cap: ${yearly.join(', ')}.`,
    noSalaryMonth: (item: string, month: MonthKey) => `The item ${item} is paid in ${monthLabel(month)}, a month with no salary. A tax-free payment goes only to an employee.`,
  },
  /** The labels of a scenario's figures, which the build-ups name. */
  outcome: {
    rentPaid: 'Rent paid to you',
    rentTax: 'Rent tax',
    rentAfterTax: 'Rent after the rent tax',
    inMonth: (label: string, month: string) => `${label}, ${month}`,
    grossTwo: 'Gross II, the salary and health on top',
    taxFree: 'Tax-free items within their caps',
    netSalary: 'Net salary',
    deductible: 'Owner pay the corporate tax allows',
    expensesWithPay: 'PD line 2, expenses with this owner pay',
    taxWithoutPay: 'Corporate tax with no owner pay deducted',
    taxSaved: 'Corporate tax the deductible owner pay saves',
    profitAfterTax: 'Profit after tax',
    noSettlement: 'No annual settlement, as no salary is paid',
    ownContributions: 'Contributions you pay yourself as a board member only',
    netToYou: 'Net to you',
    companyCost: 'Total cost to the company',
    pillarOne: 'Pension pillar I, your pension rights',
    pillarTwo: 'Pension pillar II, your own savings',
    health: 'Health insurance',
    onSalary: 'On the salary',
    incomeTaxWithheld: 'Income tax withheld in the months',
    noAnnualSettlement: 'No annual settlement',
    refunded: 'Annual settlement, refunded to you',
    extraTax: 'Annual settlement, extra tax to pay',
    noYouthRelief: 'No youth relief without a salary',
    stateTake: 'Taken by the state, pillar II apart',
    kept: 'Kept in the company',
    perHundred: (hundred: Money) => `Net to you of each ${plainAmount(hundred)} of profit before owner pay`,
    cashAfter: "Cash after the year's owner pay, corporate tax and the dividend paid in cash",
    distributable: 'Distributable profit',
    netAssetsBefore: 'Net assets at the year end, before the payout',
    maxPayout: 'The most the year can pay out with the share capital still covered',
    aboveCapital: 'Net assets above the share capital',
    noDividend: 'No dividend',
    maxDividend: "Dividend of the year's profit after tax, as far as the payout limit allows",
    dividend: 'Dividend',
    dividendTax: (rate: string) => `Dividend tax at ${rate}, withheld at payout`,
    dividendNet: 'Dividend after its tax',
    setOff: 'Of it, set off against what you owe the company',
    cashOut: 'Dividend paid in cash, its tax included',
    netAssetsAfter: 'Net assets after the payout',
  },
  pay: {
    overCap: (item: string) => `${item} over its cap`,
    overCaps: 'Over the tax-free caps, taxed as salary',
    directorFloor: 'Director floor for a full month',
    rent: (month: string) => `Rent, ${month}`,
    rentFor: (days: number, daysInMonth: number, month: string) => `Rent for ${days} of ${daysInMonth} days, ${month}`,
    rentTax: (month: string, rate: string, flat: string) => `Rent tax, ${month}: ${rate} of the rent less ${flat} flat expenses`,
    boardBase: (month: string) => `Board member base, ${month}`,
    boardBaseFor: (days: number, inMonth: number, month: string) => `Board member base for ${days} of ${inMonth} days, ${month}`,
    at: (label: string, rate: string, month: string) => `${label} at ${rate}, ${month}`,
    pillarOne: 'Pension pillar I',
    pillarTwo: 'Pension pillar II',
    health: 'Health insurance',
    paidYourself: 'Paid yourself as a board member only',
    paidPersonally: 'Contributions paid personally',
  },
  /** The routes of the next 100.00 of company money. */
  marginal: {
    company: 'Company money before corporate tax',
    taxFree: 'A tax-free item within its cap',
    flatExpenses: (rate: string) => `Flat expenses at ${rate}, untaxed`,
    rentBase: 'Taxed part of the rent',
    rentTax: (rate: string) => `Rent tax at ${rate}`,
    rent: 'Rent for business space, after the rent tax',
    gross: (rate: string) => `Gross salary, with health at ${rate} on top`,
    pillarOne: (rate: string) => `Pension pillar I at ${rate}`,
    pillarTwo: (rate: string) => `Pension pillar II at ${rate}, your own savings`,
    income: 'Income after pension contributions',
    incomeTax: (rate: string) => `Income tax at ${rate}`,
    salary: 'Salary above the director floor, at the lower rate',
    youthRelief: (share: string) => `Youth relief of ${share}, back in the annual settlement`,
    salaryWithRelief: 'Salary above the floor, with the youth relief',
    salaryHigher: 'Salary with a monthly taxable base above the bracket threshold, at the higher rate',
  },
  /** What the scenarios start from, out of the forecast of a year. */
  company: {
    ownerPayIn: (year: number) => `Owner pay in the ${year} forecast`,
    expensesWithoutPay: 'PD line 2, expenses without owner pay',
    profitBeforePay: (year: number) => `Profit before owner pay, ${year} forecast`,
    cashBeforePay: (year: number) => `Cash at the end of ${year} with December settled, before owner pay and the year's corporate tax`,
    retained: (year: number) => `Retained earnings of earlier years not yet paid out in ${year}`,
  },
  /** The name of a year that follows one scenario and then another. */
  switched: (first: string, second: string) => `${first}, then ${second}`,
  /** What the screens call a starting scenario while it keeps the label Kuna wrote. */
  starting: {
    floorAllYear: 'Floor salary all year',
    floorAndTaxFree: 'Floor salary and tax-free items',
    floorTaxFreeAndRent: 'Floor salary, tax-free items and rent',
    floorThenBoard: 'Floor salary, then board member only',
    floorThenElsewhere: 'Floor salary, then a job elsewhere',
  },
}

export const hr: Translation<typeof en> = {
  component: {
    days: (from, to) => {
      if (from !== null && to !== null) return ` ${daySpanInText({ from, to })}`
      return `${from === null ? '' : ` od ${dayLabel(from)}`}${to === null ? '' : ` do ${dayLabel(to)}`}`
    },
    floorSalary: (days) => `najniža plaća${days}`,
    salary: (amount, days) => `plaća od ${formatMoney(amount)}${days}`,
    basis: (basis, days) => `osnova direktora ${basis}${days}`,
    rent: (amount, days) => `najam od ${formatMoney(amount)}${days}`,
    largestDividend: 'najveća dividenda',
    dividend: (amount) => `dividenda od ${formatMoney(amount)}`,
    item: (item, days) => `${item}${days}`,
  },
  guards: {
    sameDay: (first, second, kind, day) =>
      `${capitalised(first)} i ${second} postavljaju ${kind === 'salary_gross' ? 'plaću' : kind === 'director_basis' ? 'osnovu direktora' : 'najam'} na isti dan, ${dayLabel(day)}`,
    twoSalaries: (first, second, month) =>
      `${capitalised(first)} i ${second} obje isplaćuju plaću u ${withFullStop(monthCase(monthLabel(month), 'locative'))} Plaća se može promijeniti samo od prvog dana u mjesecu.`,
    dividends: (count) => `Scenarij postavlja dividende: ${count}. Scenarij isplaćuje jednu, iz dobiti godine.`,
    employeeWithoutSalary: (basis, day) =>
      `${capitalised(basis)} direktora čini zaposlenikom na dan ${dayLabel(day)}, a taj dan ne pokriva nijedan redak plaće. Dodajte plaću ili ranije završite redak.`,
    basisWithSalary: (basis, day, salary) => `${capitalised(basis)} vrijedi na dan ${dayLabel(day)}, a tog dana isplaćuje se ${salary}. Direktor kojem se isplaćuje plaća osiguran je kao zaposlenik.`,
    notListed: (year) => `nije neoporeziva isplata koju propisi navode za ${year}.`,
    noYearlyCap: 'nema godišnji najviši iznos prema kojem bi se provjerio iznos za godinu',
    item: (item, why, yearly) => `Primitak ${item} ${why}. Upotrijebite neki s godišnjim najvišim iznosom: ${yearly.join(', ')}.`,
    noSalaryMonth: (item, month) => `Primitak ${item} isplaćuje se u ${monthCase(monthLabel(month), 'locative')}, u kojem nema plaće. Neoporeziva isplata ide samo zaposleniku.`,
  },
  outcome: {
    rentPaid: 'Najam isplaćen vama',
    rentTax: 'Porez na najam',
    rentAfterTax: 'Najam nakon poreza na najam',
    inMonth: (label, month) => `${label}, ${month}`,
    grossTwo: 'Bruto II, plaća i zdravstveno povrh nje',
    taxFree: 'Neoporezivi primici unutar najviših iznosa',
    netSalary: 'Neto plaća',
    deductible: 'Isplate vlasniku koje porez na dobit priznaje',
    expensesWithPay: 'Redak 2 obrasca PD, rashodi s ovim isplatama vlasniku',
    taxWithoutPay: 'Porez na dobit bez odbitka isplata vlasniku',
    taxSaved: 'Porez na dobit koji uštede porezno priznate isplate vlasniku',
    profitAfterTax: 'Dobit nakon oporezivanja',
    noSettlement: 'Nema godišnjeg obračuna jer se ne isplaćuje plaća',
    ownContributions: 'Doprinosi koje plaćate sami kao član uprave koji nije zaposlen',
    netToYou: 'Neto vama',
    companyCost: 'Ukupni trošak tvrtke',
    pillarOne: 'I. mirovinski stup, vaša mirovinska prava',
    pillarTwo: 'II. mirovinski stup, vaša štednja',
    health: 'Zdravstveno osiguranje',
    onSalary: 'Na plaću',
    incomeTaxWithheld: 'Porez na dohodak obustavljen kroz mjesece',
    noAnnualSettlement: 'Nema godišnjeg obračuna',
    refunded: 'Godišnji obračun, povrat vama',
    extraTax: 'Godišnji obračun, doplata poreza',
    noYouthRelief: 'Nema olakšice za mlade bez plaće',
    stateTake: 'Uzima država, bez II. stupa',
    kept: 'Ostaje u tvrtki',
    perHundred: (hundred) => `Neto vama od svakih ${formatMoney(hundred)} dobiti prije isplata vlasniku`,
    cashAfter: 'Novac nakon isplata vlasniku za godinu, poreza na dobit i dividende isplaćene u novcu',
    distributable: 'Dobit za isplatu',
    netAssetsBefore: 'Neto imovina na kraju godine, prije isplate',
    maxPayout: 'Najviše što godina može isplatiti da temeljni kapital ostane pokriven',
    aboveCapital: 'Neto imovina iznad temeljnog kapitala',
    noDividend: 'Nema dividende',
    maxDividend: 'Dividenda iz dobiti nakon oporezivanja za godinu, koliko dopušta granica isplate',
    dividend: 'Dividenda',
    dividendTax: (rate) => `Porez na dividendu po stopi ${rate}, obustavljen pri isplati`,
    dividendNet: 'Dividenda nakon poreza',
    setOff: 'Od toga prebijeno s onim što dugujete tvrtki',
    cashOut: 'Dividenda isplaćena u novcu, s porezom',
    netAssetsAfter: 'Neto imovina nakon isplate',
  },
  pay: {
    overCap: (item) => `${item} iznad najvišeg iznosa`,
    overCaps: 'Iznad neoporezivih iznosa, oporezuje se kao plaća',
    directorFloor: 'Najniža plaća direktora za puni mjesec',
    rent: (month) => `Najam, ${month}`,
    rentFor: (days, daysInMonth, month) => `Najam za ${days} od ${daysInMonth} dana, ${month}`,
    rentTax: (month, rate, flat) => `Porez na najam, ${month}: ${rate} najamnine umanjene za ${flat} paušalnih izdataka`,
    boardBase: (month) => `Osnovica člana uprave, ${month}`,
    boardBaseFor: (days, inMonth, month) => `Osnovica člana uprave za ${days} od ${inMonth} dana, ${month}`,
    at: (label, rate, month) => `${label} po stopi ${rate}, ${month}`,
    pillarOne: 'I. mirovinski stup',
    pillarTwo: 'II. mirovinski stup',
    health: 'Zdravstveno osiguranje',
    paidYourself: 'Plaćate sami kao član uprave koji nije zaposlen',
    paidPersonally: 'Doprinosi plaćeni osobno',
  },
  marginal: {
    company: 'Novac tvrtke prije poreza na dobit',
    taxFree: 'Neoporezivi primitak unutar najvišeg iznosa',
    flatExpenses: (rate) => `Paušalni izdaci od ${rate}, neoporezivo`,
    rentBase: 'Oporezivi dio najma',
    rentTax: (rate) => `Porez na najam po stopi ${rate}`,
    rent: 'Najam poslovnog prostora, nakon poreza na najam',
    gross: (rate) => `Bruto plaća, sa zdravstvenim od ${rate} povrh nje`,
    pillarOne: (rate) => `I. mirovinski stup po stopi ${rate}`,
    pillarTwo: (rate) => `II. mirovinski stup po stopi ${rate}, vaša štednja`,
    income: 'Dohodak nakon mirovinskih doprinosa',
    incomeTax: (rate) => `Porez na dohodak po stopi ${rate}`,
    salary: 'Plaća iznad najniže plaće direktora, po nižoj stopi',
    youthRelief: (share) => `Olakšica za mlade od ${share}, vraća se kroz godišnji obračun`,
    salaryWithRelief: 'Plaća iznad najniže, s olakšicom za mlade',
    salaryHigher: 'Plaća s mjesečnom poreznom osnovicom iznad praga razreda, po višoj stopi',
  },
  company: {
    ownerPayIn: (year) => `Isplate vlasniku u prognozi za ${year}.`,
    expensesWithoutPay: 'Redak 2 obrasca PD, rashodi bez isplata vlasniku',
    profitBeforePay: (year) => `Dobit prije isplata vlasniku, prognoza za ${year}.`,
    cashBeforePay: (year) => `Novac na kraju ${year}. s podmirenim prosincem, prije isplata vlasniku i poreza na dobit za godinu`,
    retained: (year) => `Zadržana dobit ranijih godina koja do ${year}. nije isplaćena`,
  },
  switched: (first, second) => `${first}, a zatim ${second}`,
  starting: {
    floorAllYear: 'Najniža plaća cijelu godinu',
    floorAndTaxFree: 'Najniža plaća i neoporezivi primici',
    floorTaxFreeAndRent: 'Najniža plaća, neoporezivi primici i najam',
    floorThenBoard: 'Najniža plaća, zatim član uprave bez zaposlenja',
    floorThenElsewhere: 'Najniža plaća, zatim zaposlenje drugdje',
  },
}

export const words = language === 'hr' ? hr : en
