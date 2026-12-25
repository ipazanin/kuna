<script setup lang="ts">
import ScenarioMark from './ScenarioMark.vue'
import type { ScenarioRow } from './scenariosView'
import { scenarioLink } from '../../overview/presentation/loanLinks'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'

/** Every offer kept, compared or not, with its terms, each opening its own page. */
defineProps<{
  title: string
  subtitle: string
  rows: readonly ScenarioRow[]
}>()
</script>

<template>
  <AppCard :title="title" :subtitle="subtitle" data-testid="scenario-list">
    <ul class="flex flex-col pb-2">
      <RecordRow
        v-for="row in rows"
        :key="row.key"
        as="li"
        :to="scenarioLink(row.kept.scenario)"
        class="opening-row border-t border-default px-4 py-(--opening-room) [--opening-room:--spacing(2.5)] first:border-t-0 sm:px-5"
        :data-scenario="row.key"
        data-testid="scenario-row"
      >
        <p class="flex items-center gap-2 type-card-title">
          <ScenarioMark :letter="row.mark?.letter ?? null" :colour="row.mark?.colour ?? null" />
          <DrillLink kind="record" :to="scenarioLink(row.kept.scenario)" in-cell class="min-w-0">{{ row.name }}</DrillLink>
        </p>
        <p class="mt-0.5 type-caption">{{ row.detail }}</p>
      </RecordRow>
    </ul>
  </AppCard>
</template>
