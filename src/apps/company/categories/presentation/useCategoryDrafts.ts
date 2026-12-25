import { computed, ref, watch } from 'vue'

import { listInWords } from '../../../../shared/text/listInWords'
import { looksAlike, swatchOf } from '../../../../shared/charts/swatches'
import { storedOf } from '../../../../shared/storage/domain/recordsRead'
import type { RecordsRead } from '../../../../shared/storage/domain/recordsRead'
import type { CategoryClassHelp } from '../../packs/packContribution'
import { BUCKETS } from '../../workbook/domain/bucket'
import type { DefinedBucket } from '../../workbook/domain/bucket'
import type { CategoryRecord } from '../../workbook/domain/categoriesReading'
import type { CompanyBookProblem } from '../../workbook/domain/companyBookProblem'
import { displayName } from '../../workbook/domain/displayName'
import type { CategoryClass } from '../../workbook/domain/packPart'
import { draftErrorsInWords } from '../../workbook/domain/recordDrafts'
import type { SlugUses } from '../../workbook/domain/slug'
import { VAT_TREATMENTS } from '../../workbook/domain/vatTreatment'
import type { VatTreatment } from '../../workbook/domain/vatTreatment'
import { classOf, rolesBesideClass } from '../domain/categoryClasses'
import { categoriesOfDrafts, categoryDraftErrors, categoryDraftsOf, draftWithClass, rolesOfText } from '../domain/categoryDrafts'
import { draftsOverReload, keepsUsedName } from '../../workbook/domain/recordDrafts'
import type { CategoryDraft } from '../domain/categoryDrafts'
import { categoryClassMessages } from './categoryClassMessages'
import { words } from './words'
import { vatTreatmentLabel, words as fieldWords } from '../application/words'

/** What the categories' drafts are checked against: the roles core and the pack know, the pack's classes and what it says of each, and whether the owner share shows. */
export interface CategoryDraftRules {
  readonly records: () => RecordsRead<CategoryRecord, CompanyBookProblem>
  /** What names each category outside the tab. A category in use keeps its name. */
  readonly uses: () => SlugUses
  readonly roles: () => readonly string[]
  readonly classes: () => readonly CategoryClass[]
  readonly classHelp: (role: string) => CategoryClassHelp | null
  readonly shares: () => boolean
}

/** The fields of a draft that are typed as text. */
export type CategoryDraftField = keyof Omit<CategoryDraft, 'saved' | 'savedName'>

/**
 * Every category as a draft, edited as text the way the tab holds it, with each draft's errors, hints and the choices its
 * menus offer. The table on Sorting edits them all, and a category's edit page edits one of them while the others keep their
 * names apart. When the books are read again, a category the reload left as it was keeps its draft as typed.
 */
export function useCategoryDrafts(rules: CategoryDraftRules) {
  const stored = computed(() => storedOf(rules.records()))
  const baseline = computed(() => categoryDraftsOf(stored.value))
  const drafts = ref<CategoryDraft[]>([...baseline.value])
  watch(stored, (after, before) => {
    drafts.value = draftsOverReload(drafts.value, before, after, baseline.value)
  })

  const usedNames = computed(() => new Set(rules.uses().keys()))
  const dirty = computed(() => JSON.stringify(drafts.value) !== JSON.stringify(baseline.value))
  const classMessages = computed(() =>
    categoryClassMessages(drafts.value, baseline.value, rules.classes(), {
      className: (role) => rules.classHelp(role)?.name ?? role,
      treatment: vatTreatmentLabel,
      bucket: words.categories.bucketChoice,
    }),
  )
  /** The field errors of the drafts, a field's own error before what its tax class says. */
  const errors = computed(() => {
    const found = draftErrorsInWords(categoryDraftErrors(drafts.value, usedNames.value, rules.roles(), rules.shares()), fieldWords.categoryField)
    return new Map(
      drafts.value.flatMap((_, index) => {
        const merged = { ...classMessages.value.errors.get(index), ...found.get(index) }
        return Object.keys(merged).length === 0 ? [] : [[index, merged] as const]
      }),
    )
  })
  const hints = computed(() => classMessages.value.hints)

  const modifiers = computed(() => rolesBesideClass(rules.roles(), rules.classes()))
  const classChoices = computed(() => rules.classes().map((taxClass) => ({ role: taxClass.role, name: rules.classHelp(taxClass.role)?.name ?? taxClass.role })))

  function taxClassOf(draft: CategoryDraft): CategoryClass | null {
    return classOf(rolesOfText(draft.roles), rules.classes())
  }

  /** The draft's value as one of the choices, a value the choices lack, such as a contradiction the file holds, offered too so the field shows it. */
  function withValue(choices: readonly string[], value: string): string[] {
    return value === '' || choices.includes(value) ? [...choices] : [...choices, value]
  }

  /** The classes that may sit in the draft's bucket, and the class the draft has. */
  function classItems(draft: CategoryDraft): { value: string; label: string }[] {
    const bucket = draft.bucket.trim().toLowerCase()
    const fitting = rules
      .classes()
      .filter((taxClass) => (taxClass.buckets as readonly string[]).includes(bucket))
      .map((taxClass) => taxClass.role)
    return withValue(fitting, taxClassOf(draft)?.role ?? '').map((role) => ({ value: role, label: rules.classHelp(role)?.name ?? role }))
  }

  /** The buckets the draft's class allows, or all six while it has none. */
  function bucketItems(draft: CategoryDraft): { value: string; label: string }[] {
    const allowed: readonly DefinedBucket[] = taxClassOf(draft)?.buckets ?? BUCKETS
    return withValue(allowed, draft.bucket.trim().toLowerCase()).map((bucket) => ({ value: bucket, label: words.categories.bucketChoice(bucket) }))
  }

  /** The VAT treatments the draft's class allows, or all of them while it has none. */
  function vatItems(draft: CategoryDraft): { value: string; label: string }[] {
    const allowed: readonly VatTreatment[] = taxClassOf(draft)?.vat ?? VAT_TREATMENTS
    return withValue(allowed, draft.vat.trim().toLowerCase() || 'none').map((treatment) => ({ value: treatment, label: vatTreatmentLabel(treatment) }))
  }

  function update(index: number, field: CategoryDraftField, text: string): void {
    drafts.value = drafts.value.map((draft, position) => (position === index ? { ...draft, [field]: text } : draft))
  }

  /** Gives the draft the class in place of any other. */
  function pickClass(index: number, role: string): void {
    drafts.value = drafts.value.map((draft, position) => (position === index ? draftWithClass(draft, rules.classes(), role) : draft))
  }

  /** The draft's roles that carry no class, which the roles menu edits. */
  function modifiersOf(draft: CategoryDraft): string {
    return rolesBesideClass(rolesOfText(draft.roles), rules.classes()).join(', ')
  }

  /** Puts the picked roles beside the draft's classes. */
  function updateModifiers(index: number, text: string): void {
    const draft = drafts.value[index]!
    const carried = rolesOfText(draft.roles)
    const beside = rolesBesideClass(carried, rules.classes())
    update(index, 'roles', [...carried.filter((role) => !beside.includes(role)), ...rolesOfText(text)].join(', '))
  }

  /** The short name the draft was saved with, which a rule names, so a name typed but not saved still counts its rules. */
  function savedSlug(draft: CategoryDraft): string {
    return draft.savedName.trim().toLowerCase()
  }

  function shownName(draft: CategoryDraft): string {
    return displayName(draft.category.trim().toLowerCase(), draft.label)
  }

  /**
   * The other categories of the draft's bucket whose colour a chart's reader would take for the draft's. A blank category is
   * left out, since it wears its bucket's colour, and a chart by category gives it a slot clear of every own colour.
   */
  function lookalikesOf(index: number): readonly string[] {
    const draft = drafts.value[index]!
    const swatch = swatchOf(draft.colour)
    if (swatch === null) return []
    return drafts.value
      .filter((other, position) => {
        const worn = swatchOf(other.colour)
        return position !== index && other.bucket === draft.bucket && worn !== null && looksAlike(worn.hex, swatch.hex)
      })
      .map(shownName)
  }

  /** The colour the draft wears in words and that no other category of its bucket looks like it, or nothing while the warning names those that do. */
  function colourNote(index: number): string | undefined {
    const draft = drafts.value[index]!
    const swatch = swatchOf(draft.colour)
    if (swatch === null) return words.categories.bucketsColour(draft.bucket)
    return lookalikesOf(index).length === 0 ? words.categories.colourAlone(swatch.name, draft.bucket) : undefined
  }

  /** A warning naming the categories of the draft's bucket that look like its colour, so a repeat is a choice. */
  function colourWarning(index: number): string | undefined {
    const others = lookalikesOf(index)
    return others.length === 0 ? undefined : words.categories.colourLooksLike(listInWords(others))
  }

  function locked(draft: CategoryDraft): boolean {
    return keepsUsedName(draft, drafts.value, usedNames.value)
  }

  function inUse(draft: CategoryDraft): string {
    return words.inUse(listInWords(rules.uses().get(savedSlug(draft)) ?? []))
  }

  /** The categories the drafts make, or null while a draft is one its kind refuses, which shows with its error, so a save never leaves it out. */
  function made(): readonly { readonly saved: number | null; readonly record: CategoryRecord }[] | null {
    const all = categoriesOfDrafts(stored.value, drafts.value)
    const records = all.flatMap((draft) => ('record' in draft ? [draft] : []))
    return records.length === all.length ? records : null
  }

  return {
    stored,
    baseline,
    drafts,
    dirty,
    errors,
    hints,
    modifiers,
    classChoices,
    taxClassOf,
    classItems,
    bucketItems,
    vatItems,
    update,
    pickClass,
    modifiersOf,
    updateModifiers,
    savedSlug,
    shownName,
    colourNote,
    colourWarning,
    locked,
    inUse,
    made,
  }
}
