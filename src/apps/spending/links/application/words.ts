import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { capitalised } from '../../../../shared/text/capitalised'
import { language } from '../../../../shared/text/language'
import { listInWords } from '../../../../shared/text/listInWords'
import type { Translation } from '../../../../shared/text/translation'
import type { PartNotes } from '../domain/instalmentParts'
import type { AssetUse, CompanyMoney, InstalmentTarget, LinkState, LinkTarget, MovementKind, OwnerPaymentTarget, TargetSource } from '../domain/linkTarget'

// Croatian names the app Krediti, plural, so it takes plural verbs. A rate is rata, and an informal loan pozajmica.
// Company is Tvrtka, singular and feminine.

export const en = {
  /** The words a split gives its parts. */
  notes: { interest: 'Interest', difference: 'Difference from the plan' } satisfies PartNotes,
  instalment: (loan: string, number: number, count: number, due: CivilDate) => `${loan}, instalment ${number} of ${count}, due ${dayLabel(due)}`,
  interim: (loan: string, due: CivilDate) => `${loan}, interim interest due ${dayLabel(due)}`,
  choice: (loan: string, due: CivilDate) => `${loan}, ${dayLabel(due)}`,
  informalLoan: (name: string) => `${name}, informal loan`,
  movement: (loan: string, kind: string, day: CivilDate) => `${loan}, ${kind} ${dayLabel(day)}`,
  extraPayment: (loan: string, day: CivilDate) => `${loan}, extra payment ${dayLabel(day)}`,
  /** What happened on an informal loan, as Loans names it, inside a sentence. */
  movementKinds: { borrowed: 'borrowed', 'borrowed-in-kind': 'borrowed in kind', repaid: 'repaid', 'repaid-in-kind': 'repaid in kind', forgiven: 'forgiven' } satisfies Record<MovementKind, string>,
  gone: 'No longer in Loans',
  opening: 'Linked to Loans, which is still opening',
  failed: 'Linked to Loans, which did not open',
  notSetUp: 'Linked to Loans, which is not set up on this device',
  /** A payment between your company and you in Company, as a link names it. */
  company: {
    kinds: {
      salary: 'salary',
      rent: 'rent',
      'profit-payout': 'profit payout',
      'owner-loan': 'owner loan',
      'cost-refund': 'costs paid back',
      'travel-allowance': 'travel allowances',
      'tax-free-pay': 'tax-free pay',
      other: 'other money',
    } satisfies Record<CompanyMoney, string>,
    toYou: (what: string, day: CivilDate) => `${capitalised(what)} from Company, paid ${dayLabel(day)}`,
    fromYou: (what: string, day: CivilDate) => `${capitalised(what)} to Company, paid ${dayLabel(day)}`,
    /** A cost you paid for your company, kept in Company as an owner advance, by what it was and its day. */
    advance: (description: string, day: CivilDate) => `${description === '' ? 'A cost' : description} you paid for Company, ${dayLabel(day)}`,
    gone: 'No longer in Company',
    opening: 'Linked to Company, which is still opening',
    failed: 'Linked to Company, which did not open',
    notSetUp: 'Linked to Company, which is not set up on this device or keeps no owner pay',
  },
  /** A deposit into a broker's account in Investments or a withdrawal from it, as a link names it. */
  investments: {
    deposit: (account: string, day: CivilDate) => `Deposit to ${account}, ${dayLabel(day)}`,
    withdrawal: (account: string, day: CivilDate) => `Withdrawal from ${account}, ${dayLabel(day)}`,
    gone: 'No longer in Investments',
    opening: 'Linked to Investments, which is still opening',
    failed: 'Linked to Investments, which did not open',
    notSetUp: 'Linked to Investments, which is not set up on this device',
  },
  /** Something you own in Assets, as a link names it by what the row's money is for it. */
  assets: {
    uses: {
      bought: (asset: string) => `Bought: ${asset}`,
      cost: (asset: string) => `Cost of: ${asset}`,
      income: (asset: string) => `Income from: ${asset}`,
    } satisfies Record<AssetUse, (asset: string) => string>,
    gone: 'No longer in Assets',
    opening: 'Linked to Assets, which is still opening',
    failed: 'Linked to Assets, which did not open',
    notSetUp: 'Linked to Assets, which is not set up on this device',
  },
}

export const hr: Translation<typeof en> = {
  notes: { interest: 'Kamate', difference: 'Razlika prema planu' },
  instalment: (loan, number, count, due) => `${loan}, ${number}. rata od ${count}, s dospijećem ${dayLabel(due)}`,
  interim: (loan, due) => `${loan}, interkalarna kamata s dospijećem ${dayLabel(due)}`,
  choice: (loan, due) => `${loan}, ${dayLabel(due)}`,
  informalLoan: (name) => `${name}, pozajmica`,
  movement: (loan, kind, day) => `${loan}, ${kind} ${dayLabel(day)}`,
  extraPayment: (loan, day) => `${loan}, prijevremena otplata ${dayLabel(day)}`,
  movementKinds: { borrowed: 'posuđeno', 'borrowed-in-kind': 'posuđeno u naravi', repaid: 'vraćeno', 'repaid-in-kind': 'vraćeno u naravi', forgiven: 'oprošteno' },
  gone: 'Više nije u Kreditima',
  opening: 'Povezano s Kreditima, koji se još otvaraju',
  failed: 'Povezano s Kreditima, koji se nisu otvorili',
  notSetUp: 'Povezano s Kreditima, koji na ovom uređaju nisu postavljeni',
  company: {
    kinds: {
      salary: 'plaća',
      rent: 'najamnina',
      'profit-payout': 'isplata dobiti',
      'owner-loan': 'pozajmica vlasnika',
      'cost-refund': 'vraćeni troškovi',
      'travel-allowance': 'putni dodaci',
      'tax-free-pay': 'neoporezivi primici',
      other: 'ostali novac',
    },
    toYou: (what, day) => `${capitalised(what)} iz Tvrtke, isplaćeno ${dayLabel(day)}`,
    fromYou: (what, day) => `${capitalised(what)} Tvrtki, uplaćeno ${dayLabel(day)}`,
    advance: (description, day) => `${description === '' ? 'Trošak' : description} koji ste platili za Tvrtku, ${dayLabel(day)}`,
    gone: 'Više nije u Tvrtki',
    opening: 'Povezano s Tvrtkom, koja se još otvara',
    failed: 'Povezano s Tvrtkom, koja se nije otvorila',
    notSetUp: 'Povezano s Tvrtkom, koja na ovom uređaju nije postavljena ili ne vodi plaću vlasnika',
  },
  investments: {
    deposit: (account, day) => `Uplata na račun ${account}, ${dayLabel(day)}`,
    withdrawal: (account, day) => `Isplata s računa ${account}, ${dayLabel(day)}`,
    gone: 'Više nije u Ulaganjima',
    opening: 'Povezano s Ulaganjima, koja se još otvaraju',
    failed: 'Povezano s Ulaganjima, koja se nisu otvorila',
    notSetUp: 'Povezano s Ulaganjima, koja na ovom uređaju nisu postavljena',
  },
  assets: {
    uses: {
      bought: (asset) => `Kupnja: ${asset}`,
      cost: (asset) => `Trošak: ${asset}`,
      income: (asset) => `Prihod: ${asset}`,
    },
    gone: 'Više nije u Imovini',
    opening: 'Povezano s Imovinom, koja se još otvara',
    failed: 'Povezano s Imovinom, koja se nije otvorila',
    notSetUp: 'Povezano s Imovinom, koja na ovom uređaju nije postavljena',
  },
}

export const words = language === 'hr' ? hr : en

/** A record as the Link to Loans picker lists it: an instalment by its loan and due date, which tell two instalments apart on a phone, a movement or an extra payment by its loan, what happened and its day. */
export function choiceText(target: LinkTarget): string {
  switch (target.kind) {
    case 'instalment':
      return words.choice(target.loanName, target.due)
    case 'informal-loan':
      return words.informalLoan(target.name)
    case 'movement':
      return words.movement(target.loanName, words.movementKinds[target.movement], target.day)
    case 'extra-payment':
      return words.extraPayment(target.loanName, target.day)
    case 'owner-payment':
      return companyPaymentText(target)
    case 'owner-advance':
      return words.company.advance(target.description, target.day)
    case 'cash-movement':
      return (target.movement === 'deposit' ? words.investments.deposit : words.investments.withdrawal)(target.accountName, target.day)
    case 'asset':
      return words.assets.uses[target.use ?? 'cost'](target.name)
  }
}

/** A payment with your company by what its money is and its day, such as "Salary from Company, paid 10 Nov". */
function companyPaymentText(target: OwnerPaymentTarget): string {
  const what = listInWords([...new Set(target.parts.map((part) => words.company.kinds[part.kind]))])
  return (target.direction === 'to-owner' ? words.company.toYou : words.company.fromYou)(what, target.day)
}

/** An instalment by its loan, its number in the plan and its due date, or interim interest by its loan and due date. */
export function instalmentText(target: InstalmentTarget): string {
  return target.number === null ? words.interim(target.loanName, target.due) : words.instalment(target.loanName, target.number, target.count, target.due)
}

/** The record a link names in words: an instalment by its number in the plan, any other as the picker lists it. */
export function targetText(target: LinkTarget): string {
  return target.kind === 'instalment' ? instalmentText(target) : choiceText(target)
}

/** What a row's link reads as: the record it names, or why that record is not shown, in the words of the kind of app it names. */
export function linkText(read: LinkState<LinkTarget>, source: TargetSource): string {
  if (read.state === 'there') return targetText(read.target)
  const said = source === 'company' ? words.company : source === 'investments' ? words.investments : source === 'assets' ? words.assets : words
  return { opening: said.opening, failed: said.failed, 'not-set-up': said.notSetUp, gone: said.gone }[read.state]
}
