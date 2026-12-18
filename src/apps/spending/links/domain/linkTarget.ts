import { daysBetween } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { absAccountMoney } from '../../../../shared/money/accountMoney'
import type { AccountMoney } from '../../../../shared/money/accountMoney'
import { EURO } from '../../../../shared/money/currencyCode'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import type { Money } from '../../../../shared/money/money'
import { NO_RATES, eurosOfAccountMoney } from '../../../../shared/money/rateBook'
import type { Account } from '../../workbook/domain/account'
import type { Category } from '../../workbook/domain/category'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { rowLinkText } from '../../workbook/domain/rowLink'
import type { RowLink } from '../../workbook/domain/rowLink'
import { holdsLink } from '../../workbook/domain/rowItems'
import { fold, normaliseIban } from '../../../../shared/text/fold'
import type { Transaction } from '../../workbook/domain/transaction'
import type { TransactionItem } from '../../workbook/domain/transactionItem'

/** A bank loan's instalment in Loans that a row can pay, or its interim interest: when it falls due and what of it you pay. */
export interface InstalmentTarget {
  readonly kind: 'instalment'
  /** The interest charged before the first instalment, which is all interest. */
  readonly interim: boolean
  readonly link: RowLink
  readonly loanName: string
  /** The bank the loan is from, which may be blank. */
  readonly lender: string
  /** Its number in the plan counting from 1, null for interim interest. */
  readonly number: number | null
  /** How many instalments the plan has. */
  readonly count: number
  readonly due: CivilDate
  readonly youPay: Money
  readonly interest: Money
  readonly principal: Money
}

/** Which way money owed between you and someone else runs. */
export type LoanDirection = 'you-owe' | 'owed-to-you'

/** Money owed between you and someone else in Loans, which older rows name as a whole. */
export interface InformalLoanTarget {
  readonly kind: 'informal-loan'
  readonly link: RowLink
  readonly name: string
  readonly counterparty: string
  readonly direction: LoanDirection
}

/** What happened on an informal loan, as Loans names it. */
export type MovementKind = 'borrowed' | 'borrowed-in-kind' | 'repaid' | 'repaid-in-kind' | 'forgiven'

/** A movement one side paid with something of the other's rather than money. */
export type InKindMovement = Extract<MovementKind, 'borrowed-in-kind' | 'repaid-in-kind'>

/** One dated change to what an informal loan owes in Loans, which a row can be. */
export interface MovementTarget {
  readonly kind: 'movement'
  readonly link: RowLink
  /** The informal loan's own link, which a movement added from a row names. */
  readonly loan: RowLink
  readonly loanName: string
  readonly counterparty: string
  readonly direction: LoanDirection
  readonly day: CivilDate
  readonly movement: MovementKind
  /** Above zero. */
  readonly amount: Money
}

/** Principal paid back early on a bank loan in Loans, which a row can be. */
export interface ExtraPaymentTarget {
  readonly kind: 'extra-payment'
  readonly link: RowLink
  readonly loanName: string
  readonly day: CivilDate
  readonly amount: Money
}

/** What an extra payment a row adds in Loans does to the rest of its loan: ends it sooner, or keeps the term with a lower instalment. */
export type ExtraPaymentEffect = 'shorter-term' | 'lower-instalment'

/** What money in a payment from or to your company is: salary, rent, a profit payout, an owner loan, a cost paid back, a travel allowance, other tax-free pay or other money. */
export type CompanyMoney = 'salary' | 'rent' | 'profit-payout' | 'owner-loan' | 'cost-refund' | 'travel-allowance' | 'tax-free-pay' | 'other'

/** One kind of money in a payment with your company. Above zero. */
export interface CompanyMoneyPart {
  readonly kind: CompanyMoney
  readonly amount: Money
}

/** A bank row between your company and you in Company, which a row on your own account can be. */
export interface OwnerPaymentTarget {
  readonly kind: 'owner-payment'
  readonly link: RowLink
  readonly day: CivilDate
  /** Above zero, whichever way the money went. */
  readonly amount: Money
  /** Money from the company to you, or from you to the company. */
  readonly direction: 'to-owner' | 'from-owner'
  /** Your IBAN the company paid to or was paid from. */
  readonly ownerIban: string
  /** One part per kind, larger first, which add up to the amount. */
  readonly parts: readonly CompanyMoneyPart[]
}

/** A cost you paid privately for your company, kept in Company as an owner advance, which a row of money out can be. */
export interface OwnerAdvanceTarget {
  readonly kind: 'owner-advance'
  readonly link: RowLink
  readonly day: CivilDate
  /** Above zero. */
  readonly amount: Money
  readonly description: string
  /** The name of the company's category it counts in. */
  readonly categoryName: string
}

/** Money you paid into a broker's account in Investments, or took out of it, which a row can be. */
export interface CashMovementTarget {
  readonly kind: 'cash-movement'
  readonly link: RowLink
  /** The broker's account, as Investments names it. */
  readonly accountName: string
  readonly day: CivilDate
  readonly movement: 'deposit' | 'withdrawal'
  /** Above zero, in euros at the movement's own rate. The movement gives its direction. */
  readonly amount: Money
}

/** What an asset in Assets is: a flat or house, a car, or anything else. */
export type AssetKind = 'home' | 'car' | 'other'

/** What a row's money is for an asset: its purchase, a cost of owning it, or income it earned. */
export const ASSET_USES = ['bought', 'cost', 'income'] as const

export type AssetUse = (typeof ASSET_USES)[number]

/** Something you own in Assets, which a row can be the purchase of, a cost of or income from. */
export interface AssetTarget {
  readonly kind: 'asset'
  readonly link: RowLink
  readonly name: string
  readonly assetKind: AssetKind
  readonly bought: CivilDate | null
  /**
   * What the row's money is for it, as the picker or the chat offers it. Absent on the asset as Assets publishes it and as a
   * rule names it, where the row's category tells: Bought assets for its purchase, any other for a cost or income.
   */
  readonly use?: AssetUse
  /** For a cost or income, the category a part waiting for one goes under as it links. */
  readonly category?: RecordId
  /** For a cost or income on an entry with parts, the parts that link, all of them when absent. */
  readonly parts?: readonly RecordId[]
}

/**
 * What a row's money is for the asset its parts link to: its purchase when the picker or the chat said so or the parts are filed
 * under Bought assets, else a cost for money out and income for money in.
 */
export function assetUseOf(target: AssetTarget, row: Pick<Transaction, 'amount'>, bought: boolean): AssetUse {
  if (target.use !== undefined) return target.use
  return bought ? 'bought' : row.amount < 0 ? 'cost' : 'income'
}

/** Whether any of the parts is filed under Bought assets. */
export function filedAsBought(items: readonly Pick<TransactionItem, 'category'>[], categories: readonly Pick<Category, 'id' | 'kind'>[]): boolean {
  const bought = new Set(categories.filter((category) => category.kind === 'asset').map((category) => category.id))
  return items.some((item) => item.category !== null && bought.has(item.category))
}

/** The kinds of money from your company that are an employee's pay. A trip's allowances and other tax-free pay are paid for work as salary is. */
const PAY: ReadonlySet<CompanyMoney> = new Set(['salary', 'travel-allowance', 'tax-free-pay'])

/**
 * Whether money linked to a record of a company app is an employee's pay, which stays on this device while Anonymise is on: a
 * payment with a part of pay, or any payment while the company's books cannot be read to tell. A link to a row it no longer has is not.
 */
export function isPayLink(read: LinkState<LinkTarget>): boolean {
  if (read.state === 'there') return read.target.kind === 'owner-payment' && read.target.parts.some((part) => PAY.has(part.kind))
  return read.state !== 'gone'
}

/** A record in another app that a row can be. */
export type LinkTarget = InstalmentTarget | InformalLoanTarget | MovementTarget | ExtraPaymentTarget | CompanyTarget | CashMovementTarget | AssetTarget

/** A record in a company app that a row can be: a payment between the company and you, or a cost you paid for it. */
export type CompanyTarget = OwnerPaymentTarget | OwnerAdvanceTarget

/** Which kind of app a link names: Loans with its loans, a company app with its money with the owner, Investments with its brokers' accounts, or Assets with what you own. Its words for a link it cannot show depend on it. */
export type TargetSource = 'loans' | 'company' | 'investments' | 'assets'

/** An app's targets, a wait while its file opens, a failure, or null while the app is not set up on this device. */
export type AppTargets<Target> = readonly Target[] | 'opening' | 'failed' | null

/** One app's targets under the app's id, as a row's link names it. */
export interface TargetsOfApp<Target> {
  readonly app: string
  readonly targets: AppTargets<Target>
}

/** The targets of the app among every app's. An app that publishes none has no targets, so a link to it reads as gone. */
export function targetsIn<Target>(apps: readonly TargetsOfApp<Target>[], app: string): AppTargets<Target> {
  return apps.find((entry) => entry.app === app)?.targets ?? []
}

/** What a row's link reads as: the record it names, or why that record cannot be shown. A row whose target is not there counts by its category as any row does. */
export type LinkState<Target> =
  { readonly state: 'there'; readonly target: Target } | { readonly state: 'opening' } | { readonly state: 'failed' } | { readonly state: 'not-set-up' } | { readonly state: 'gone' }

/** The record a link names among the targets its app publishes, each naming itself, or why it is not there. A link no target names reads as gone. */
export function linkStateOf<Target extends { readonly link: RowLink }>(link: RowLink, targets: AppTargets<Target>): LinkState<Target> {
  if (targets === null) return { state: 'not-set-up' }
  if (targets === 'opening' || targets === 'failed') return { state: targets }
  const target = targets.find((candidate) => sameRecord(candidate.link, link))
  return target === undefined ? { state: 'gone' } : { state: 'there', target }
}

/** A bank loan whose instalments a row can pay, named as a rule whose rows pay it names it. */
export interface PaidLoan {
  /** The link of its instalments with no due date. */
  readonly link: RowLink
  readonly loanName: string
}

/** The loan an instalment's link names, the same for every instalment of the loan. */
export function loanLinkOf(link: RowLink): RowLink {
  return { ...link, due: null }
}

/** Each bank loan the targets have instalments of, in the order the targets name them first. */
export function paidLoansIn(targets: readonly LinkTarget[]): readonly PaidLoan[] {
  const loans: PaidLoan[] = []
  for (const target of targets) {
    if (target.kind !== 'instalment' || loans.some((loan) => sameRecord(loan.link, loanLinkOf(target.link)))) continue
    loans.push({ link: loanLinkOf(target.link), loanName: target.loanName })
  }
  return loans
}

/** Whether two links name the same record. */
export function sameRecord(one: RowLink, other: RowLink): boolean {
  return one.app === other.app && one.kind === other.kind && one.key === other.key && one.due === other.due
}

/**
 * The movement kinds money in or out of your account can be on a loan running that way. Money you lent or paid for the
 * borrower goes out, and money repaid to you comes in. Money you borrowed comes in, and what you repay or pay for the lender
 * goes out. What the other person paid for something of yours moves none of your accounts, so only an entry someone else paid
 * for you is it, of the kind `paidForYouKind` gives.
 */
export function movementKindsFor(amount: AccountMoney, direction: LoanDirection): readonly MovementKind[] {
  const out = amount < 0
  if (direction === 'owed-to-you') return out ? ['borrowed', 'borrowed-in-kind'] : ['repaid']
  return out ? ['repaid', 'repaid-in-kind'] : ['borrowed']
}

/**
 * The movement an entry someone else paid for you is on the loan with that person: repaid in kind when they owe you, since
 * their paying lowers their debt, and borrowed in kind when you owe them, since it raises yours.
 */
export function paidForYouKind(direction: LoanDirection): InKindMovement {
  return direction === 'owed-to-you' ? 'repaid-in-kind' : 'borrowed-in-kind'
}

/** The movement on its loan that an entry someone else paid for you is: on the entry's day, of the kind `paidForYouKind` gives, for all of its euros. */
export interface PaidForYouMovement {
  readonly day: CivilDate
  readonly kind: MovementKind
  /** Above zero. */
  readonly amount: Money
}

/** The movement the entry someone else paid for you is on a loan running that way. Such an entry is in euros, which need no rate. */
export function paidForYouMovement(row: Pick<Transaction, 'date' | 'amount'>, direction: LoanDirection): PaidForYouMovement {
  const amount = eurosOfAccountMoney(absAccountMoney(row.amount), EURO, row.date, NO_RATES)
  if (amount === null) throw new RangeError('Euros take no rate.')
  return { day: row.date, kind: paidForYouKind(direction), amount }
}

/** Instalments fall due a month apart, so half a month either side of an entry's day finds the one it pays. Movements and extra payments are looked for as far. */
const NEAR_DAYS = 15

/** How many days money takes at most between a bank and a broker, either way. */
export const CASH_MOVEMENT_DAYS = 7

/**
 * Whether the row can be the deposit or the withdrawal by its way and day: money out paying a deposit made from the row's day
 * to 7 days after, or money in from a withdrawal made from 7 days before the row's day to that day, since the money leaves
 * first and arrives within the week.
 */
export function movedInTime(row: Pick<Transaction, 'date' | 'amount'>, target: CashMovementTarget): boolean {
  const days = daysBetween(row.date, target.day)
  if (target.movement === 'deposit') return row.amount < 0 && days >= 0 && days <= CASH_MOVEMENT_DAYS
  return row.amount > 0 && days <= 0 && days >= -CASH_MOVEMENT_DAYS
}

/**
 * Whether Spending may add the entry to Company as a cost you paid for it: money out of a euro account, as Company keeps its
 * books in euros, whose parts link to nothing yet.
 */
export function mayAddToCompany(row: Pick<Transaction, 'amount'>, currency: CurrencyCode, items: readonly Pick<TransactionItem, 'link'>[]): boolean {
  return row.amount < 0 && currency === EURO && !holdsLink(items)
}

/**
 * The category of Company a cost you add from an entry starts with: that of Company's newest cost you paid, or else the one
 * whose name the entry's payee holds, or none. The person can still pick another.
 */
export function startingCostCategory<Cost extends { readonly name: string }>(
  costs: readonly Cost[],
  advances: readonly Pick<OwnerAdvanceTarget, 'day' | 'categoryName'>[],
  payee: string,
): Cost | null {
  // Company publishes its categories to Spending by name alone, so a name is all there is to match by.
  const newest = [...advances].sort((earlier, later) => later.day.localeCompare(earlier.day))[0]
  const lastUsed = newest === undefined ? undefined : costs.find((cost) => cost.name === newest.categoryName)
  if (lastUsed !== undefined) return lastUsed
  const paidTo = fold(payee)
  return costs.find((cost) => fold(cost.name) !== '' && paidTo.includes(fold(cost.name))) ?? null
}

/** The targets within half a month of the day, nearest first. */
function nearest<Target>(targets: readonly Target[], day: CivilDate, dayOf: (target: Target) => CivilDate): readonly Target[] {
  return targets
    .map((target) => ({ target, away: Math.abs(daysBetween(day, dayOf(target))) }))
    .filter(({ away }) => away <= NEAR_DAYS)
    .sort((one, other) => one.away - other.away)
    .map(({ target }) => target)
}

/** Whether the row on the account can be the payment between your company and you: money the way the payment went, on a euro account whose IBAN the payment names. */
export function maybeCompanyPayment(row: Pick<Transaction, 'amount'>, account: Pick<Account, 'currency' | 'iban'>, target: OwnerPaymentTarget): boolean {
  const iban = normaliseIban(account.iban)
  return account.currency === EURO && iban !== '' && iban === target.ownerIban && (target.direction === 'to-owner' ? row.amount > 0 : row.amount < 0)
}

/**
 * Whether the entry on the account may be the record, however far their days are apart: money out for an instalment or a cost
 * you paid for your company, money out of a euro account for an extra payment, a movement its money can be as `movementKindsFor`
 * has it, a payment `maybeCompanyPayment` lets it be, a deposit or withdrawal `movedInTime` lets it be, and an asset by a use its
 * money can have. No new link names an informal loan as a whole. An entry on no account, which someone else paid for you, may be
 * only the movement of the kind `paidForYouKind` gives.
 */
export function mayLinkTo(row: Pick<Transaction, 'date' | 'amount'>, account: Pick<Account, 'currency' | 'iban'> | null, target: LinkTarget): boolean {
  const out = row.amount < 0
  if (account === null) return out && target.kind === 'movement' && target.movement === paidForYouKind(target.direction)
  switch (target.kind) {
    case 'instalment':
    case 'owner-advance':
      return out
    case 'extra-payment':
      return out && account.currency === EURO
    case 'movement':
      return movementKindsFor(row.amount, target.direction).includes(target.movement)
    case 'owner-payment':
      return maybeCompanyPayment(row, account, target)
    case 'cash-movement':
      return movedInTime(row, target)
    case 'asset':
      return target.use === undefined || (target.use === 'income') !== out
    case 'informal-loan':
      return false
  }
}

/**
 * The records `mayLinkTo` lets an entry be linked to, each kind nearest its day first within half a month: the instalments, the
 * movements, the extra payments, the payments between your company and you, the costs you paid for your company, then the
 * deposits and withdrawals. Last come the assets by name, whatever their day: for money out each as its purchase and as a cost
 * of it, and for money in as income from it.
 */
export function targetsFor<Target extends LinkTarget>(row: Pick<Transaction, 'date' | 'amount'>, account: Pick<Account, 'currency' | 'iban'> | null, targets: readonly Target[]): readonly Target[] {
  const allowed = targets.filter((target) => mayLinkTo(row, account, target))
  const nearestOf = (kind: LinkTarget['kind']): readonly Target[] =>
    nearest(
      allowed.filter((target) => target.kind === kind),
      row.date,
      (target) => (target.kind === 'instalment' ? target.due : target.kind === 'informal-loan' || target.kind === 'asset' ? row.date : target.day),
    )
  return [
    ...nearestOf('instalment'),
    ...nearestOf('movement'),
    ...nearestOf('extra-payment'),
    ...nearestOf('owner-payment'),
    ...nearestOf('owner-advance'),
    ...nearestOf('cash-movement'),
    ...assetUses(allowed, row.amount < 0),
  ]
}

/** The assets among the targets by name, each with the uses money out or money in can have for it. */
function assetUses<Target extends LinkTarget>(targets: readonly Target[], out: boolean): readonly Target[] {
  const uses: readonly AssetUse[] = out ? ['bought', 'cost'] : ['income']
  return targets
    .filter((target) => target.kind === 'asset')
    .sort((one, other) => (one.kind === 'asset' && other.kind === 'asset' ? one.name.localeCompare(other.name) : 0))
    .flatMap((target) => uses.map((use): Target => ({ ...target, use })))
}

/** A key that tells a target apart in a picker, where an asset comes once for each use. */
export function choiceKeyOf(target: LinkTarget): string {
  return target.kind === 'asset' && target.use !== undefined ? `${rowLinkText(target.link)}#${target.use}` : rowLinkText(target.link)
}
