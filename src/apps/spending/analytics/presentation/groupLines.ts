import type { GroupSpent } from '../domain/partTotals'
import { categoryColours } from '../../categories/presentation/categoryColours'
import type { Category } from '../../workbook/domain/category'
import type { Money } from '../../../../shared/money/money'
import type { RecordId } from '../../../../shared/storage/domain/recordId'

/** A group of spending categories as a line names it: its name, what it spent and the colour of its swatch. */
export interface GroupLine {
  readonly id: RecordId
  readonly name: string
  readonly spent: Money
  readonly colour: string
}

/** The groups some parts spent on, in their order, each with its name and swatch. A group the categories no longer hold is left out. */
export function groupLines(groups: readonly GroupSpent[], categories: readonly Category[]): readonly GroupLine[] {
  const byId = new Map(categories.map((category) => [category.id, category]))
  const colourOf = categoryColours(categories)
  return groups.flatMap(({ group, spent }) => {
    const category = byId.get(group)
    return category === undefined ? [] : [{ id: group, name: category.name, spent, colour: `var(${colourOf(category)})` }]
  })
}
