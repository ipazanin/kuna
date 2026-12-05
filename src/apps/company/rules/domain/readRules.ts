import { foldRuleText, normaliseIban } from '../../../../shared/text/fold'
import { LABEL_RECORDS, RULE_RECORDS } from '../../workbook/domain/coreKinds'
import { filledKey } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import type { FieldValue, RecordFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordProblem, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { sharedKeys } from '../../../../shared/storage/domain/sharedKeys'
import { idsInText, slugOf, textOf as fieldTextOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import { CONDITION_COLUMNS } from './rule'
import { inTryingOrder } from '../../../../shared/categorising/domain/ruleOrder'
import type { Rule, RuleCondition, RuleConfidence } from './rule'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'

/** Every column of the `rules` tab in its seeded order. */
export const RULE_COLUMNS = ['rule', 'order', 'enabled', ...CONDITION_COLUMNS, 'category', 'label_ids', 'confidence', 'note'] as const

/** One stored rule as its fields, a flag as true or false and anything else as its text, blank fields left out. */
export interface RuleTabRow {
  readonly fields: RecordFields
}

/** A stored rule as its fields. The rules reader checks them, so the factory refuses none. */
function ruleRowOf(fields: StoredFields): RuleTabRow {
  return { fields: filledFields(Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, field.flag ?? field.text]))) }
}

export const RULE_CODEC: RecordCodec<RuleTabRow, CompanyBookProblem> = {
  kind: RULE_RECORDS,
  key: (fields) => filledKey(slugOf(fields.rule)),
  label: (fields) => [fieldTextOf(fields.rule)],
  make: ruleRowOf,
  fieldsOf: (row) => filledFields(row.fields),
}

/** The labels a rule may put on rows: the ids the labels tab holds, or null for books from before items, which keep no labels. */
export type RuleLabelIds = ReadonlySet<RecordId> | null

/** The labels the books' rules may put on rows, from the labels they hold and whether they keep items. */
export function ruleLabelIdsIn(labels: readonly { readonly id: RecordId }[], itemsStored: boolean): RuleLabelIds {
  return itemsStored ? new Set(labels.map((label) => label.id)) : null
}

/** The labels a stored rule names, by their ids, whether the labels tab holds them or not. */
export function ruleLabelIdsOf(fields: RecordFields): RecordId[] {
  return idsInText(textOf(fields.label_ids), LABEL_RECORDS)
}

export interface RulesRead {
  /** In the order they are tried. */
  readonly rules: readonly Rule[]
  /** Each names its rule by its id. */
  readonly problems: readonly RecordProblem<CompanyBookProblem>[]
}

/** How a problem names a rule row. */
export type RuleLabelOf = (row: RuleTabRow) => string

function ruleIdOf(row: RuleTabRow): string {
  return textOf(row.fields.rule)
}

/** Names each rule row of `read` as the storage read it, which names a row without a rule id too. */
export function storedRuleLabels(read: RecordsRead<RuleTabRow, unknown>): RuleLabelOf {
  const labels = new Map(read.records.map((stored) => [stored.record, stored.label]))
  return (row) => labels.get(row) ?? ruleIdOf(row)
}

type ConditionColumnName = (typeof CONDITION_COLUMNS)[number]

/** Why a filled condition cell cannot be read. */
type RuleCellProblem = Extract<CompanyBookProblem, { readonly kind: 'rule-not-a-direction' | 'rule-not-true-false-or-blank' | 'rule-not-true-or-blank' | 'rule-not-a-revenue-code' }>

/**
 * The `rules` tab, with each refusal a problem on its row rather than an error for the tab. A
 * refused row is left out, which hands its rows to the rules below it.
 *
 * Refused: an unknown column, no id or one on more than one row, every row of it, an order that is not a number, an enabled
 * cell that is not TRUE or FALSE, an enabled rule with no condition or an unreadable one, a `rule`
 * confidence rule whose category `definedCategories` lacks, and an enabled rule with labels and no category. A `review` rule may
 * name any category or none. A disabled rule is checked for its id and order only, and keeps the conditions that read.
 *
 * A label `labels` lacks is a problem on the rule, which still reads with the others. On books from before items every label
 * the rule names is such a problem, since those books keep no labels.
 *
 * A problem names its row as `labelOf` gives it, by default by the row's rule id.
 */
export function readRules(rows: readonly RuleTabRow[], definedCategories: ReadonlySet<string>, labels: RuleLabelIds, labelOf: RuleLabelOf = ruleIdOf): RulesRead {
  const problems: RecordProblem<CompanyBookProblem>[] = []
  const shared = sharedKeys(
    rows.filter((row) => textOf(row.fields.rule) !== ''),
    (row) => textOf(row.fields.rule).toLowerCase(),
  )
  const rules: Rule[] = []
  for (const row of rows) {
    const named = textOf(row.fields.rule)
    const refuse = (reason: CompanyBookProblem): void => {
      problems.push({ id: named === '' ? null : recordIdOf(RULE_RECORDS, named.toLowerCase()), label: labelOf(row), reason })
    }
    const unknownColumns = Object.keys(row.fields).filter((column) => !(RULE_COLUMNS as readonly string[]).includes(column))
    if (unknownColumns.length > 0) {
      refuse({ kind: 'rule-unknown-columns', columns: unknownColumns })
      continue
    }
    const id = textOf(row.fields.rule)
    if (id === '') {
      refuse({ kind: 'rule-no-id' })
      continue
    }
    if (shared.has(id.toLowerCase())) {
      refuse({ kind: 'rule-shared-id' })
      continue
    }
    const orderCell = row.fields.order
    const order = Number(orderCell)
    if (textOf(orderCell) === '' || !Number.isFinite(order)) {
      refuse({ kind: 'rule-order-not-a-number', text: textOf(orderCell) })
      continue
    }
    const enabled = booleanCell(row.fields.enabled)
    if (enabled === 'unreadable' || enabled === null) {
      refuse({ kind: 'rule-enabled-not-a-flag', text: textOf(row.fields.enabled) })
      continue
    }
    const read = conditionsOf(row.fields)
    const category = textOf(row.fields.category).toLowerCase()
    const confidenceText = textOf(row.fields.confidence).toLowerCase()
    const namedLabels = ruleLabelIdsOf(row.fields)
    if (enabled) {
      const reasons = enabledRuleRefusals(confidenceText, category, namedLabels.length > 0, read, definedCategories)
      if (reasons.length > 0) {
        reasons.forEach(refuse)
        continue
      }
    }
    const known = labels === null ? [] : namedLabels.filter((label) => labels.has(label))
    if (labels === null && namedLabels.length > 0) refuse({ kind: 'rule-no-labels-before-items' })
    if (labels !== null) namedLabels.filter((label) => !labels.has(label)).forEach((label) => refuse({ kind: 'rule-no-label', label: keyOfRecordId(LABEL_RECORDS, label) }))
    const confidence: RuleConfidence = confidenceText === 'rule' ? 'rule' : 'review'
    rules.push({ id, order, enabled, conditions: read.conditions, category, confidence, note: textOf(row.fields.note), ...(known.length === 0 ? {} : { labels: known }) })
  }
  return { rules: inTryingOrder(rules), problems }
}

/** Why an enabled rule cannot be tried, the first check that fails, or none. */
function enabledRuleRefusals(confidence: string, category: string, labelled: boolean, read: ReturnType<typeof conditionsOf>, definedCategories: ReadonlySet<string>): CompanyBookProblem[] {
  if (confidence !== 'rule' && confidence !== 'review') {
    return [{ kind: 'rule-unknown-confidence', text: confidence }]
  }
  if (confidence === 'rule' && !definedCategories.has(category)) {
    return [{ kind: 'rule-undefined-category', category }]
  }
  if (labelled && category === '') {
    return [{ kind: 'rule-labels-without-category' }]
  }
  if (read.unreadable.length > 0) {
    return read.unreadable
  }
  if (read.conditions.length === 0) {
    return [{ kind: 'rule-no-condition' }]
  }
  return []
}

function conditionsOf(fields: RecordFields): { readonly conditions: RuleCondition[]; readonly unreadable: CompanyBookProblem[] } {
  const conditions: RuleCondition[] = []
  const unreadable: CompanyBookProblem[] = []
  for (const column of CONDITION_COLUMNS) {
    const cell = fields[column]
    if (cell === undefined || textOf(cell) === '') {
      continue
    }
    const condition = conditionOf(column, cell)
    if (condition === null) continue
    if ('kind' in condition) {
      unreadable.push(condition)
    } else {
      conditions.push(condition)
    }
  }
  return { conditions, unreadable }
}

/** The condition one filled cell states, null for a cell that states none, or why it cannot be read. */
function conditionOf(column: ConditionColumnName, cell: FieldValue): RuleCondition | null | RuleCellProblem {
  switch (column) {
    case 'direction': {
      const direction = textOf(cell).toLowerCase()
      return direction === 'credit' || direction === 'debit' ? { column, direction } : { kind: 'rule-not-a-direction', text: textOf(cell) }
    }
    case 'counterparty_iban':
      return { column, iban: normaliseIban(textOf(cell)) }
    case 'has_counterparty_iban': {
      const present = booleanCell(cell)
      if (present === 'unreadable') {
        return { kind: 'rule-not-true-false-or-blank', column, text: textOf(cell) }
      }
      return present === null ? null : { column, present }
    }
    case 'counterparty_is_own':
    case 'counterparty_is_client':
    case 'is_card':
    case 'foreign_currency': {
      const wanted = booleanCell(cell)
      if (wanted === 'unreadable' || wanted === false) {
        return { kind: 'rule-not-true-or-blank', column, text: textOf(cell) }
      }
      if (wanted === null) return null
      const condition: RuleCondition = { column }
      return condition
    }
    case 'counterparty_contains':
    case 'description_contains':
    case 'description_starts_with':
      return { column, fragment: foldRuleText(textOf(cell)) }
    case 'tx_domain':
    case 'tx_family':
    case 'tx_sub_family':
    case 'purpose':
      return { column, code: foldRuleText(textOf(cell)) }
    case 'revenue_code': {
      // Four digits and nothing else: a number drops a leading zero, and a three-digit code would match nothing.
      const code = textOf(cell)
      return /^\d{4}$/.test(code) ? { column, code } : { kind: 'rule-not-a-revenue-code', code }
    }
  }
}

/** TRUE, FALSE or blank. A checkbox reads as a boolean and a pasted TRUE as text, and both mean the same. */
function booleanCell(cell: FieldValue | undefined): boolean | null | 'unreadable' {
  if (typeof cell === 'boolean') {
    return cell
  }
  const text = textOf(cell).toUpperCase()
  if (text === '') {
    return null
  }
  if (text === 'TRUE' || text === 'FALSE') {
    return text === 'TRUE'
  }
  return 'unreadable'
}

function textOf(cell: FieldValue | undefined): string {
  return cell === undefined ? '' : String(cell).trim()
}
