import { computed, ref } from 'vue'
import type { Ref } from 'vue'

import { words } from './words'
import type { PartChoices } from '../domain/entrySplit'
import { addLabel } from '../../labels/application/labelWrites'
import { newLabel } from '../../labels/domain/labels'
import { sideOf } from '../../categories/domain/rowSide'
import { eventMembership } from '../../events/domain/eventMembership'
import { eventsNewestFirst } from '../../events/domain/events'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { isBeforeItems } from '../../workbook/domain/beforeItems'
import { BY_DAYS, OUT_OF_EVENTS } from '../../workbook/domain/event'
import type { EventChoice } from '../../workbook/domain/event'
import { pickedWith, typedLabel } from '../../../../shared/categorising/domain/labels'
import type { Label } from '../../../../shared/categorising/domain/labels'
import { dayRangeLabel } from '../../../../shared/calendar/dayLabel'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { words as uiWords } from '../../../../shared/ui/words'

/** A part in a dialog, by whatever the dialog keys its parts by, such as the item's id or the field's. */
export type PartKey = string | number

/** A part with the labels and event choice it opens with. */
export interface OpenedPart extends PartChoices {
  readonly part: PartKey
}

/** The labels and event choice of each part, which a page may hold elsewhere, such as in its form. */
export interface PartChoicesState {
  readonly partLabels: Ref<Readonly<Record<PartKey, readonly RecordId[]>>>
  /** Each part's event choice, which its select changes in place. */
  readonly partEvents: Ref<Record<PartKey, EventChoice>>
}

/**
 * The labels and event of an entry's parts as a dialog edits them: the labels to pick from with those typed in the dialog, why
 * a typed name made no label, and each event a part can join on the entry's day. Save adds the typed labels a part carries.
 * The parts' choices live in `state` when the page holds them, and in refs of their own otherwise.
 */
export function useLabelsAndEvents(day: () => CivilDate | null, state?: PartChoicesState) {
  const store = useSpendingBooks()
  const created = ref<readonly Label[]>([])
  /** Why the last name typed into a labels field made no label, and the part it was typed for, null for the entry's own field. */
  const labelRefused = ref<{ readonly part: PartKey | null; readonly text: string } | null>(null)
  const { partLabels, partEvents } = state ?? { partLabels: ref<Readonly<Record<PartKey, readonly RecordId[]>>>({}), partEvents: ref<Record<PartKey, EventChoice>>({}) }

  const labelChoices = computed(() => [...(store.state.workbook?.labels ?? []), ...created.value])
  /** Labels and events go on the parts of a file moved to items. */
  const labelling = computed(() => store.state.workbook !== null && !isBeforeItems(store.state.workbook.stored))
  const events = computed(() => eventsNewestFirst(store.state.workbook?.events ?? []))

  /** The labels with the one a typed name names: a label the file or the dialog has under it, or a new one. A name that cannot be a label's adds none and says why. */
  function withTyped(picked: readonly RecordId[], name: string, part: PartKey | null = null): readonly RecordId[] {
    const typed = typedLabel(name, labelChoices.value, newLabel)
    labelRefused.value = 'problem' in typed ? { part, text: uiWords.labelName[typed.problem] } : null
    if ('problem' in typed) return picked
    if (typed.made) created.value = [...created.value, typed.label]
    return pickedWith(picked, typed.label)
  }

  function labelPart(part: PartKey, picked: readonly RecordId[]): void {
    partLabels.value = { ...partLabels.value, [part]: picked }
  }

  function eventPart(part: PartKey, event: EventChoice): void {
    partEvents.value = { ...partEvents.value, [part]: event }
  }

  /**
   * The choices of a part's event under its category: first the event its day gives it, then each event, newest first, and no
   * event. Two events of one name read apart by their days.
   */
  function eventItems(filedUnder: string | null): { label: string; value: EventChoice }[] {
    const on = day()
    const side = sideOf(store.state.workbook?.categories.find((candidate) => candidate.id === filedUnder) ?? null)
    const byDays = on === null ? null : eventMembership(events.value)({ event: BY_DAYS }, on, side)
    const named = events.value.find((candidate) => candidate.id === byDays)
    const twin = (name: string): boolean => events.value.filter((candidate) => candidate.name === name).length > 1
    return [
      { label: named === undefined ? words.edit.byDaysNone : words.edit.byDays(named.name), value: BY_DAYS },
      ...events.value.map((candidate) => ({ label: twin(candidate.name) ? `${candidate.name} · ${dayRangeLabel(candidate.days)}` : candidate.name, value: candidate.id })),
      { label: words.edit.noEvent, value: OUT_OF_EVENTS },
    ]
  }

  /** Starts the parts over with what they open with, and forgets the labels typed before. */
  function start(parts: readonly OpenedPart[]): void {
    partLabels.value = Object.fromEntries(parts.map(({ part, labels }) => [part, labels]))
    partEvents.value = Object.fromEntries(parts.map(({ part, event }) => [part, event]))
    forget()
  }

  /** Forgets the labels typed before and why a name made none, as a page fills its parts again from what they hold. */
  function forget(): void {
    created.value = []
    labelRefused.value = null
  }

  /** Gives each part not seen yet what it opens with, and leaves the others as they are. */
  function addParts(parts: readonly OpenedPart[]): void {
    const added = parts.filter(({ part }) => !(part in partEvents.value))
    if (added.length === 0) return
    partLabels.value = { ...partLabels.value, ...Object.fromEntries(added.map(({ part, labels }) => [part, labels])) }
    partEvents.value = { ...partEvents.value, ...Object.fromEntries(added.map(({ part, event }) => [part, event])) }
  }

  /** Forgets the labels and event of parts taken off, so they read as never opened. */
  function dropParts(parts: readonly PartKey[]): void {
    const dropped = new Set(parts.map(String))
    const kept = <T>(byPart: Readonly<Record<PartKey, T>>): Record<PartKey, T> => Object.fromEntries(Object.entries(byPart).filter(([part]) => !dropped.has(part)))
    partLabels.value = kept(partLabels.value)
    partEvents.value = kept(partEvents.value)
  }

  /** Adds, in the write, the labels typed in the dialog that something it writes carries. */
  function addCarried(unit: UnitOfWork, carried: ReadonlySet<RecordId>): void {
    created.value.filter((label) => carried.has(label.id)).forEach((label) => addLabel(unit, label))
  }

  return { labelChoices, labelling, labelRefused, partLabels, partEvents, events, withTyped, labelPart, eventPart, eventItems, start, forget, addParts, dropParts, addCarried }
}

/** Whether a part carries a label or an event choice other than its day's, which keeps a receipt line's fields for them open. */
export function holdsChoices({ labels, event }: PartChoices): boolean {
  return labels.length > 0 || event !== BY_DAYS
}

/** The labels and events of one dialog's parts, which `LabelsAndEventFields` reads and adds typed labels to. */
export type LabelsAndEvents = ReturnType<typeof useLabelsAndEvents>
