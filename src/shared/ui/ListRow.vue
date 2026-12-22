<script setup lang="ts">
/** One row of a list: what it is, its amount in a column of its own beside the title, and the lines under it running on under the amount. A row that asks something of a person offers its actions underneath, starting under its words, a control that acts on the row's words, such as Copy, sits beside them, and a row that opens a page ends with an arrow on the title's line, beside its amount and before its trailing control when it has one. In a `row-list` with such a row, a row that opens nothing leaves the arrow's column empty. While rows are being picked, the row is a checkbox as a whole and hides its actions and its trailing control. With `menu`, a long press or a right click asks for the row's actions. */
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import UIcon from '@nuxt/ui/components/Icon.vue'

import PickBox from './PickBox.vue'
import { useMenuPress } from './rowMenu'

type RowProps = {
  /** Whether a long press or a right click on the row emits `menu`, so its list opens the row's actions in a `RowMenu`. */
  menu?: boolean
  title: string
  caption?: string
  /** Whether the title reads quieter, as for a row that is already in the books. */
  quiet?: boolean
  /** Whether the row sits inside padding of its own, as in a card's body, rather than spanning the card with its gutter. */
  flush?: boolean
  /** Whether the row is one of the lines under the row before it, such as an entry of a shared cost, which reads in caption size, sits closer and starts its words under that row's title past its lead. While rows are being picked, one that is also unpickable keeps the box's room but shows no box. */
  nested?: boolean
} & (
  | {
      /** The element, `li` when left out. */
      as?: 'li' | 'div'
      to?: never
      /** Whether a tap on the row opens it, emitting `open`, while its trailing control stays its own. It then takes no actions underneath. */
      opens?: boolean
      /** The page a tap on the row's words opens, as a link that ends with the arrow, while its trailing control and its actions underneath stay their own and picking still makes the row a checkbox. */
      page?: RouteLocationRaw | undefined
      /** Whether the row is picked while rows are being picked, or null while it is not being picked. */
      picked?: boolean | null
      /** Whether the row cannot be picked while the others can, so its box stays dashed and a tap does nothing. */
      unpickable?: boolean
      disabled?: never
    }
  | {
      /** A row that opens or expands as a whole, which then takes no actions underneath and cannot be picked, since its pick box would be a button inside a button. */
      as: 'button'
      to?: never
      opens?: never
      page?: never
      picked?: never
      unpickable?: never
      disabled?: boolean
    }
  | {
      as?: never
      /** The page the whole row opens, which then takes no actions underneath. */
      to: RouteLocationRaw
      opens?: never
      page?: never
      picked?: never
      unpickable?: never
      disabled?: never
    }
)

const props = withDefaults(defineProps<RowProps>(), { menu: false, caption: '', quiet: false, flush: false, nested: false, opens: false, picked: null, unpickable: false })
const emit = defineEmits<{ pick: []; open: []; menu: [] }>()
const menuPress = useMenuPress(() => {
  emit('menu')
  return true
})
const slots = defineSlots<{
  caption?: () => unknown
  details?: () => unknown
  amount?: () => unknown
  /** The title when it needs markup, such as a rule's id in the identifier style. The `title` prop still names the row. */
  title?: () => unknown
  /** A dot-sized mark before the title on its first line, such as a category's dot. */
  lead?: () => unknown
  /** A control at the end of the row, beside its words: on the title's line in a row that `opens`, such as an entry's receipt camera, and centred against the words in a plain row, such as a Copy button beside a value. A row that opens a page or is a button takes none. */
  trailing?: () => unknown
  default?: () => unknown
}>()

const picking = computed(() => props.picked !== null)
/** Whether the row's words sit in a button or a link of their own inside the row, which a tap on them presses. */
const pressable = computed(() => picking.value || props.opens || props.page !== undefined)
/** Whether the row's words are a link to the row's page, which picking turns back into a checkbox. */
const linksPage = computed(() => props.page !== undefined && !picking.value)
/** Whether the row stands out of the picking, as the lines under a row that cannot be picked either: no box shows and the row is no checkbox. */
const outOfPicking = computed(() => picking.value && props.nested && props.unpickable)
/** Whether the row opens no page and nothing in place while it is not being picked, which the visual check allows only for the rows it names. */
const opensNothing = computed(() => props.as !== 'button' && props.to === undefined && props.page === undefined && !props.opens && !picking.value)
/** The gutter that starts a line under the row's title past its lead, as the words of a nested row do. */
const pastLead = computed(() => (props.flush ? 'ps-5.5' : 'ps-9.5 pe-4 sm:ps-10.5 sm:pe-5'))
const gutter = computed(() => {
  if (props.nested) return pastLead.value
  return props.flush ? '' : 'px-4 sm:px-5'
})
const height = computed(() => (props.nested ? 'py-1.5' : 'py-3'))
const titleLook = computed(() => (props.nested ? 'type-caption' : props.quiet ? 'type-aside' : 'type-row-title'))

/** Whether the row draws a trailing control, which a link or a button row cannot hold and picking hides. A function, since a slot's presence is not reactive. */
function trails(): boolean {
  return slots.trailing !== undefined && props.to === undefined && props.as !== 'button' && !picking.value
}

/** Whether the row draws its actions underneath: in a plain row, in a button row, and under the words of a row that links its page while it is not being picked. */
function actsUnder(): boolean {
  return slots.default !== undefined && props.to === undefined && (!pressable.value || linksPage.value)
}

/** Whether the actions sit under a link of the row's words, so only the words light up on hover and the actions keep the row's gutter. */
function linkActs(): boolean {
  return linksPage.value && actsUnder()
}

/** Whether the row lights up as a whole on hover while only its words are the link or the button, which then stretches over the row so a press anywhere it lights opens it. */
function litWhole(): boolean {
  return (props.opens || props.page !== undefined) && !picking.value && !linkActs()
}

/** The gutter of the actions under a link of the row's words, which start under its title, past a lead such as a category's dot. */
function actionsGutter(): string {
  return slots.lead !== undefined && !props.nested ? pastLead.value : gutter.value
}

function press(): void {
  if (picking.value) {
    if (!props.unpickable) emit('pick')
  } else emit('open')
}
</script>

<template>
  <component
    :is="to === undefined ? (as ?? 'li') : RouterLink"
    v-bind="{ ...(to === undefined ? { type: as === 'button' ? 'button' : undefined, disabled } : { to }), ...(menu ? menuPress : {}) }"
    :data-opens-nothing="opensNothing ? '' : undefined"
    data-list-row
    class="flex"
    :class="[
      { 'row-press': menu },
      to !== undefined ? 'items-start gap-3' : linkActs() ? 'flex-col' : pressable ? '' : 'flex-col gap-2',
      pressable ? '' : [height, gutter],
      { 'w-full text-start': as === 'button', 'focus-inset transition-colors not-disabled:hover:bg-elevated disabled:cursor-not-allowed': as === 'button' || to !== undefined },
      { 'relative transition-colors not-data-chat-tagged:hover:bg-elevated': litWhole() },
    ]"
  >
    <span :class="pressable ? 'flex min-w-0 flex-1 items-start' : trails() ? 'flex min-w-0 items-center gap-3' : 'contents'">
      <component
        :is="linksPage ? RouterLink : pressable ? 'button' : 'span'"
        v-bind="
          outOfPicking
            ? { type: 'button', disabled: true }
            : picking
              ? { type: 'button', role: 'checkbox', 'aria-checked': picked === true, disabled: unpickable, 'data-testid': 'list-row-pick' }
              : linksPage
                ? { to: page }
                : pressable
                  ? { type: 'button' }
                  : {}
        "
        class="flex items-start gap-3"
        :class="[
          { 'list-row-frame': to === undefined || $slots.amount },
          pressable ? ['focus-inset min-w-0 flex-1 text-start', linkActs() ? (nested ? 'pt-1.5 pb-1' : 'pt-3 pb-2') : height, gutter] : to !== undefined || trails() ? 'min-w-0 flex-1' : '',
          { 'transition-colors not-disabled:hover:bg-elevated disabled:cursor-not-allowed max-sm:min-h-11': picking },
          { 'transition-colors hover:bg-elevated': linkActs() },
          { 'after:absolute after:inset-0': litWhole() },
        ]"
        @click="pressable && !linksPage && press()"
      >
        <PickBox v-if="picking" :picked="picked === true" :unpickable="unpickable" :class="{ invisible: outOfPicking }" />
        <span v-if="$slots.lead" class="flex h-5 w-2.5 shrink-0 items-center" aria-hidden="true">
          <slot name="lead" />
        </span>
        <span class="list-row-lines min-w-0 flex-1" :data-past-lead="$slots.lead || nested ? '' : undefined">
          <span class="list-row-title break-words" :class="titleLook"
            ><slot name="title">{{ title }}</slot></span
          >
          <span v-if="$slots.amount" class="list-row-amount" :class="nested ? 'text-xs' : 'text-sm'">
            <slot name="amount" />
          </span>
          <span v-if="caption !== '' || $slots.caption" class="list-row-caption break-words type-caption">
            <slot name="caption">{{ caption }}</slot>
          </span>
          <span v-if="$slots.details" class="list-row-details flex flex-col gap-0.5">
            <slot name="details" />
          </span>
        </span>
        <span v-if="linksPage" class="flex shrink-0 items-center" :class="nested ? 'h-4' : 'h-5'" data-row-arrow>
          <UIcon name="i-lucide-chevron-right" class="size-4 text-muted" aria-hidden="true" />
        </span>
      </component>
      <span v-if="trails()" class="flex shrink-0 items-center empty:hidden" :class="pressable ? ['me-2 sm:me-3', { 'mt-3 h-5': !nested, '*:relative': litWhole() }] : ''">
        <slot name="trailing" />
      </span>
    </span>
    <span v-if="to !== undefined" class="flex h-5 shrink-0 items-center" data-row-arrow>
      <UIcon name="i-lucide-chevron-right" class="size-4 text-muted" aria-hidden="true" />
    </span>
    <div v-if="linkActs()" class="flex flex-col gap-2" :class="[nested ? 'pb-1.5' : 'pb-3', actionsGutter()]">
      <slot />
    </div>
    <slot v-else-if="actsUnder()" />
  </component>
</template>
