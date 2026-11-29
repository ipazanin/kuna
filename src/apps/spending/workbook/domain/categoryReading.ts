import { CATEGORY_KINDS, CATEGORY_ROLES, isFixedKind } from './category'
import type { Category, CategoryKind, CategoryRole } from './category'
import { flagOf, orderOf } from './fieldReading'
import { optionalReference } from './recordReference'
import { CATEGORY_RECORDS } from './spendingKinds'
import type { SpendingBookProblem } from './spendingBookProblem'
import { labelWords, withIdField } from '../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import { filledFields } from '../../../../shared/storage/domain/recordFields'
import { keyOfRecordId } from '../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ownId, refuse, requiredChoice, requiredText, textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import { doubted, readEach } from '../../../../shared/storage/domain/recordsRead'
import type { Reading, RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import { sharedKeys } from '../../../../shared/storage/domain/sharedKeys'

/** The names Kuna's own spending categories had in either language before a file stored their roles, from every starter set. */
const NAMES_BEFORE_ROLES: Readonly<Record<CategoryRole, readonly string[]>> = {
  'bank-fees': ['Bank fees', 'Bankovne naknade'],
  'loan-interest': ['Loan interest', 'Kamate na kredit', 'Loan instalments', 'Rate kredita'],
  // A file from before these roles is asked on To review which category is which.
  salary: [],
  'rental-income': [],
  'profit-payout': [],
  'travel-allowance': [],
}

/** The role a spending category of a file from before roles holds by its starter name, which its next write stores, so a rename after it keeps the role. */
function roleBeforeRoles(name: string, kind: CategoryKind, parent: RecordId | null): CategoryRole | null {
  if (kind !== 'spending' || parent === null) return null
  return CATEGORY_ROLES.find((role) => NAMES_BEFORE_ROLES[role].includes(name)) ?? null
}

export function categoryOf(fields: StoredFields, id: RecordId | null): Category {
  const name = requiredText(fields, 'name')
  const kind = requiredChoice(fields, 'kind', CATEGORY_KINDS, 'kind of category')
  const parent = optionalReference(fields, 'parent', CATEGORY_RECORDS)
  if (parent !== null && isFixedKind(kind)) refuse<SpendingBookProblem>({ kind: 'fixed-with-parent' })
  const role = fields.role === undefined ? roleBeforeRoles(name, kind, parent) : requiredChoice(fields, 'role', CATEGORY_ROLES, 'role of category')
  return { id: ownId(id), name, kind, parent, order: orderOf(fields, 'order'), colour: textOf(fields.colour), hidden: flagOf(fields, 'hidden'), role }
}

export const CATEGORY_CODEC: RecordCodec<Category, SpendingBookProblem> = withIdField(
  CATEGORY_RECORDS,
  (fields) => labelWords([textOf(fields.name)]),
  categoryOf,
  (category) =>
    filledFields({
      name: category.name,
      kind: category.kind,
      parent: category.parent === null ? null : keyOfRecordId(CATEGORY_RECORDS, category.parent),
      order: String(category.order),
      colour: category.colour,
      hidden: category.hidden ? true : null,
      role: category.role,
    }),
)

export function readCategories(read: RecordsRead<Category, SpendingBookProblem>): Reading<Category, SpendingBookProblem> {
  const byId = new Map(read.records.map((stored) => [stored.id, stored.record]))
  const fixedShared = sharedKeys(
    read.records.filter((stored) => isFixedKind(stored.record.kind)),
    (stored) => stored.record.kind,
  )
  const reading = readEach(read, ({ record: category }): SpendingBookProblem[] => {
    if (category.parent === null) return []
    const parent = byId.get(category.parent)
    if (parent === undefined) return [{ kind: 'no-parent' }]
    if (parent.parent !== null) return [{ kind: 'parent-has-parent' }]
    return parent.kind === category.kind ? [] : [{ kind: 'parent-of-other-kind' }]
  })
  return doubted(reading, read, (category): SpendingBookProblem | null => (isFixedKind(category.kind) && fixedShared.has(category.kind) ? { kind: 'fixed-shared', fixed: category.kind } : null))
}
