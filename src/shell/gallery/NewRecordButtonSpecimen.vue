<script setup lang="ts">
import { ref } from 'vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import AppCard from '../../shared/ui/AppCard.vue'
import FormGrid from '../../shared/ui/FormGrid.vue'
import NewRecordButton from '../../shared/ui/NewRecordButton.vue'

const CLIENTS = [
  { label: 'Alpha Hosting', value: 'alpha' },
  { label: 'Beta Telecom', value: 'beta' },
]
const ACCOUNTS = [{ label: 'Broker cash', value: 'broker' }]

const client = ref('')
const account = ref('broker')
</script>

<template>
  <AppCard
    title="NewRecordButton"
    subtitle="The New button beside a field that picks a record, which opens the page that adds one. Below 42rem of page it shows its icon alone, so a field on half the row keeps room for its placeholder."
    class="@max-8xl:basis-full"
  >
    <FormGrid class="px-4 pb-4 sm:px-5" data-testid="gallery-new-record-button">
      <UFormField label="Client" :error="client === '' ? 'Pick a client' : false">
        <div class="flex items-center gap-2">
          <USelect v-model="client" :items="CLIENTS" placeholder="Pick a client" class="min-w-0 flex-1" />
          <NewRecordButton :to="{ hash: '#controls' }" label="New client" />
        </div>
      </UFormField>
      <UFormField label="Account" :error="account === '' ? 'Pick an account' : false">
        <div class="flex items-center gap-2">
          <USelect v-model="account" :items="ACCOUNTS" placeholder="Pick an account" class="min-w-0 flex-1" />
          <NewRecordButton :to="{ hash: '#controls' }" label="New account" />
        </div>
      </UFormField>
    </FormGrid>
  </AppCard>
</template>
