import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { ComponentPublicInstance, Ref } from 'vue'
import { defaultRangeExtractor, useWindowVirtualizer } from '@tanstack/vue-virtual'
import type { Range } from '@tanstack/vue-virtual'

/** A list of up to this many items renders whole, since its rows cost little and the browser's own find and scroll keep working on it. */
export const WHOLE_UP_TO = 100

/** How many items render beyond each edge of the window, so a quick scroll meets rows already drawn. */
const OVERSCAN = 6

/**
 * The items of a list to render: every one of a short list, and otherwise those in the window with a few beyond, stretched to reach
 * the item that holds the keyboard's focus, so the focused row never unmounts under the person using it. The heading of the group
 * the window starts in renders too, so a sticky heading stays at the top through its whole group.
 */
export function renderedIndexes(range: Range, focused: number | null, headingOf: (index: number) => number | null = () => null): number[] {
  if (range.count <= WHOLE_UP_TO) return Array.from({ length: range.count }, (_, index) => index)
  const shown = defaultRangeExtractor(range)
  if (shown.length === 0) return shown
  const kept = focused !== null && focused < range.count ? [focused] : []
  const first = Math.min(shown[0]!, ...kept)
  const last = Math.max(shown.at(-1)!, ...kept)
  const stretched = Array.from({ length: last - first + 1 }, (_, index) => first + index)
  const heading = headingOf(range.startIndex)
  return heading === null || heading >= first ? stretched : [heading, ...stretched]
}

/** The index of the list item that holds the keyboard's focus, from the `data-index` each item carries, or null while focus is elsewhere. */
export function useFocusedItem() {
  const focused = ref<number | null>(null)
  return {
    focused,
    focusIn(event: FocusEvent): void {
      const item = event.target instanceof Element ? event.target.closest('[data-index]') : null
      focused.value = item === null ? null : Number(item.getAttribute('data-index'))
    },
    focusOut(event: FocusEvent): void {
      const list = event.currentTarget
      if (!(list instanceof Element) || !(event.relatedTarget instanceof Node) || !list.contains(event.relatedTarget)) focused.value = null
    },
  }
}

export interface VirtualRowsOptions {
  /** A key for each item that stays with its record, so a row keeps its measured height when the list around it changes. */
  readonly keys: () => readonly string[]
  /** A first guess at an item's height in px, before it is measured. */
  readonly estimate: (index: number) => number
  /** The element the items start at: its top edge, or its bottom edge for a table's head. */
  readonly start: Readonly<Ref<Element | null>>
  readonly startEdge?: () => 'top' | 'bottom'
  /** The index of the heading over an item, for a list whose headings are items of their own. */
  readonly headingOf?: (index: number) => number | null
}

/**
 * A long list that renders only the items near the window as the page scrolls, with the room the others take above and below, so
 * a year of entries scrolls as one list. Each rendered item carries `data-index` and the `measure` ref, so items of any height,
 * such as a split entry or a day under its heading, take their own room. The list binds `focusIn` and `focusOut`. A list given
 * `headingOf` renders each item's `gap` as room before it, and puts a sticky heading in an element that spans its whole group.
 */
export function useVirtualRows(options: VirtualRowsOptions) {
  const { focused, focusIn, focusOut } = useFocusedItem()
  const margin = ref(0)

  function measureMargin(): void {
    const element = options.start.value
    if (element === null) return
    const box = element.getBoundingClientRect()
    margin.value = Math.round((options.startEdge?.() === 'bottom' ? box.bottom : box.top) + window.scrollY)
  }

  const virtualizer = useWindowVirtualizer(
    computed(() => {
      const kept = focused.value
      const keys = options.keys()
      return {
        count: keys.length,
        estimateSize: options.estimate,
        getItemKey: (index: number) => keys[index] ?? index,
        overscan: OVERSCAN,
        scrollMargin: margin.value,
        rangeExtractor: (range: Range) => renderedIndexes(range, kept, options.headingOf),
        onChange: measureMargin,
      }
    }),
  )

  /** A new list, such as another month or a search, starts with no kept item, since its indexes name other records. */
  watch(options.keys, () => (focused.value = null))
  watch(options.start, measureMargin, { flush: 'post' })

  let observer: ResizeObserver | undefined
  onMounted(() => {
    measureMargin()
    observer = new ResizeObserver(measureMargin)
    observer.observe(document.body)
  })
  onBeforeUnmount(() => observer?.disconnect())

  /** Each rendered item with the room in px of the items not rendered between it and the one before, which only a kept heading leaves. */
  const items = computed(() => virtualizer.value.getVirtualItems().map((item, place, all) => ({ ...item, gap: place === 0 ? 0 : Math.max(0, item.start - all[place - 1]!.end) })))
  const before = computed(() => Math.max(0, (items.value[0]?.start ?? margin.value) - margin.value))
  const after = computed(() => Math.max(0, virtualizer.value.getTotalSize() + margin.value - (items.value.at(-1)?.end ?? margin.value)))

  return {
    items,
    /** The room in px of the items not rendered above the first one and below the last. */
    before,
    after,
    measure(target: Element | ComponentPublicInstance | null): void {
      const root: unknown = target instanceof Element ? target : target?.$el
      // A component with more than one root, such as ListRow, gives the empty text node that opens them, so its first element is the item.
      const element = root instanceof Text ? root.nextElementSibling : root
      if (element instanceof Element) virtualizer.value.measureElement(element)
    },
    focusIn,
    focusOut,
  }
}
