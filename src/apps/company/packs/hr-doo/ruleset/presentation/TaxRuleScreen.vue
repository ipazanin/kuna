<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'

import { today } from '../../../../../../shared/calendar/civilDate'
import { usePhoneLayout } from '../../../../../../shared/layout/viewport'
import AppCard from '../../../../../../shared/ui/AppCard.vue'
import DetailsPage from '../../../../../../shared/ui/DetailsPage.vue'
import FactGrid from '../../../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../../../shared/ui/FactGrid.vue'
import { useSettings } from '../../../../settings/application/useSettings'
import { amountLocaleOf } from '../../../../settings/domain/settings'
import { useBookedWorkbook } from '../../../../transactions/application/useBookedWorkbook'
import { hrDooWorkbook } from '../../domain/hrDooPart'
import { findLocalUnit } from '../localUnits'
import { RULES } from '../ruleset'
import RuleDetail from './RuleDetail.vue'
import { CONFIDENCE_WORDING, ruleView, termFormat } from './ruleWording'
import type { TableFocus } from './ruleWording'
import { TAX_RULES_LINK } from './taxRuleLinks'
import { words } from './words'

/**
 * One rule of the ruleset: its id, area, the value in force now and how sure it is, then its value in each period it changed
 * in, its notes and the law it rests on. The ruleset ships with Kuna, so the page has no Edit. The local rates open on the unit the
 * director lives in.
 */
const route = useRoute()
const settings = useSettings()
const booked = useBookedWorkbook()
const phone = usePhoneLayout()

const rule = computed(() => {
  const found = RULES.find((held) => held.id === route.query.rule)
  return found === undefined ? null : ruleView(found, termFormat(amountLocaleOf(settings.value)), today())
})
const back = { to: TAX_RULES_LINK, label: words.page.allRules }
const missing = { title: words.page.taxRule, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-scale' }

/** The local rates open on the unit the director lives in, found by its name and its county. */
const tableFocus = computed((): TableFocus | null => {
  if (rule.value?.id !== 'hr.pit.local-rates') return null
  const { unit } = findLocalUnit((booked.value === null ? null : hrDooWorkbook(booked.value).director)?.residenceCity ?? '')
  return unit === null ? { cells: null, hint: words.localRatesHint } : { cells: [unit.unit, unit.county], hint: '' }
})

const facts = computed((): Fact[] => {
  const shown = rule.value
  if (shown === null) return []
  const headline = shown.inForce.headline
  return [
    { label: words.page.id, value: shown.id },
    { label: words.area, value: words.areas[shown.area].label },
    ...(headline === null ? [] : [{ label: headline.label ?? words.page.inForce, value: headline.wording, caption: shown.inForce.period }]),
    { label: words.page.howSure, value: CONFIDENCE_WORDING[shown.inForce.confidence].label },
  ]
})
</script>

<template>
  <DetailsPage
    :back="back"
    :state="rule === null ? 'missing' : 'found'"
    :title="rule?.title ?? ''"
    :description="rule?.appliesBy ?? ''"
    :missing="missing"
    class="max-w-measure"
    data-testid="tax-rule-page"
  >
    <template v-if="rule !== null">
      <AppCard :title="words.page.details" data-testid="tax-rule-details">
        <FactGrid :facts="facts" text class="px-4 pt-3 pb-4 sm:px-5" />
      </AppCard>
      <AppCard :title="words.page.byPeriod" data-testid="tax-rule-periods">
        <div class="px-4 pt-3 pb-4 sm:px-5">
          <RuleDetail :rule="rule" :phone="phone" :table-focus="tableFocus" />
        </div>
      </AppCard>
    </template>
  </DetailsPage>
</template>
