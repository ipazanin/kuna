<script setup lang="ts">
import { computed } from 'vue'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { plural } from '../../../../../../shared/text/translation'
import EmptyState from '../../../../../../shared/ui/EmptyState.vue'
import PageHeader from '../../../../../../shared/ui/PageHeader.vue'
import { useSettings } from '../../../../settings/application/useSettings'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import ProblemList from '../../../../workbook-files/presentation/ProblemList.vue'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import OwnerPayOff from '../OwnerPayOff.vue'
import { words as packWords } from '../words'
import TripList from './TripList.vue'
import { newTripLink } from './tripLinks'
import { words } from './words'
import { EMPLOYEES_LINK } from '../salaries/employeeLinks'
import { words as bookWords } from '../../../../workbook/application/words'

/** The travel orders by issue year, each opening its own page, and New travel order, which opens the page that adds one. */
const settings = useSettings()
const booked = useBookedWorkbook()

const workbook = computed(() => (booked.value === null ? null : hrDooWorkbook(booked.value)))
const files = computed(() => workbook.value?.trips ?? [])
const employees = computed(() => workbook.value?.employees ?? [])

const TRIP_TABS = new Set(['trips', 'trip-legs', 'trip-costs'])
const problems = computed(() => (booked.value?.problems ?? []).filter((problem) => TRIP_TABS.has(problem.tab)))
</script>

<template>
  <section class="flex max-w-measure flex-col gap-6">
    <PageHeader :title="packWords.screens.trips" :description="words.screen.description">
      <template v-if="settings.ownerPayModule && workbook && employees.length > 0" #actions>
        <UButton :to="newTripLink()" :label="words.screen.newOrder" icon="i-lucide-plus" size="sm" data-testid="trips-new" />
      </template>
    </PageHeader>
    <OwnerPayOff v-if="!settings.ownerPayModule" />
    <template v-else-if="workbook">
      <div v-if="problems.length > 0" class="flex flex-col gap-3" data-testid="trips-problems">
        <UAlert icon="i-lucide-octagon-x" color="error" variant="subtle" :title="plural(words.screen.unreadable(problems.length), problems.length)" :description="words.screen.unreadableHelp" />
        <ProblemList :problems="problems" :worded="bookWords.bookProblem" />
      </div>

      <EmptyState
        v-if="employees.length === 0"
        icon="i-lucide-user-plus"
        :title="words.screen.emptyTitle"
        :description="words.screen.noEmployees"
        :actions="[{ label: words.screen.openEmployees, to: EMPLOYEES_LINK, color: 'neutral', variant: 'outline' }]"
      />
      <EmptyState
        v-else-if="files.length === 0"
        icon="i-lucide-plane"
        :title="words.screen.emptyTitle"
        :description="words.screen.emptyDescription"
        :actions="[{ label: words.screen.newOrder, icon: 'i-lucide-plus', to: newTripLink() }]"
        data-testid="trips-empty"
      />
      <TripList v-else :files="files" :employees="employees" />
    </template>
  </section>
</template>
