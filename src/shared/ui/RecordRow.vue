<script setup lang="ts">
/**
 * A table row that stands for a record and opens its page on a tap anywhere on the row, or a card in a list that stands in for
 * such a row on a phone. The link in its heading cell or its title stays the row's one link, so the keyboard, a screen
 * reader and Open in new tab use it. A control or a cell's own link inside the row works only itself, and a modified
 * click or a click that ends a text selection opens nothing. While rows are being picked, a table row starts with its box
 * and a tap anywhere on it picks it instead. From 640 px the box takes the height of a one-line row, so two rows' boxes never overlap. With `menu`, a long press or a right click asks for the row's actions.
 */
import { computed } from 'vue'
import { useRouter, type RouteLocationRaw } from 'vue-router'

import PickBox from './PickBox.vue'
import { clickOpensRecord } from './recordRow'
import { useMenuPress } from './rowMenu'
import { words } from './words'

const props = withDefaults(
  defineProps<{
    /** The record the row opens, or null for a row that opens nothing, such as a total or a cash line. */
    to?: RouteLocationRaw | null
    /** `li` for a card in a list that stands in for the table's row where the table does not fit. */
    as?: 'tr' | 'li'
    /** Whether a table row is picked while rows are being picked, or null while it is not being picked. */
    picked?: boolean | null
    /** Whether the row cannot be picked while the others can, so its box stays dashed and a tap does nothing. */
    unpickable?: boolean
    /** What the row's box reads to a screen reader, such as the record's name. */
    pickName?: string
    /** Whether a long press or a right click on the row emits `menu`, so its table opens the row's actions in a `RowMenu`. */
    menu?: boolean
  }>(),
  { to: null, as: 'tr', picked: null, unpickable: false, pickName: '', menu: false },
)

const emit = defineEmits<{ pick: []; menu: [] }>()
const menuPress = useMenuPress(() => {
  emit('menu')
  return true
})

const router = useRouter()
const picking = computed(() => props.picked !== null && props.as === 'tr')
const pressable = computed(() => (picking.value ? !props.unpickable : props.to !== null))

function press(event: MouseEvent): void {
  const row = event.currentTarget
  if (!pressable.value || row === null || !clickOpensRecord(event, row)) return
  if (picking.value) emit('pick')
  else if (props.to !== null) void router.push(props.to)
}
</script>

<template>
  <component
    :is="as"
    v-bind="menu ? menuPress : {}"
    :data-record-row="to !== null && !picking ? '' : undefined"
    :data-opens-nothing="to !== null ? undefined : ''"
    :class="{ 'cursor-pointer transition-colors hover:bg-elevated': pressable, 'row-press': menu }"
    @click="press"
  >
    <td v-if="picking" class="w-0 align-top">
      <button
        type="button"
        role="checkbox"
        :aria-checked="picked === true"
        :aria-label="words.selection.pick(pickName)"
        :disabled="unpickable"
        class="-m-3 flex size-11 items-center justify-center disabled:cursor-not-allowed sm:-m-2 sm:size-9"
        data-testid="list-row-pick"
        @click="emit('pick')"
      >
        <PickBox :picked="picked === true" :unpickable="unpickable" />
      </button>
    </td>
    <slot />
  </component>
</template>
