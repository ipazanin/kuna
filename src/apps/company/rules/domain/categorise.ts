import type { Rule, RuleCondition } from './rule'
import { inTryingOrder } from '../../../../shared/categorising/domain/ruleOrder'
import { foldedTextHolds } from '../../../../shared/categorising/domain/textTest'
import { companyFacts } from './companyFacts'
import type { CategorisationContext, CompanyFacts, CompanyRuleRow } from './companyFacts'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** What the categoriser writes for a row no rule decides, or a `review` rule with no category. */
const UNKNOWN_CATEGORY = 'unknown'

export interface Verdict {
  readonly category: string
  /** `rule` for a settled row, `ai` for one that waits on Needs review. */
  readonly flaggedBy: 'rule' | 'ai'
  /** The rule that decided, or null when none did. */
  readonly ruleId: string | null
  /** The labels the deciding rule puts on the row, only when it files the row at full confidence. Left out while it puts on none. */
  readonly labels?: readonly RecordId[]
}

/** The first enabled rule, in order, whose every condition holds decides the row. No match is `unknown` / `ai`. */
export function categorise(transaction: CompanyRuleRow, rules: readonly Rule[], context: CategorisationContext): Verdict {
  const facts = companyFacts(transaction, context)
  const deciding = inTryingOrder(rules).find((rule) => rule.enabled && ruleMatches(rule, facts))
  if (deciding === undefined) {
    return { category: UNKNOWN_CATEGORY, flaggedBy: 'ai', ruleId: null }
  }
  const files = deciding.confidence === 'rule'
  return {
    category: deciding.category || UNKNOWN_CATEGORY,
    flaggedBy: files ? 'rule' : 'ai',
    ruleId: deciding.id,
    ...(!files || deciding.labels === undefined ? {} : { labels: deciding.labels }),
  }
}

/** The rows the rule decides today, as `categorise` tries the rules on each. */
export function rowsDecidedBy<Row extends CompanyRuleRow>(rows: readonly Row[], rules: readonly Rule[], context: CategorisationContext, ruleId: string): Row[] {
  return rows.filter((row) => categorise(row, rules, context).ruleId === ruleId)
}

function ruleMatches(rule: Rule, facts: CompanyFacts): boolean {
  return rule.conditions.every((condition) => conditionHolds(condition, facts))
}

/** A blank counterparty matches no fragment and a blank IBAN matches no IBAN, so a row without one never equals a blank cell. */
function conditionHolds(condition: RuleCondition, facts: CompanyFacts): boolean {
  switch (condition.column) {
    case 'direction':
      return condition.direction === 'credit' ? facts.isCredit : !facts.isCredit
    case 'counterparty_iban':
      return facts.hasCounterpartyIban && facts.counterpartyIban === condition.iban
    case 'has_counterparty_iban':
      return facts.hasCounterpartyIban === condition.present
    case 'counterparty_is_own':
      return facts.ownAccount
    case 'counterparty_is_client':
      return facts.clientAccount
    case 'counterparty_contains':
      return foldedTextHolds('contains', facts.counterparty, condition.fragment)
    case 'description_contains':
      return foldedTextHolds('contains', facts.description, condition.fragment)
    case 'description_starts_with':
      return foldedTextHolds('starts_with', facts.description, condition.fragment)
    case 'tx_domain':
      return facts.txDomain === condition.code
    case 'tx_family':
      return facts.txFamily === condition.code
    case 'tx_sub_family':
      return facts.txSubFamily === condition.code
    case 'purpose':
      return facts.purpose === condition.code
    case 'revenue_code':
      return facts.revenueCode === condition.code
    case 'is_card':
      return facts.isCard
    case 'foreign_currency':
      return facts.foreignCurrency
  }
}
