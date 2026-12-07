<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

import type { ShownAmount } from '../money/moneyFormat'
import type { SwatchMark } from './ChartLegend.vue'

/** A record a fact names, which opens that record's page. */
export interface FactLink {
  readonly text: string
  readonly to: RouteLocationRaw
}

export type Fact = {
  readonly label: string
  readonly caption?: string
  /** A second line under the caption, such as your part of a figure you share. */
  readonly note?: string
  /** The label's language when it is not the screen's, such as `hr` for a Croatian form's field name. */
  readonly lang?: string
  /** A key beside the label, in any CSS colour, when the fact names a part of a chart or a meter. */
  readonly swatch?: { readonly colour: string; readonly mark?: SwatchMark }
  /** Takes the whole row and reads as text, line by line, for a list or a sentence such as IBANs, an address or a note. */
  readonly wide?: boolean
  /** The records the value names, such as an account or labels, each a link to its page. The value is their names in a row. */
  readonly links?: readonly FactLink[]
} & ({ readonly value: string; readonly amount?: undefined } | { readonly amount: ShownAmount; readonly value?: undefined })
</script>

<script setup lang="ts" generic="Shown extends Fact">
import { computed } from 'vue'

import DrillLink from './DrillLink.vue'
import MoneyText from './MoneyText.vue'

/**
 * Labelled figures two to a row, and all in one row once the space around them fits them, with a wide fact on a row of its own.
 * A fact's amount shows as `MoneyText`, a fact that names records links each to its page, and the value slot draws a value that
 * is not a figure, such as a chip or a key.
 */
const props = defineProps<{
  facts: readonly Shown[]
  /** Whether the values read as running text, as a record's details do on its page, rather than as figures. */
  text?: boolean
}>()
const slots = defineSlots<{ value?: (props: { fact: Shown }) => unknown }>()

const columns = computed(() => {
  const narrow = props.facts.filter((fact) => fact.wide !== true).length
  return narrow >= 4 ? '@lg:grid-cols-4' : narrow === 3 ? '@sm:grid-cols-3' : ''
})
</script>

<template>
  <div class="@container">
    <dl class="grid grid-cols-2 gap-x-4 gap-y-3" :class="columns">
      <div v-for="(fact, place) in facts" :key="place" class="min-w-0" :class="{ 'col-span-full': fact.wide }">
        <dt class="flex items-center gap-1.5 type-caption" :lang="fact.lang">
          <span v-if="fact.swatch" class="swatch" :class="`swatch-${fact.swatch.mark ?? 'bar'}`" :style="{ '--swatch': fact.swatch.colour }" aria-hidden="true" />
          {{ fact.label }}
        </dt>
        <dd v-if="slots.value" class="mt-0.5"><slot name="value" :fact="fact" /></dd>
        <dd v-else-if="fact.links" class="mt-0.5 type-body break-words">
          <template v-for="(link, linkPlace) in fact.links" :key="linkPlace">
            <template v-if="linkPlace > 0">, </template>
            <!-- On a phone the padding makes the link at least 44 px tall and the margin keeps its lines their text's height, so a name that wraps never runs into the caption. -->
            <DrillLink kind="record" :to="link.to" marked class="text-highlighted max-sm:-my-3 max-sm:min-h-0 max-sm:py-3" data-testid="fact-link">{{ link.text }}</DrillLink>
          </template>
        </dd>
        <dd v-else-if="fact.amount" class="mt-0.5" :class="text ? 'type-body' : 'type-figure-secondary'"><MoneyText v-bind="fact.amount" /></dd>
        <dd v-else-if="fact.wide" class="mt-0.5 max-w-prose type-body break-words whitespace-pre-line">{{ fact.value }}</dd>
        <dd v-else class="mt-0.5" :class="text ? 'type-body break-words whitespace-pre-line' : 'type-figure-secondary'">{{ fact.value }}</dd>
        <dd v-if="fact.caption" class="mt-0.5 type-caption">{{ fact.caption }}</dd>
        <dd v-if="fact.note" class="type-caption">{{ fact.note }}</dd>
      </div>
    </dl>
  </div>
</template>
