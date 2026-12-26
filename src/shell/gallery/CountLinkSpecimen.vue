<script setup lang="ts">
import AppCard from '../../shared/ui/AppCard.vue'
import CountLink from '../../shared/ui/CountLink.vue'
import ListRow from '../../shared/ui/ListRow.vue'

const ROWS = [
  { name: 'Fuel', count: 3 },
  { name: 'Groceries', count: 1 },
  { name: 'Eating out', count: 0 },
]
</script>

<template>
  <AppCard title="CountLink" subtitle="Counts what stands behind a row, such as the rules that file under a category, and opens only those. A row with none shows nothing.">
    <ul class="flex flex-col pb-2" data-testid="gallery-count-link">
      <li v-for="row in ROWS" :key="row.name" class="flex flex-col border-b border-default last:border-b-0">
        <ListRow as="div" :title="row.name" :page="{ hash: '#count-link' }">
          <template #lead><span class="size-2 rounded-[2px] bg-primary" /></template>
          <template #under>
            <CountLink
              :count="row.count"
              :label="row.count === 1 ? '1 rule' : `${row.count} rules`"
              :link-label="`${row.count === 1 ? '1 rule' : `${row.count} rules`} for ${row.name}`"
              :to="{ hash: '#count-link' }"
              test-id="gallery-count-link-open"
            />
          </template>
        </ListRow>
      </li>
    </ul>
  </AppCard>
</template>
