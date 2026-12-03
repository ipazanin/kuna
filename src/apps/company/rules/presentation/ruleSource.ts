import type { LocationQuery } from 'vue-router'

import { withoutDismissed } from '../domain/dismissedSuggestions'
import type { ShownCoverage } from '../domain/dismissedSuggestions'
import { categorisationContextOf } from '../domain/categorisationContext'
import { ruleCoverage } from '../domain/ruleCoverage'
import type { CategoryCount, CoverageGroup } from '../domain/ruleCoverage'
import { blankDraft, draftForRow } from '../domain/ruleDraft'
import type { RuleDraft } from '../domain/ruleDraft'
import { words } from './words'
import { installedPack } from '../../packs/packContribution'
import { transactionNamed } from '../../transactions/presentation/transactionsLinks'
import { rowsOfOneItem } from '../../workbook/domain/splits'
import type { Transaction, Workbook } from '../../workbook/domain/workbook'

/** Where a new rule's draft starts, with the line that says so and how a person filed the rows it comes from. */
export interface NewRuleSource {
  readonly draft: RuleDraft
  /** What the draft is made from, or blank for a blank rule. */
  readonly from: string
  /** How a person filed the rows the rule is made from, when they used more than one category. */
  readonly split: readonly CategoryCount[]
}

/** The rows a person filed that no rule repeats or a rule files otherwise, without the groups a person dismissed. */
export function ledgerCoverage(workbook: Workbook): ShownCoverage<Transaction> {
  return withoutDismissed(ruleCoverage(rowsOfOneItem(workbook.transactions, workbook.splits), workbook.rules, categorisationContextOf(workbook)), workbook.dismissals)
}

/** A draft that files rows like this one, tried just before the rule that decides it now. */
function rowDraft(row: Transaction, workbook: Workbook): RuleDraft {
  return draftForRow(row, workbook, categorisationContextOf(workbook), installedPack().workbook?.directionPairedRoles ?? [])
}

/** Drafted from the newest row in the group's most common category, so a split group starts where most of its rows are. */
function groupSource(group: CoverageGroup<Transaction>, workbook: Workbook): NewRuleSource | null {
  const mostCommon = group.categories[0]?.category
  const newest = group.rows.find((row) => row.category === mostCommon)
  return newest === undefined ? null : { draft: rowDraft(newest, workbook), from: words.suggestions.makeRuleFor(group.name), split: group.categories }
}

/** The draft a new rule starts from: the bank row `?row=` names, the coverage group `?group=` names, or a blank rule. */
export function newRuleSource(workbook: Workbook, query: LocationQuery): NewRuleSource {
  const row = transactionNamed(workbook.transactions, query.row)
  if (row !== null) return { draft: rowDraft(row, workbook), from: words.editor.fromRow, split: [] }
  const { coverage } = ledgerCoverage(workbook)
  const group = typeof query.group === 'string' ? [...coverage.notCovered, ...coverage.exceptions].find((held) => held.key === query.group) : undefined
  return (group === undefined ? null : groupSource(group, workbook)) ?? { draft: blankDraft(workbook.rules), from: '', split: [] }
}
