import { OWNER_SHARE_ROLES } from '../../../../owner-share/domain/ownerShare'
import { RECEIVABLE_ROLES } from '../../../../receivables/domain/invoiceMatching'
import { classOf } from '../../../../categories/domain/categoryClasses'
import type { DefinedBucket } from '../../../../workbook/domain/bucket'
import { missingCategoryDismissed, newerClassDismissed } from '../../../../workbook/domain/dismissals'
import type { Dismissal } from '../../../../workbook/domain/dismissals'
import type { MissingStartingCategory, StartingCategory } from '../../../../workbook/domain/packPart'
import type { CivilDate } from '../../../../../../shared/calendar/civilDate'
import { inTryingOrder } from '../../../../../../shared/categorising/domain/ruleOrder'
import type { Rule } from '../../../../rules/domain/rule'
import { startingRules } from './startingRules'
import type { VatTreatment } from '../../../../workbook/domain/vatTreatment'
import { PACK_ROLES } from '../../domain/packRoles'
import { CATEGORY_CLASSES } from './taxClassOf'

interface Family {
  readonly family: string
  readonly bucket: DefinedBucket
  readonly colour: string
  /**
   * Each with its class first and its modifiers after it, its VAT treatment, none when left out, and the roles older
   * books gave it where new books give others.
   */
  readonly categories: readonly (readonly [slug: string, roles: readonly string[], vat?: VatTreatment, earlierRoles?: readonly string[]])[]
}

const FAMILIES: readonly Family[] = [
  {
    family: 'income',
    bucket: 'income',
    colour: '#d7f0e5',
    categories: [
      ['revenue', [PACK_ROLES.revenue]],
      ['grant-income', [PACK_ROLES.grant]],
      ['client-refund', [RECEIVABLE_ROLES.clientRefund]],
      ['other-income', [PACK_ROLES.otherIncome]],
      ['interest-income', [PACK_ROLES.interestIncome], 'none', [PACK_ROLES.otherIncome]],
    ],
  },
  {
    family: 'operating',
    bucket: 'operating',
    colour: '#dce9f9',
    categories: [
      ['software-subscriptions', [PACK_ROLES.deductibleCost], 'reverse-charge'],
      ['equipment', [PACK_ROLES.capitalPurchase], 'deductible-25'],
      ['contractors', [PACK_ROLES.deductibleCost], 'deductible-25'],
      ['accounting-and-legal', [PACK_ROLES.deductibleCost, PACK_ROLES.watched], 'deductible-25'],
      ['office-rent', [PACK_ROLES.deductibleCost, PACK_ROLES.arrears], 'deductible-25'],
      ['office-supplies', [PACK_ROLES.deductibleCost], 'deductible-25'],
      ['telecom', [PACK_ROLES.deductibleCost], 'deductible-25'],
      ['travel', [PACK_ROLES.deductibleCost, PACK_ROLES.otherCostsLine], 'none', [PACK_ROLES.deductibleCost]],
      ['representation', [PACK_ROLES.representation], 'representation'],
      ['car-costs', [PACK_ROLES.personalTransport], 'car-50'],
      ['car-insurance-interest-tax-and-fees', [PACK_ROLES.vehicleInsuranceInterestTaxAndFees]],
      ['insurance', [PACK_ROLES.deductibleCost, PACK_ROLES.prepaidAnnual, PACK_ROLES.otherCostsLine], 'none', [PACK_ROLES.deductibleCost, PACK_ROLES.prepaidAnnual]],
      ['training', [PACK_ROLES.deductibleCost, PACK_ROLES.otherCostsLine], 'deductible-25', [PACK_ROLES.deductibleCost]],
      ['marketing', [PACK_ROLES.deductibleCost], 'deductible-25'],
      ['bank-fees', [PACK_ROLES.deductibleCost, PACK_ROLES.otherCostsLine], 'none', [PACK_ROLES.deductibleCost]],
      ['fines', [PACK_ROLES.nonDeductible]],
      ['related-party-default-interest', [PACK_ROLES.nonDeductible, PACK_ROLES.financialExpensesLine]],
      ['other-costs', [PACK_ROLES.deductibleCost]],
    ],
  },
  {
    family: 'taxes',
    bucket: 'taxes',
    colour: '#f9dcdc',
    categories: [
      ['vat', [PACK_ROLES.vatSettlement]],
      ['corporate-income-tax', [PACK_ROLES.corporateIncomeTax]],
      ['payroll-contributions', [PACK_ROLES.deductibleCost, PACK_ROLES.ownerPayTax, PACK_ROLES.watched, PACK_ROLES.arrears]],
      ['payroll-tax', [PACK_ROLES.deductibleCost, PACK_ROLES.ownerPayTax, PACK_ROLES.arrears]],
      ['dividend-tax', [PACK_ROLES.profitDistribution, PACK_ROLES.ownerPayTax]],
      ['local-fees', [PACK_ROLES.deductibleCost]],
      ['late-payment-interest', [PACK_ROLES.deductibleCost, PACK_ROLES.financialExpensesLine], 'none', [PACK_ROLES.deductibleCost]],
    ],
  },
  {
    family: 'owner',
    bucket: 'owner-pay',
    colour: '#e4e1f6',
    categories: [
      ['salary-net', [PACK_ROLES.salary, PACK_ROLES.arrears]],
      ['dividend', [PACK_ROLES.profitDistribution]],
      ['rent-owner', [PACK_ROLES.ownerRent, PACK_ROLES.watched, PACK_ROLES.arrears]],
      ['benefits-from-company-costs', [OWNER_SHARE_ROLES.ownerBenefit]],
    ],
  },
  {
    family: 'financing',
    bucket: 'financing',
    colour: '#f6e1ee',
    categories: [
      ['owner-loan-out', [PACK_ROLES.ownerLoanOut]],
      ['owner-loan-repaid', [PACK_ROLES.ownerLoanRepaid]],
      ['loan-received', [PACK_ROLES.outsideProfit]],
      ['loan-repayment', [PACK_ROLES.outsideProfit]],
      ['reimbursement-to-owner', [PACK_ROLES.outsideProfit, PACK_ROLES.reimbursement]],
      ['reimbursement-from-owner', [PACK_ROLES.outsideProfit, PACK_ROLES.reimbursement]],
    ],
  },
  {
    family: 'neutral',
    bucket: 'neutral',
    colour: '#ececec',
    categories: [
      ['internal-transfer', [PACK_ROLES.outsideProfit]],
      ['share-capital', [PACK_ROLES.outsideProfit]],
    ],
  },
]

/** The categories new books of a Croatian d.o.o. start with, each with one tax class. The owner renames, splits and extends them, and picks the VAT rate a supplier charges. */
export const STARTING_CATEGORIES: readonly StartingCategory[] = FAMILIES.flatMap(({ family, bucket, colour, categories }) =>
  categories.map(([slug, roles, vat = 'none']) => ({ slug, family, bucket, colour, roles, vat })),
)

/** What older books gave a starting category that new books give otherwise: the roles they gave it, by the category's short name. */
export const EARLIER_ROLES: ReadonlyMap<string, readonly string[]> = new Map(
  FAMILIES.flatMap(({ categories }) => categories.flatMap(([slug, , , earlier]) => (earlier === undefined ? [] : [[slug, earlier] as const]))),
)

const NEWER_ROLES: ReadonlyMap<string, readonly string[]> = new Map(STARTING_CATEGORIES.map((category) => [category.slug, category.roles]))

/** How new books give a starting category other roles than older books did: another tax class, or roles beside the same class. */
export type StartingChange = { readonly kind: 'class'; readonly from: string; readonly to: string } | { readonly kind: 'roles'; readonly added: readonly string[] }

function changeOf(earlier: readonly string[], newer: readonly string[]): StartingChange | null {
  const from = classOf(earlier, CATEGORY_CLASSES)?.role
  const to = classOf(newer, CATEGORY_CLASSES)?.role
  if (from === undefined || to === undefined) return null
  if (from !== to) return { kind: 'class', from, to }
  const added = newer.filter((role) => !earlier.includes(role))
  return added.length === 0 ? null : { kind: 'roles', added }
}

/**
 * The change for a starting category that still carries what older books gave it, or null, and null too once the person dismissed
 * it: the class older books gave it, or none of the roles new books add beside the same class. The figures count what it carries,
 * so the person makes the change.
 */
export function startingChange(category: { readonly slug: string; readonly roles: readonly string[] }, dismissals: readonly Dismissal[]): StartingChange | null {
  const earlier = EARLIER_ROLES.get(category.slug)
  const newer = NEWER_ROLES.get(category.slug)
  if (earlier === undefined || newer === undefined || newerClassDismissed(dismissals, category.slug)) return null
  const change = changeOf(earlier, newer)
  const carried = classOf(category.roles, CATEGORY_CLASSES)?.role
  if (change === null) return null
  if (change.kind === 'class') return carried === change.from ? change : null
  return carried === classOf(newer, CATEGORY_CLASSES)?.role && change.added.every((role) => !category.roles.includes(role)) ? change : null
}

/**
 * The starting categories the books lack by short name that a starting rule of the day files into, unless the person dismissed
 * the offer, each with those rules that no rule of the books has the id of.
 */
export function missingStartingCategories(
  categories: readonly { readonly slug: string }[],
  rules: readonly Pick<Rule, 'id' | 'order'>[],
  dismissals: readonly Dismissal[],
  on: CivilDate,
): MissingStartingCategory[] {
  const held = new Set(categories.map((category) => category.slug))
  const seeded = startingRules(on)
  const filed = new Set(seeded.map((rule) => rule.category))
  return STARTING_CATEGORIES.filter((category) => filed.has(category.slug) && !held.has(category.slug) && !missingCategoryDismissed(dismissals, category.slug)).map((category) => ({
    category,
    rules: seeded.flatMap((rule, index) => (rule.category !== category.slug || rules.some((book) => sameRuleId(book.id, rule.id)) ? [] : [{ rule, before: startingPlaceOf(seeded, index, rules) }])),
  }))
}

function sameRuleId(one: string, other: string): boolean {
  return one.toLowerCase() === other.toLowerCase()
}

/**
 * The rule of the books a missing starting rule is tried just before, so it keeps its place among the starting rules the books
 * hold: the first later one, else the rule after the last earlier one, else the books' first rule, since new books try their
 * starting rules ahead of the person's own. Null puts it last.
 */
function startingPlaceOf(seeded: readonly Rule[], index: number, rules: readonly Pick<Rule, 'id' | 'order'>[]): string | null {
  const heldOf = (starting: Rule) => rules.find((book) => sameRuleId(book.id, starting.id))
  const later = seeded
    .slice(index + 1)
    .map(heldOf)
    .find((book) => book !== undefined)
  if (later !== undefined) return later.id
  const ordered = inTryingOrder(rules)
  const earlier = seeded.slice(0, index).flatMap((starting) => {
    const book = heldOf(starting)
    return book === undefined ? [] : [ordered.indexOf(book)]
  })
  const after = earlier.length === 0 ? 0 : Math.max(...earlier) + 1
  return ordered[after]?.id ?? null
}
