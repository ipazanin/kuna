<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'

import ScenarioCompare from './ScenarioCompare.vue'
import { scenarioKey } from '../domain/workedScenario'
import { useScenarioCompare } from './useScenarioCompare'
import { words } from './words'
import { newScenarioLink, scenariosQueryOf } from '../../overview/presentation/loanLinks'
import { useLoansBooks } from '../../workbook/application/loansStore'
import { today } from '../../../../shared/calendar/civilDate'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import PageHeader from '../../../../shared/ui/PageHeader.vue'
import ScreenSkeleton from '../../../../shared/ui/ScreenSkeleton.vue'

/** New loans and offers you are weighing, compared side by side. Tries on a loan you have live on its own page. */
const { state } = useLoansBooks()
const route = useRoute()
const day = today()

const offers = computed(() => (state.workbook?.scenarios ?? []).filter(({ scenario }) => scenario.start.kind === 'offer'))
const compare = useScenarioCompare(() => offers.value.map((book) => scenarioKey(book.scenario)))
/** New scenario carries the comparison, so its Save comes back to it with the new offer picked. */
const newOffer = computed(() => newScenarioLink(scenariosQueryOf(route.query)))
</script>

<template>
  <section class="flex flex-col gap-6">
    <PageHeader :title="words.title" :description="words.description">
      <template #actions>
        <UButton :to="newOffer" :label="words.newScenario" icon="i-lucide-plus" :disabled="state.workbook === null" data-testid="scenario-new" />
      </template>
    </PageHeader>
    <template v-if="state.workbook !== null">
      <ScenarioCompare v-if="offers.length > 0" :scenarios="offers" :compare="compare" :today="day" />
      <EmptyState
        v-else
        icon="i-lucide-file-plus-2"
        :title="words.empty.title"
        :description="words.empty.description"
        :actions="[{ label: words.newScenario, icon: 'i-lucide-plus', to: newOffer }]"
        data-testid="scenarios-empty"
      />
    </template>
    <ScreenSkeleton v-else-if="state.status !== 'error'" :heading="false" :cards="2" />
  </section>
</template>
