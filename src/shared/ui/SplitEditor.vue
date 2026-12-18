<script setup lang="ts" generic="Cents extends number, Held">
import { computed, useId } from 'vue'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UTooltip from '@nuxt/ui/components/Tooltip.vue'

import { amountForTyping } from '../money/typedAmount'
import MoneyInput from './MoneyInput.vue'
import SplitPart from './SplitPart.vue'
import { restIsOver, restOfFields, splitField } from './splitFields'
import { TONE_ICONS } from './toneText'
import type { SplitField, TypedCents } from './splitFields'
import { words } from './words'

/** The parts of a whole, each an amount or the one part that takes what the others leave, with a category and a note each. A whole that follows its parts has every part an amount. */
const parts = defineModel<SplitField<Held>[]>({ required: true })

const props = defineProps<{
  /** What the whole is, said before its figure above the parts. */
  wholeLabel: string
  /** The whole read above zero, as each part is typed, or null when the whole is what the parts add up to, so no part takes the rest. */
  whole: Cents | null
  typed: TypedCents<Cents>
  /** Whether saving was tried, which shows each field's error. */
  tried: boolean
  categoryError: (field: SplitField<Held>) => string | null
  /** Why the parts cannot be saved, shown once saving was tried, as is a rest of nothing. */
  refusal?: string | null
  /** Whether a part's `part` fields fold behind More, as a receipt line's do while they hold nothing. Left out, they all show. */
  partFolded?: (field: SplitField<Held>) => boolean
}>()

defineSlots<{
  whole(): unknown
  /** The part's category picker, which binds `invalid` to its `highlight` while the part's category error shows. */
  category(scope: { field: SplitField<Held>; place: number; invalid: boolean }): unknown
  rest(scope: { cents: Cents }): unknown
  /** More of a part's fields under its category, such as who it counts under. */
  beside?(scope: { field: SplitField<Held>; place: number }): unknown
  /** Shortcuts above the parts that set them all at once. */
  tools?(): unknown
  /** More fields of a part under its note, such as the labels it carries. */
  part?(scope: { field: SplitField<Held>; place: number }): unknown
}>()

const twoPartsId = useId()
const rest = computed(() => (props.whole === null ? null : restOfFields(props.whole, parts.value, props.typed)))
const over = computed(() => restIsOver(rest.value, props.tried))
const shownRefusal = computed(() => (over.value ? words.split.refusals.over : props.tried ? (props.refusal ?? null) : null))

function shownCategoryError(field: SplitField<Held>): string | null {
  return props.tried ? props.categoryError(field) : null
}

function amountError(field: SplitField<Held>): string | null {
  if (field.rest) return null
  const amount = props.typed(field.amount)
  return amount === null || amount <= 0 ? words.split.anAmount : null
}

function addPart(): void {
  parts.value = [...parts.value, splitField<Held>('', '', '', false)]
}

/** Takes the part off. When it was the rest, the last part left takes the rest instead. */
function removePart(id: number): void {
  const kept = parts.value.filter((field) => field.id !== id)
  const last = kept[kept.length - 1]
  if (last !== undefined && props.whole !== null && !kept.some((field) => field.rest)) {
    last.rest = true
    last.amount = ''
  }
  parts.value = kept
}

/** Makes the part the rest. The part that was the rest keeps the figure it showed, so nothing typed or shown is lost. */
function takeRest(id: number): void {
  const shown = rest.value ?? 0
  for (const field of parts.value) {
    if (field.rest) field.amount = shown > 0 ? amountForTyping(shown) : ''
    field.rest = field.id === id
    if (field.rest) field.amount = ''
  }
}
</script>

<template>
  <div class="flex flex-col gap-4">
    <p class="flex items-baseline justify-between gap-3 type-body" data-testid="split-whole">
      <span class="text-toned">{{ wholeLabel }}</span>
      <span class="font-medium"><slot name="whole" /></span>
    </p>
    <div v-if="$slots.tools" class="flex flex-wrap gap-2" data-testid="split-tools">
      <slot name="tools" />
    </div>
    <ol class="flex flex-col gap-5" :aria-label="words.split.parts">
      <SplitPart
        v-for="(field, index) in parts"
        :key="field.id"
        :place="index + 1"
        :category-error="shownCategoryError(field)"
        :figure="field.rest && rest !== null ? { label: words.split.rest, live: true, over, testid: 'split-rest' } : null"
        :more-folded="partFolded?.(field) ?? false"
        :data-rest="field.rest"
      >
        <template #remove>
          <UButton
            icon="i-lucide-x"
            color="neutral"
            variant="ghost"
            :disabled="parts.length <= 2"
            :aria-label="words.split.removePart(index + 1)"
            :aria-describedby="parts.length <= 2 ? twoPartsId : undefined"
            data-testid="split-part-remove"
            @click="removePart(field.id)"
          />
        </template>
        <template v-if="rest !== null" #figure>
          <slot name="rest" :cents="rest" />
        </template>
        <template #amount>
          <UFormField :label="words.split.amount" :error="(tried && amountError(field)) || false">
            <div class="flex gap-1">
              <MoneyInput v-model="field.amount" :placeholder="words.split.amountPlaceholder" :aria-label="words.split.amountOf(index + 1)" class="w-full" data-testid="split-part-amount" />
              <UTooltip v-if="whole !== null" :text="words.split.takeRest(index + 1)">
                <UButton icon="i-lucide-equal" color="neutral" variant="ghost" :aria-label="words.split.takeRest(index + 1)" data-testid="split-part-take-rest" @click="takeRest(field.id)" />
              </UTooltip>
            </div>
          </UFormField>
        </template>
        <template #category>
          <slot name="category" :field="field" :place="index + 1" :invalid="shownCategoryError(field) !== null" />
        </template>
        <template v-if="$slots.beside" #beside>
          <slot name="beside" :field="field" :place="index + 1" />
        </template>
        <template #note>
          <UInput v-model="field.note" :placeholder="words.split.notePlaceholder" class="w-full" data-testid="split-part-note" />
        </template>
        <template v-if="$slots.part" #more>
          <slot name="part" :field="field" :place="index + 1" />
        </template>
      </SplitPart>
    </ol>
    <p v-if="parts.length <= 2" :id="twoPartsId" class="type-caption" data-testid="split-two-parts">{{ words.split.twoParts }}</p>
    <UButton :label="words.split.addPart" icon="i-lucide-plus" color="neutral" variant="outline" class="self-start" data-testid="split-add-part" @click="addPart" />
    <UAlert v-if="shownRefusal !== null" :icon="TONE_ICONS.error" color="error" variant="subtle" :title="shownRefusal" data-testid="split-refusal" />
  </div>
</template>
