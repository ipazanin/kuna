<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'

import { moneyFromCents } from '../../shared/money/money'
import { formatMoney } from '../../shared/money/moneyFormat'
import AppCard from '../../shared/ui/AppCard.vue'
import DashboardGrid from '../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../shared/ui/DetailsPage.vue'
import FactGrid from '../../shared/ui/FactGrid.vue'
import type { Fact } from '../../shared/ui/FactGrid.vue'
import KpiTile from '../../shared/ui/KpiTile.vue'
import MoneyText from '../../shared/ui/MoneyText.vue'
import GallerySection from './GallerySection.vue'

const back = { to: { path: '/gallery', hash: '#details-page' }, label: 'All records' }
const missing = { title: 'Record', line: 'This record is not in the file.', description: 'It may have been deleted.', icon: 'i-lucide-search-x' }
/** Facts as running text, those that name a record of their own linking to its page. */
const FACTS: readonly Fact[] = [
  { label: 'Day', value: '14 Nov 2026' },
  { label: 'Account', value: 'Current account', links: [{ text: 'Current account', to: back.to }] },
  {
    label: 'Labels',
    value: 'Garden, New flat',
    links: [
      { text: 'Garden', to: back.to },
      { text: 'New flat', to: back.to },
    ],
  },
  { label: 'Note', value: 'Weekly shop, with a bag of coffee for the office.', wide: true },
]
</script>

<template>
  <GallerySection
    id="details-page"
    title="DetailsPage"
    description="The page of one record: a link back to its list, its name with what it is and Edit, then what the page shows of it, such as a tile and facts that link to other records. While the books open a skeleton stands in, and an address that names no record says so. While the books could not be read only the link back shows, since the app's own notice says why."
  >
    <div class="flex flex-col gap-8">
      <DetailsPage :back="back" state="found" title="Corner market" description="Money out" :missing="missing" class="max-w-measure" data-testid="gallery-details-found">
        <template #actions>
          <UButton label="Edit" icon="i-lucide-pencil" color="neutral" variant="outline" />
        </template>
        <DashboardGrid layout="tiles">
          <KpiTile label="Amount" :value="formatMoney(moneyFromCents(-4530), 'always')" :to="null">
            <template #value><MoneyText :cents="moneyFromCents(-4530)" tone="flow" /></template>
          </KpiTile>
        </DashboardGrid>
        <AppCard title="Details">
          <FactGrid :facts="FACTS" text class="px-4 pt-3 pb-4 sm:px-5" />
        </AppCard>
      </DetailsPage>
      <DetailsPage :back="back" state="missing" :missing="missing" class="max-w-measure" data-testid="gallery-details-missing" />
      <DetailsPage :back="back" state="opening" :missing="missing" class="max-w-measure" data-testid="gallery-details-opening" />
    </div>
  </GallerySection>
</template>
