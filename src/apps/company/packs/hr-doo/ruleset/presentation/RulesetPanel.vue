<script setup lang="ts">
import { computed, ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { today } from '../../../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../../../shared/calendar/dayLabel'
import { useStickyBandPart } from '../../../../../../shared/layout/stickyBand'
import { fold } from '../../../../../../shared/text/fold'
import AppCard from '../../../../../../shared/ui/AppCard.vue'
import ChoiceButtons from '../../../../../../shared/ui/ChoiceButtons.vue'
import InfoPopover from '../../../../../../shared/ui/InfoPopover.vue'
import ListRow from '../../../../../../shared/ui/ListRow.vue'
import { useSettings } from '../../../../settings/application/useSettings'
import { amountLocaleOf } from '../../../../settings/domain/settings'
import { RULES, RULES_CHECKED_SINCE, watchItems } from '../ruleset'
import type { RuleId } from '../ruleset'
import type { GeneralRule, RuleArea } from '../schema'
import ConfidenceBadge from './ConfidenceBadge.vue'
import WatchList from './WatchList.vue'
import { CONFIDENCE_ORDER, CONFIDENCE_WORDING, openItemView, ruleView, termFormat, watchedVersionView } from './ruleWording'
import { ruleLink } from './taxRuleLinks'
import { words } from './words'
import { plural } from '../../../../../../shared/text/translation'

/** The ruleset by area with a search over it, and the items on watch. Each rule opens its page. */
type AreaChoice = RuleArea | 'all'

const settings = useSettings()

const generalRules: readonly GeneralRule[] = RULES
const areas: readonly RuleArea[] = [...new Set(generalRules.map((rule) => rule.area))]
const checkedOn = dayLabel(RULES_CHECKED_SINCE)

const rules = computed(() => {
  const format = termFormat(amountLocaleOf(settings.value))
  const day = today()
  return generalRules.map((rule) => ruleView(rule, format, day))
})

const watched = watchItems().map((watchItem) => (watchItem.kind === 'version' ? watchedVersionView(watchItem.rule, watchItem.version) : openItemView(watchItem.item)))

const search = ref('')
const area = ref<AreaChoice>('all')

function clearSearch(): void {
  search.value = ''
  area.value = 'all'
}
const searched = computed(() => fold(search.value))

const matchesSearch = (searchText: string): boolean => searched.value === '' || searched.value.split(' ').every((word) => searchText.includes(word))

const rulesFound = computed(() => rules.value.filter((rule) => matchesSearch(rule.searchText)))
const rulesShown = computed(() => rulesFound.value.filter((rule) => area.value === 'all' || rule.area === area.value))
const watchShown = computed(() => watched.filter((item) => (area.value === 'all' || item.area === area.value) && matchesSearch(item.searchText)))

const areaChoices = computed(() => [
  { value: 'all' as const, label: words.allAreas, count: rulesFound.value.length },
  ...areas.map((choice) => ({ value: choice, label: words.areas[choice].label, count: rulesFound.value.filter((rule) => rule.area === choice).length })),
])

const sections = computed(() =>
  areas.map((choice) => ({ area: choice, ...words.areas[choice], rules: rulesShown.value.filter((rule) => rule.area === choice) })).filter((section) => section.rules.length > 0),
)

const filterBar = ref<HTMLElement | null>(null)
useStickyBandPart(filterBar)
</script>

<template>
  <div class="flex flex-col gap-6">
    <p class="max-w-prose type-aside">{{ words.intro(checkedOn) }}</p>

    <ChoiceButtons v-model="area" :options="areaChoices" :label="words.area" />

    <div ref="filterBar" role="search" class="ruleset-bar" data-testid="ruleset-bar">
      <UInput v-model="search" icon="i-lucide-search" enterkeyhint="search" :placeholder="words.search" :aria-label="words.searchLabel" class="ruleset-search" data-testid="ruleset-search">
        <template v-if="search" #trailing>
          <UButton icon="i-lucide-x" color="neutral" variant="ghost" size="xs" :aria-label="words.clearSearch" @click="search = ''" />
        </template>
      </UInput>
      <p class="figure type-caption" aria-live="polite" data-testid="ruleset-count">
        {{ rulesShown.length === rules.length ? plural(words.count(rules.length), rules.length) : words.shownOf(rulesShown.length, rules.length) }}
      </p>
    </div>

    <WatchList :items="watchShown" :total="watched.length" :checked-on="checkedOn" :searching="searched !== ''" />

    <p v-if="sections.length === 0" class="py-6 type-aside">
      {{ words.noMatch(search, area === 'all' ? null : words.areas[area].label) }}
      <UButton :label="words.clearSearch" color="neutral" variant="link" size="sm" class="inline-target" @click="clearSearch" />
    </p>

    <AppCard v-else :title="words.byArea" :subtitle="words.byAreaHelp" class="overflow-clip">
      <template #actions>
        <InfoPopover :subject="words.howSure">
          <dl class="flex max-w-sm flex-col gap-2.5 p-3" data-testid="confidence-legend">
            <div v-for="confidence in CONFIDENCE_ORDER" :key="confidence" class="flex flex-col items-start gap-1">
              <dt><ConfidenceBadge :confidence="confidence" /></dt>
              <dd class="type-caption">{{ CONFIDENCE_WORDING[confidence].meaning }}</dd>
            </div>
            <p class="type-caption">{{ words.planningOnly }}</p>
          </dl>
        </InfoPopover>
      </template>
      <section v-for="section in sections" :key="section.area" class="mt-3" :aria-labelledby="`area-${section.area}-title`">
        <h3 :id="`area-${section.area}-title`" class="area-heading type-card-title">
          {{ section.label }} <span class="figure font-normal text-muted">{{ section.rules.length }}</span>
        </h3>
        <p class="area-description type-caption">{{ section.description }}</p>
        <ul>
          <li v-for="rule in section.rules" :key="rule.id" class="border-t border-default first:border-t-0">
            <ListRow :to="ruleLink(rule.id as RuleId)" :title="rule.title" :data-rule="rule.id" data-testid="rule-row">
              <template v-if="rule.inForce.headline" #amount>
                <span class="figure text-default">{{ rule.inForce.headline.wording }}</span>
              </template>
              <template v-if="rule.inForce.headline?.label" #caption>{{ rule.inForce.headline.label }}</template>
              <template #details>
                <span class="identifier text-muted" data-testid="rule-id">{{ rule.id }}</span>
                <ConfidenceBadge :confidence="rule.inForce.confidence" class="mt-1 self-start" />
              </template>
            </ListRow>
          </li>
        </ul>
      </section>
    </AppCard>
  </div>
</template>

<style scoped>
/*
 * Search and its count stay in reach while the list scrolls, as the filter bar does on the ledger screens: under the top
 * bar, at the very top beside the sidebar, and under the sticky tab row on a phone. The areas above it scroll away, since
 * a row of them that wraps would pin much of a phone's screen.
 */
.ruleset-bar {
  position: sticky;
  top: var(--top-bar-height);
  z-index: 10;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
  margin-inline: -0.5rem;
  padding: 0.5rem;
  background: color-mix(in srgb, var(--surface-page) 92%, transparent);
  backdrop-filter: blur(10px);
}

@media (max-width: 639px) {
  .ruleset-bar {
    top: calc(var(--top-bar-height) + var(--page-tab-row, 0px));
  }
}

.ruleset-search {
  width: 100%;
}

@media (min-width: 640px) {
  .ruleset-search {
    width: 20rem;
  }
}

/* An area's heading stays under the search bar while its rules scroll past. */
.area-heading {
  position: sticky;
  top: var(--sticky-band);
  z-index: 1;
  padding: 0.5rem 1rem;
  border-block: 1px solid var(--border-default);
  background: var(--surface-elevated);
}

.area-description {
  padding: 0.5rem 1rem 0.25rem;
}

@media (min-width: 640px) {
  .area-heading,
  .area-description {
    padding-inline: 1.25rem;
  }
}
</style>
