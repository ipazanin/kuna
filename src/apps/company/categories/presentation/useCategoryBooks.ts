import { computed, ref, watch } from 'vue'

import { NO_RECORDS, storedOf } from '../../../../shared/storage/domain/recordsRead'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import { fillShares } from '../../owner-share/application/ownerShareWrites'
import { shareFillsOf } from '../../owner-share/domain/ownerShare'
import type { ShareFill } from '../../owner-share/domain/ownerShare'
import { classSharesDay, installedPack } from '../../packs/packContribution'
import { useSettings } from '../../settings/application/useSettings'
import { writeDrafts } from '../../workbook/application/draftWrites'
import { useWorkbook } from '../../workbook/application/workbookStore'
import type { CategoryRecord } from '../../workbook/domain/categoriesReading'
import { recordsOfKindIn } from '../../workbook/domain/readWorkbook'
import type { RecordsOfKind } from '../../workbook/domain/readWorkbook'
import { CATEGORY_WRITES, categoryKeptAfterMove, categoryUses } from '../application/categoryWrites'
import { words as useWords } from '../application/words'
import { knownRoles } from '../domain/categoryGuards'
import { words } from './words'

type MadeCategories = readonly { readonly saved: number | null; readonly record: CategoryRecord }[]

/**
 * The categories as Sorting's table and a category's edit page read and save them: what names each one, what a move leaves, the
 * pack's roles and classes, and the save, which first asks whether the rows of a category without a share take a new default.
 */
export function useCategoryBooks() {
  const { state } = useWorkbook()
  const settings = useSettings()
  const writes = useRecordWrites(useWorkbook())

  const recordsOnScreen: RecordsOfKind = (kind) => (state.records === null ? NO_RECORDS : recordsOfKindIn(state.records, kind))
  const uses = computed(() => new Map([...categoryUses(recordsOnScreen)].map(([slug, named]) => [slug, named.map(useWords.categoryUse)])))
  const keptAfterMove = computed(() => categoryKeptAfterMove(recordsOnScreen))
  const roles = knownRoles(installedPack().workbook?.categoryRoles ?? [])
  const classes = installedPack().workbook?.categoryClasses ?? []
  const sharesOn = computed(() => classSharesDay(state.workbook))
  const classHelp = (role: string) => installedPack().categoryClassHelp(role, sharesOn.value)
  const records = computed(() => state.records?.categories ?? NO_RECORDS)
  const shares = computed(() => settings.value.ownerPayModule)

  /** A save that waits on the fill offer, with the rows it may fill and what it answers once written. */
  const filling = ref<{ readonly made: MadeCategories; readonly fills: readonly ShareFill[]; readonly done: (written: boolean) => void } | null>(null)
  const fillOpen = ref(false)
  watch(fillOpen, (open) => {
    if (open || filling.value === null) return
    filling.value.done(false)
    filling.value = null
  })

  /** The categories and the rows a fill gives their new default, in one write with one Undo. Whether it was written. */
  function write(made: MadeCategories, fills: readonly ShareFill[]): Promise<boolean> {
    const held = state.records
    const filled = fills.reduce((sum, fill) => sum + fill.targets.length, 0)
    return writes.write(
      words.categories.saved,
      (unit) => {
        writeDrafts(unit.of(CATEGORY_WRITES), storedOf(records.value), made)
        if (held !== null) fillShares(unit, held, fills)
      },
      {
        failedTitle: words.categories.notSaved,
        ...(filled === 0 ? {} : { description: plural(words.categories.filled(filled), filled) }),
      },
    )
  }

  /** Saves the categories, first asking whether the rows of a category without a share take a default that is set or changed. Whether it was written. */
  function save(made: MadeCategories): Promise<boolean> {
    const workbook = state.workbook
    const fills =
      workbook !== null && shares.value
        ? shareFillsOf(
            workbook,
            made.map((draft) => draft.record),
          )
        : []
    if (fills.length === 0) return write(made, [])
    return new Promise((done) => {
      filling.value = { made, fills, done }
      fillOpen.value = true
    })
  }

  async function answerFill(fill: boolean): Promise<void> {
    const pending = filling.value
    filling.value = null
    fillOpen.value = false
    if (pending !== null) pending.done(await write(pending.made, fill ? pending.fills : []))
  }

  return { records, uses, keptAfterMove, roles, classes, classHelp, shares, writes, save, answerFill, filling, fillOpen }
}
