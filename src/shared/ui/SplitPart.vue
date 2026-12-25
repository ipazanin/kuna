<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'

import { words } from './words'

/** One part of a split as a list item: its Part heading, its amount, its category, its note and any more fields, laid out the same wherever parts are edited. */
const props = defineProps<{
  /** The part's place in the split, from 1. */
  place: number
  /** Why the part's category does not do, shown on its field, or null. */
  categoryError?: string | null
  /**
   * An amount nobody types, such as the rest or one a receipt printed, shown as its label over the `figure` slot in place of the
   * `amount` slot. `live` reads changes out, `over` shows it in red and `testid` names the figure.
   */
  figure?: { readonly label: string; readonly live?: boolean; readonly over?: boolean; readonly testid: string } | null
  /** A category the part cannot change, such as one a loan link fixed, shown as text under the Category label in place of the `category` slot. */
  fixedCategory?: string | null
  /** A note the part cannot change, shown as text under the Note label in place of the `note` slot. */
  fixedNote?: string | null
  /** Hides the `more` slot behind a More button, as a receipt line's labels and event while they hold nothing. */
  moreFolded?: boolean
}>()

defineSlots<{
  /** A control beside the heading, such as Remove. */
  remove?(): unknown
  /** The part's amount field with its label, unless `figure` is given. */
  amount?(): unknown
  /** The figure of an amount nobody types, under the label `figure` gives. */
  figure?(): unknown
  /** The part's category picker, under the Category label, unless `fixedCategory` is given. */
  category?(): unknown
  /** More fields under the category, such as who the part counts under. */
  beside?(): unknown
  /** The part's note, under the Note label, unless `fixedNote` is given. */
  note?(): unknown
  /** More fields under the note, such as the labels the part carries. */
  more?(): unknown
}>()

const figureLabel = useId()
const moreId = useId()
/**
 * More shows on a part that starts folded and stays, and once pressed it alone opens and closes the fields. A part that starts
 * open keeps its fields in sight when their values are cleared. Either way nothing jumps while the person picks or clears a value.
 */
const foldable = props.moreFolded
const moreOpened = ref<boolean | null>(null)
const moreShown = computed(() => moreOpened.value ?? !props.moreFolded)

watch(
  () => props.moreFolded,
  (folded) => {
    if (folded && !foldable && moreOpened.value === null) moreOpened.value = true
  },
)
</script>

<template>
  <li class="grid items-start gap-x-3 gap-y-2 border-b border-default pb-5 sm:grid-cols-[9rem_minmax(0,1fr)]" data-testid="split-part">
    <div class="col-span-full flex items-center justify-between gap-3" :class="{ 'min-h-11 sm:min-h-8': $slots.remove }">
      <h3 class="font-semibold type-card-title" data-testid="split-part-heading">{{ words.split.part(place) }}</h3>
      <slot name="remove" />
    </div>
    <UFormField v-if="figure">
      <template #label>
        <span :id="figureLabel">{{ figure.label }}</span>
      </template>
      <p
        :role="figure.live ? 'status' : undefined"
        :aria-live="figure.live ? 'polite' : undefined"
        :aria-labelledby="figure.live ? figureLabel : undefined"
        class="flex min-h-8 items-center font-medium"
        :class="figure.over ? 'text-error' : 'text-highlighted'"
        :data-testid="figure.testid"
      >
        <slot name="figure" />
      </p>
    </UFormField>
    <slot v-else name="amount" />
    <UFormField v-if="fixedCategory != null" :label="words.split.category">
      <p class="flex min-h-8 items-center text-highlighted" data-testid="split-part-fixed-category">{{ fixedCategory }}</p>
    </UFormField>
    <UFormField v-else :label="words.split.category" :error="categoryError ?? false">
      <slot name="category" />
    </UFormField>
    <div v-if="$slots.beside" class="sm:col-start-2">
      <slot name="beside" />
    </div>
    <UFormField v-if="fixedNote != null" :label="words.split.note" class="col-span-full">
      <p class="flex min-h-8 items-center text-highlighted" data-testid="split-part-fixed-note">{{ fixedNote }}</p>
    </UFormField>
    <UFormField v-else-if="$slots.note" :label="words.split.note" class="col-span-full">
      <slot name="note" />
    </UFormField>
    <div v-if="$slots.more" class="col-span-full flex flex-col items-start gap-2">
      <UButton
        v-if="foldable"
        :label="words.split.more"
        :aria-label="words.split.moreOf(place)"
        :trailing-icon="moreShown ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
        color="neutral"
        variant="outline"
        size="sm"
        :aria-expanded="moreShown"
        :aria-controls="moreShown ? moreId : undefined"
        data-testid="split-part-more"
        @click="moreOpened = !moreShown"
      />
      <div v-if="moreShown" :id="moreId" class="w-full">
        <slot name="more" />
      </div>
    </div>
  </li>
</template>
