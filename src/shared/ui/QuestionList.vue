<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

/** One thing the list asks about: the row in the app's words, a line under it, and the choice so far. */
export interface QuestionItem<Value extends string> {
  readonly key: string
  readonly row: string
  readonly caption: string
  /** A further line under the caption, such as the row this one looks like. */
  readonly note?: string
  /** The page of the record the note names, such as the entry a held row looks like, which makes the note a link. A row with a `page` keeps its note plain, so the row has one link. */
  readonly noteTo?: RouteLocationRaw
  readonly choice: Value
  /** Choices of its own, in place of the list's, as when the row it was asked against is gone. */
  readonly options?: readonly { readonly value: Value; readonly label: string }[]
  /** The page of the record the row stands for, which a tap on its words opens, left out for a row that is no record yet. */
  readonly page?: RouteLocationRaw
}
</script>

<script setup lang="ts" generic="Value extends string, Item extends QuestionItem<Value>">
import ChoiceButtons from './ChoiceButtons.vue'
import DrillLink from './DrillLink.vue'
import ListRow from './ListRow.vue'

/**
 * A list of rows that each ask for one of a few choices, under an optional heading and an intro, with an optional figure in a column beside each row's words.
 * The details slot draws the lines under a row's caption its own way, in place of its note, and the action slot puts a
 * link button on a line of its own under a row's choices, such as one that answers the row another way.
 */
defineProps<{
  items: readonly Item[]
  options: readonly { readonly value: Value; readonly label: string }[]
  /** What each choice is about, read out as its group's name. */
  label: string
  intro: string
  /** Left out inside a card whose title already names the rows. */
  heading?: string
  /** The row whose answer is being written and the choice it took, which shows busy and pressed until the write lands. */
  saving?: { readonly key: string; readonly choice: Value } | null
}>()
const emit = defineEmits<{ answer: [key: string, choice: Value] }>()
defineSlots<{ amount?: (props: { item: Item }) => unknown; details?: (props: { item: Item }) => unknown; action?: (props: { item: Item }) => unknown }>()
</script>

<template>
  <section class="flex flex-col gap-1" data-testid="questions">
    <h3 v-if="heading" class="type-card-title">{{ heading }}</h3>
    <p class="type-caption">{{ intro }}</p>
    <ul class="row-list flex flex-col divide-y divide-default">
      <ListRow v-for="item in items" :key="item.key" :title="item.row" :caption="item.caption" :page="item.page" flush data-testid="question">
        <template v-if="item.note || $slots.details" #details>
          <slot name="details" :item="item">
            <DrillLink v-if="item.noteTo && !item.page" kind="record" :to="item.noteTo" marked class="break-words type-caption" data-testid="question-note">{{ item.note }}</DrillLink>
            <span v-else class="break-words type-caption" data-testid="question-note">{{ item.note }}</span>
          </slot>
        </template>
        <template v-if="$slots.amount" #amount>
          <slot name="amount" :item="item" />
        </template>
        <div :class="$slots.action ? 'flex flex-col items-start gap-1' : 'contents'">
          <ChoiceButtons
            :model-value="saving?.key === item.key ? saving.choice : item.choice"
            :options="item.options ?? options"
            :label="label"
            :busy="saving?.key === item.key ? saving.choice : null"
            data-testid="question-choice"
            @update:model-value="emit('answer', item.key, $event)"
          />
          <slot name="action" :item="item" />
        </div>
      </ListRow>
    </ul>
  </section>
</template>
