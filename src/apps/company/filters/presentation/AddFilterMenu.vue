<script setup lang="ts">
import { computed } from 'vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import type { SelectMenuItem } from '@nuxt/ui/components/SelectMenu.vue'

import { bucketTone } from '../../../../shared/charts/chartTokens'
import { useSettings } from '../../settings/application/useSettings'
import { bucketLabel } from '../../workbook/presentation/bucketWords'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useCategoryColours } from '../../workbook/presentation/categoryColours'
import { BUCKETS } from '../../workbook/domain/bucket'
import { counterpartyLabels } from '../../workbook/domain/counterpartyIdentity'
import { cardSettlementAccounts } from '../../settings/domain/cardSettlementAccounts'
import type { Workbook } from '../../workbook/domain/workbook'
import { EVERY_OWNER_ADVANCE_LABEL } from './filterChips'
import { EVERY_OWNER_ADVANCE } from '../domain/filterState'
import { naturalOrder } from '../../../../shared/text/naturalOrder'
import { words } from './words'

/** A searchable menu that adds or removes a bucket, category, counterparty or label filter. Its values are chip ids. Books with no label offer no label. */
const props = defineProps<{
  workbook: Workbook
}>()

const chosen = defineModel<string[]>({ required: true })

const settings = useSettings()
const names = useDisplayNames()
const colours = useCategoryColours()

interface Choice {
  readonly label: string
  readonly value: string
  /** The colour that marks the choice: a bucket's, or a category's own. Counterparties have none. */
  readonly colour?: string
}

const groups = computed<SelectMenuItem[][]>(() => {
  const buckets = BUCKETS.filter((bucket) => settings.value.ownerPayModule || bucket !== 'owner-pay')
  const counterparties = [...counterpartyLabels(props.workbook.transactions, cardSettlementAccounts(props.workbook.settings))].sort(([, left], [, right]) => naturalOrder(left, right))
  return [
    [
      { type: 'label' as const, label: words.groups.buckets },
      ...buckets.map((bucket): Choice => ({ label: bucketLabel(settings.value, bucket), value: `buckets:${bucket}`, colour: `var(--bucket-${bucketTone(bucket)})` })),
    ],
    [
      { type: 'label' as const, label: words.groups.categories },
      ...props.workbook.categories.map((category): Choice => ({
        label: names.value.category(category.slug),
        value: `categories:${category.slug}`,
        colour: colours.value(category.slug, category.bucket),
      })),
      ...(props.workbook.ownerAdvances.length === 0 ? [] : [{ label: EVERY_OWNER_ADVANCE_LABEL, value: `categories:${EVERY_OWNER_ADVANCE}` }]),
    ],
    [{ type: 'label' as const, label: words.groups.counterparties }, ...counterparties.map(([key, label]): Choice => ({ label, value: `counterparties:${key}` }))],
    ...(props.workbook.labels.length === 0
      ? []
      : [
          [
            { type: 'label' as const, label: words.groups.labels },
            ...[...props.workbook.labels].sort((left, right) => naturalOrder(left.name, right.name)).map((label): Choice => ({ label: label.name, value: `labels:${label.id}` })),
          ],
        ]),
  ]
})
</script>

<template>
  <USelectMenu
    v-model="chosen"
    :items="groups"
    value-key="value"
    multiple
    icon="i-lucide-plus"
    color="neutral"
    variant="outline"
    size="sm"
    :search-input="{ placeholder: workbook.labels.length === 0 ? words.searchChoices : words.searchChoicesWithLabels }"
    :content="{ align: 'start', collisionPadding: 12 }"
    :ui="{ content: 'min-w-72' }"
    :aria-label="words.addFilter"
    class="w-auto shrink-0"
    data-testid="add-filter"
  >
    <span class="text-default">{{ words.addFilter }}</span>
    <template #trailing />
    <template #item-leading="{ item }">
      <span v-if="typeof item === 'object' && item !== null && 'colour' in item && item.colour" class="size-2 shrink-0 rounded-[2px]" :style="{ background: item.colour }" aria-hidden="true" />
    </template>
  </USelectMenu>
</template>
