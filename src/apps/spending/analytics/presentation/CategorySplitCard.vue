<script setup lang="ts">
import type { GroupLine } from './groupLines'
import { categoryLink } from '../../overview/presentation/spendingLinks'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'

/** What a record counts in each of some categories, such as each group an event spent on, in ink since the title names the direction, each category opening its page. */
defineProps<{
  groups: readonly GroupLine[]
  title: string
  subtitle?: string | undefined
  /** The test id each row takes. */
  rowTestId: string
}>()
</script>

<template>
  <AppCard :title="title" :subtitle="subtitle">
    <ul class="near-figures flex flex-col py-2">
      <li v-for="group in groups" :key="group.id" class="border-t border-default first:border-t-0">
        <ListRow :to="categoryLink(group)" :title="group.name" :data-testid="rowTestId">
          <template #lead>
            <span class="size-2.5 rounded-full" :style="{ background: group.colour }" aria-hidden="true" />
          </template>
          <template #amount>
            <MoneyText :cents="group.spent" :data-amount="group.spent" />
          </template>
        </ListRow>
      </li>
    </ul>
  </AppCard>
</template>
