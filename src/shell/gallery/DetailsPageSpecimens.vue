<script setup lang="ts">
import { ref, useTemplateRef } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { moneyFromCents } from '../../shared/money/money'
import { formatMoney } from '../../shared/money/moneyFormat'
import AppCard from '../../shared/ui/AppCard.vue'
import DashboardGrid from '../../shared/ui/DashboardGrid.vue'
import DetailsPage from '../../shared/ui/DetailsPage.vue'
import EditPage from '../../shared/ui/EditPage.vue'
import FormGrid from '../../shared/ui/FormGrid.vue'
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
const name = ref('Corner market')
const page = useTemplateRef('page')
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
  <GallerySection
    id="edit-page"
    title="EditPage"
    description="The page that adds or edits one record: a link back to the record's page, the title, the record's fields in one card and its actions under them, Delete at the start and Cancel then Save at the end. Leaving with a change not saved asks first, and so does a write that drops it, such as Remove the parts, in the same dialog under the action's name. A caller asks its own question there before an action, and one that deletes, such as Delete here, draws its button red with a bin."
  >
    <EditPage
      ref="page"
      :back="back"
      state="found"
      title="Edit a record"
      description="Corner market"
      :missing="missing"
      form-id="gallery-edit-page"
      :changed="name !== 'Corner market'"
      :adding="false"
      test-id="gallery-edit-page"
      class="max-w-measure"
    >
      <FormGrid>
        <UFormField label="Name">
          <UInput v-model="name" class="w-full" />
        </UFormField>
        <div class="sm:col-span-2">
          <UButton
            label="Remove the parts"
            icon="i-lucide-x"
            color="neutral"
            variant="outline"
            data-testid="gallery-edit-page-drop"
            @click="page?.askBeforeDropping('Remove the parts', () => (name = 'Corner market'))"
          />
        </div>
      </FormGrid>
      <template #start>
        <UButton
          label="Delete"
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          data-testid="gallery-edit-page-delete"
          @click="
            page?.askFirst({ title: 'Delete the record and its movement?', description: 'This also deletes its movement in another app.', keep: 'Cancel', label: 'Delete', deletes: true }, () => {})
          "
        />
      </template>
    </EditPage>
  </GallerySection>
</template>
