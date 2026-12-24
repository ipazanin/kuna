<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import UIcon from '@nuxt/ui/components/Icon.vue'

import { monthLabel } from '../../../../shared/calendar/monthLabel'
import { negateMoney } from '../../../../shared/money/money'
import { formatPercent } from '../../../../shared/money/moneyFormat'
import { pointsOfShare } from '../../../../shared/money/percent'
import CutText from '../../../../shared/ui/CutText.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { plural } from '../../../../shared/text/translation'
import { counterpartyGroupLink } from '../../counterparties/presentation/counterpartyLinks'
import { inSentence } from '../../settings/presentation/profitAndLossWords'
import { categoryLink } from '../../sorting/presentation/sortingLinks'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { namedCounterpartyKey } from '../../counterparties/domain/counterpartyIdentity'
import { isDefinedBucket } from '../../workbook/domain/bucket'
import type { DefinedBucket } from '../../workbook/domain/bucket'
import { useCategoryColours } from '../../workbook/presentation/categoryColours'
import type { GroupShare, TransactionGroup } from '../domain/transactionGroups'
import { words } from './words'

/**
 * The heading of one group of transactions. A category or a counterparty group folds from its arrow and opens its page from its
 * name. A month, and the rows with no category or no counterparty, have no page, so their whole heading is one button that folds.
 */
const props = defineProps<{
  group: TransactionGroup
  expanded: boolean
  bucketLabels: Readonly<Record<DefinedBucket, string>>
}>()

const emit = defineEmits<{
  toggle: []
}>()

const names = useDisplayNames()
const colours = useCategoryColours()

const rowCount = computed(() => plural(words.rows(props.group.rows.length), props.group.rows.length))

const bucketLabel = computed(() => {
  const shown = props.group
  if (shown.kind !== 'category') return ''
  return isDefinedBucket(shown.bucket) ? props.bucketLabels[shown.bucket] : words.unclassified
})

const share = computed<GroupShare | null>(() => (props.group.kind === 'month' ? null : props.group.share))

const shareWhole = computed(() => {
  switch (share.value?.of) {
    case 'income':
      return inSentence(props.bucketLabels.income)
    case 'cost':
      return words.group.wholes.cost
    case 'money-in':
      return words.group.wholes.moneyIn
    default:
      return words.group.wholes.moneyOut
  }
})

/** A category's swatch and bar wear its colour, or its bucket's. A counterparty has no colour of its own. */
const groupColour = computed(() => (props.group.kind === 'category' ? colours.value(props.group.category, props.group.bucket) : 'var(--chart-deemphasis)'))

const groupName = computed(() => {
  const shown = props.group
  if (shown.kind === 'month') return monthLabel(shown.month)
  if (shown.kind === 'category') return shown.category === '' ? words.noCategory : names.value.category(shown.category)
  return shown.label || words.noCounterparty
})

const ibans = computed(() => (props.group.kind === 'counterparty' ? props.group.ibans.join(', ') : ''))

/** A counterparty known by its IBAN alone still has a page. */
const page = computed<RouteLocationRaw | null>(() => {
  const shown = props.group
  if (shown.kind === 'category') return shown.category === '' ? null : categoryLink(shown.category)
  if (shown.kind === 'counterparty') return counterpartyGroupLink({ counterparty: namedCounterpartyKey(shown.key, shown.label, shown.ibans[0] ?? '') })
  return null
})
</script>

<template>
  <!-- A card narrower than a month's name and three figures on one line moves the figures under the name. Both lists that hold the heading are containers. -->
  <!-- Below 640 px the group's name wraps, since a phone cannot long press a control to read a cut name. -->
  <component
    :is="page ? 'div' : 'button'"
    class="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2.5 py-2.5 ps-3 pe-4 text-start text-[0.8125rem] text-highlighted @max-[44rem]:grid-cols-[auto_minmax(0,1fr)] @max-[44rem]:gap-y-1.5 @max-[44rem]:py-2"
    :class="{ 'transition-colors hover:bg-accented focus-inset': !page }"
    v-bind="page ? {} : { type: 'button', 'aria-expanded': expanded, 'data-testid': 'group-toggle', onClick: () => emit('toggle') }"
    data-group-heading
  >
    <component
      :is="page ? 'button' : 'span'"
      class="flex items-center"
      :class="{ '-my-2.5 -ms-3 self-stretch ps-3 pe-1 focus-inset @max-[44rem]:-my-2': page }"
      v-bind="page ? { type: 'button', 'aria-label': words.group.foldOf(groupName), 'aria-expanded': expanded, 'data-testid': 'group-toggle', onClick: () => emit('toggle') } : {}"
    >
      <UIcon name="i-lucide-chevron-down" class="size-4 text-muted transition-transform motion-reduce:transition-none" :class="{ '-rotate-90': !expanded }" aria-hidden="true" />
    </component>

    <span class="flex min-w-0 items-center gap-3 @max-[44rem]:gap-2">
      <span v-if="group.kind === 'category'" class="size-2 shrink-0 rounded-[2px]" :style="{ background: groupColour }" aria-hidden="true" />
      <DrillLink v-if="page" kind="record" :to="page" in-cell class="flex min-w-0 font-medium" data-testid="group-open">
        <CutText class="min-w-0 max-sm:break-words max-sm:whitespace-normal" data-testid="group-name">{{ groupName }}</CutText>
      </DrillLink>
      <CutText v-else class="min-w-0 font-medium max-sm:break-words max-sm:whitespace-normal" data-testid="group-name">{{ groupName }}</CutText>
      <span v-if="group.kind === 'category'" class="type-caption font-normal whitespace-nowrap">{{ bucketLabel }}</span>
      <span v-else-if="group.kind === 'month' && group.coverage !== 'complete'" class="inline-flex items-center gap-1.5 type-caption font-normal whitespace-nowrap">
        <span class="swatch swatch-hatched" :style="{ '--swatch': 'var(--chart-deemphasis)' }" aria-hidden="true" />
        {{ group.coverage === 'month-so-far' ? words.group.monthSoFar : words.group.partMonth }}
      </span>
      <CutText v-else-if="ibans" class="font-mono tracking-[-0.01em] type-caption min-w-12 shrink-[4] font-normal max-sm:flex-1">{{ ibans }}</CutText>
      <span class="figure shrink-0 type-caption font-normal whitespace-nowrap">{{ rowCount }}</span>
    </span>

    <span class="flex items-center justify-end gap-5 @max-[44rem]:col-start-2 @max-[44rem]:flex-wrap @max-[44rem]:justify-between @max-[44rem]:gap-x-3 @max-[44rem]:gap-y-1">
      <template v-if="group.kind === 'month'">
        <span class="inline-flex items-baseline gap-1.5">
          <span class="type-caption font-normal whitespace-nowrap">{{ bucketLabels.income }}</span>
          <MoneyText :cents="group.income" tone="flow" />
        </span>
        <span class="inline-flex items-baseline gap-1.5">
          <span class="type-caption font-normal whitespace-nowrap">{{ words.group.costs }}</span>
          <MoneyText :cents="negateMoney(group.cost)" tone="flow" />
        </span>
        <span class="inline-flex items-baseline gap-1.5">
          <span class="type-caption font-normal whitespace-nowrap">{{ words.group.net }}</span>
          <MoneyText :cents="group.net" tone="outcome" class="font-medium" />
        </span>
      </template>
      <template v-else>
        <span
          v-if="share"
          class="inline-flex w-34 items-center gap-2 @max-[44rem]:w-auto @max-[44rem]:max-w-40 @max-[44rem]:flex-1"
          :title="words.group.shareOf(formatPercent(share.fraction), shareWhole)"
        >
          <span class="h-1 flex-1 overflow-hidden rounded-xs bg-accented" aria-hidden="true">
            <span class="block h-full rounded-xs" :style="{ width: `${Math.min(100, Math.max(0, pointsOfShare(share.fraction)))}%`, background: groupColour }" />
          </span>
          <span class="figure w-12 text-end type-caption font-normal">{{ formatPercent(share.fraction) }}</span>
          <span class="sr-only">{{ words.group.ofWhole(shareWhole) }}</span>
        </span>
        <span v-else class="inline-flex w-34 @max-[44rem]:w-auto @max-[44rem]:max-w-40 @max-[44rem]:flex-1" aria-hidden="true" />
        <MoneyText :cents="group.total" tone="flow" class="min-w-26 text-end font-medium @max-[44rem]:min-w-0" />
      </template>
    </span>
  </component>
</template>
