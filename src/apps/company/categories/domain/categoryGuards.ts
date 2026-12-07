import { OWNER_SHARE_ROLES } from '../../owner-share/domain/ownerShare'
import type { OwnerShare } from '../../owner-share/domain/ownerShare'
import { RECEIVABLE_ROLES } from '../../receivables/domain/invoiceMatching'
import { isCategoryColour } from '../../workbook/domain/categoryColour'
import { slugChangeRefusals } from '../../workbook/domain/slug'
import type { SlugRefusal, SlugUses } from '../../workbook/domain/slug'
import type { CategoryClass } from '../../workbook/domain/packPart'
import type { DefinedBucket } from '../../workbook/domain/bucket'
import type { VatTreatment } from '../../workbook/domain/vatTreatment'
import { ADVANCE_BUCKETS } from '../../workbook/domain/workbook'
import { classFindings, sameClassedFields } from './categoryClasses'
import type { ClassedFields } from './categoryClasses'

/**
 * What names a category outside its tab: how many ledger rows or split parts, the rules that file into it by their ids, blank for
 * a rule without one, or how many records of one of the pack's kinds, by the kind's name.
 */
export type CategoryUse =
  | { readonly kind: 'ledger-rows'; readonly count: number }
  | { readonly kind: 'split-parts'; readonly count: number }
  | { readonly kind: 'rules'; readonly ids: readonly string[] }
  | { readonly kind: 'pack-records'; readonly records: string; readonly count: number }

/** Why a change to the categories is refused, with the category it is about. */
export type CategoryRefusal =
  | { readonly kind: 'name'; readonly refusal: SlugRefusal<CategoryUse> }
  | { readonly kind: 'advances-bucket'; readonly category: string; readonly advances: number }
  | { readonly kind: 'colour'; readonly category: string; readonly colour: string }
  | { readonly kind: 'role-bucket'; readonly category: string; readonly bucket: string; readonly role: string }
  | { readonly kind: 'role-once'; readonly category: string; readonly role: string; readonly others: readonly string[] }
  | { readonly kind: 'share-bucket'; readonly category: string; readonly bucket: string }
  | { readonly kind: 'share-role'; readonly category: string; readonly role: string }
  | { readonly kind: 'unknown-roles'; readonly category: string; readonly roles: readonly string[] }
  | { readonly kind: 'no-class'; readonly category: string }
  | { readonly kind: 'one-class'; readonly category: string; readonly classes: readonly string[] }
  | { readonly kind: 'class-vat'; readonly category: string; readonly taxClass: string; readonly treatments: readonly VatTreatment[]; readonly vat: string }
  | { readonly kind: 'class-bucket'; readonly category: string; readonly taxClass: string; readonly buckets: readonly DefinedBucket[]; readonly bucket: string }

/** One categories row before and after a change, as the fields a check reads. `before` is null for an added row, `after` for a deleted one. */
export interface CategoryEdit<Cells extends { readonly slug: string }> {
  readonly before: Cells | null
  readonly after: Cells | null
}

export interface CategoryUses {
  /** What names each category outside its tab: ledger rows, rules, split parts and the pack's records. */
  readonly named: SlugUses<CategoryUse>
  /** How many owner advances each category carries. */
  readonly advances: ReadonlyMap<string, number>
}

/**
 * A category in use keeps its name and its row, since the ledger's chips, the rules and the other
 * tabs name it. A new name keeps to the slug format and is on one row only. A category owner advances carry stays in the operating or taxes bucket, where an advance
 * counts.
 */
export function categoryChangeRefusals(
  edits: readonly CategoryEdit<{ readonly slug: string; readonly bucket: string }>[],
  untouched: readonly { readonly slug: string }[],
  uses: CategoryUses,
): CategoryRefusal[] {
  const refusals: CategoryRefusal[] = slugChangeRefusals(
    'category',
    { edits: edits.map((edit) => ({ from: edit.before?.slug ?? null, to: edit.after?.slug ?? null })), untouched },
    uses.named,
    true,
  ).map((refusal) => ({ kind: 'name', refusal }))
  for (const edit of edits) {
    if (edit.before === null || edit.after === null || edit.before.slug !== edit.after.slug || edit.before.bucket === edit.after.bucket) {
      continue
    }
    const advances = uses.advances.get(edit.after.slug) ?? 0
    if (advances > 0 && !(ADVANCE_BUCKETS as readonly string[]).includes(edit.after.bucket)) {
      refusals.push({ kind: 'advances-bucket', category: edit.after.slug, advances })
    }
  }
  return refusals
}

/**
 * A colour a change gives a category is a swatch of the palette, an own colour that shows in the light theme, or blank for the
 * bucket's colour, so the app can draw it in both themes. A colour the change leaves alone stays as stored.
 */
export function categoryColourRefusals(edits: readonly CategoryEdit<{ readonly slug: string; readonly colour: string }>[]): CategoryRefusal[] {
  return edits.flatMap((edit) =>
    edit.after === null || edit.after.colour === edit.before?.colour || isCategoryColour(edit.after.colour) ? [] : [{ kind: 'colour', category: edit.after.slug, colour: edit.after.colour } as const],
  )
}

/** The roles a category may carry: core's and the installed pack's, in that order. */
export function knownRoles(packRoles: readonly string[]): readonly string[] {
  return [...new Set([...Object.values(RECEIVABLE_ROLES), ...Object.values(OWNER_SHARE_ROLES), ...packRoles])]
}

interface ShareFields {
  readonly slug: string
  readonly bucket: string
  readonly roles: readonly string[]
  readonly ownerShare: OwnerShare | null
}

/**
 * A new or changed default owner share sits on an operating category while a category carries the
 * owner-benefit role, where the owner's part counts. That role sits on one owner-pay category only.
 * A default left outside operating, or without the role, counts as 0, so a change that leaves one
 * there is let through. `after` is every category the tab holds once the change is made.
 */
export function categoryShareRefusals(edits: readonly CategoryEdit<ShareFields>[], after: readonly ShareFields[]): CategoryRefusal[] {
  const role = OWNER_SHARE_ROLES.ownerBenefit
  const carrying = after.filter((category) => category.roles.includes(role))
  const benefitCategory = carrying.length > 0
  const refusals: CategoryRefusal[] = []
  for (const { before, after: changed } of edits) {
    if (changed === null || !changed.roles.includes(role)) continue
    const givesRole = before === null || !before.roles.includes(role)
    if ((givesRole || before.bucket !== changed.bucket) && changed.bucket !== 'owner-pay') {
      refusals.push({ kind: 'role-bucket', category: changed.slug, bucket: changed.bucket, role })
    }
    const others = carrying.filter((category) => category.slug !== changed.slug).map((category) => category.slug)
    if (givesRole && others.length > 0) {
      refusals.push({ kind: 'role-once', category: changed.slug, role, others })
    }
  }
  for (const { before, after: changed } of edits) {
    if (changed === null || changed.ownerShare === null || before?.ownerShare === changed.ownerShare) continue
    if (changed.bucket !== 'operating') {
      refusals.push({ kind: 'share-bucket', category: changed.slug, bucket: changed.bucket })
    }
    if (!benefitCategory) {
      refusals.push({ kind: 'share-role', category: changed.slug, role })
    }
  }
  return refusals
}

/** A role a change gives a category is one core or the pack picks categories by, so a typo never leaves a category out of a figure unnoticed. */
export function categoryRoleRefusals(edits: readonly CategoryEdit<{ readonly slug: string; readonly roles: readonly string[] }>[], known: readonly string[]): CategoryRefusal[] {
  return edits.flatMap((edit) => {
    const unknown = (edit.after?.roles ?? []).filter((role) => !known.includes(role) && !(edit.before?.roles ?? []).includes(role))
    return edit.after === null || unknown.length === 0 ? [] : [{ kind: 'unknown-roles', category: edit.after.slug, roles: unknown } as const]
  })
}

/**
 * A category a change adds, or whose roles, VAT or bucket it changes, carries one of the pack's
 * classes and keeps to that class's VAT treatments and buckets. A category the change leaves alone
 * keeps what it was saved with, so the tab saves before every category is classified.
 */
export function categoryClassRefusals(edits: readonly CategoryEdit<ClassedFields & { readonly slug: string }>[], classes: readonly CategoryClass[]): CategoryRefusal[] {
  return edits.flatMap(({ before, after }) => {
    if (after === null || (before !== null && sameClassedFields(before, after))) {
      return []
    }
    return classFindings(after, classes).map((finding): CategoryRefusal => {
      switch (finding.kind) {
        case 'unclassed':
          return { kind: 'no-class', category: after.slug }
        case 'classes':
          return { kind: 'one-class', category: after.slug, classes: finding.roles }
        case 'vat':
          return { kind: 'class-vat', category: after.slug, taxClass: finding.taxClass.role, treatments: finding.taxClass.vat, vat: after.vat === '' ? 'none' : after.vat }
        case 'bucket':
          return { kind: 'class-bucket', category: after.slug, taxClass: finding.taxClass.role, buckets: finding.taxClass.buckets, bucket: after.bucket }
      }
    })
  })
}
