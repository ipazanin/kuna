<script setup lang="ts">
import { computed } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import AccountLines from './AccountLines.vue'
import { words as homeWords } from '../../home/presentation/words'
import type { AccountOnDay } from '../../rates/domain/euroRows'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { Money } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import type { RatesState } from '../../../../shared/rates/domain/ratesState'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'
import { TONE_ICONS } from '../../../../shared/ui/toneText'

/** What the overdrawn accounts owe, below zero, with each of them under it when given. Until two tiles fit with their accounts, it takes the whole row. */
const props = defineProps<{
  /** Below zero. */
  owed: Money
  /** Left out where the accounts are listed already, as on Accounts. */
  accounts?: readonly AccountOnDay[]
  rates: RatesState
  day: CivilDate
  to: RouteLocationRaw | null
}>()

const lined = computed(() => (props.accounts?.length ?? 0) > 0)
</script>

<template>
  <KpiTile
    :label="homeWords.overdrawn"
    :value="formatMoney(owed)"
    :to="to"
    :class="{ 'basis-full @4xl:basis-0': lined }"
    :icon="TONE_ICONS.warning"
    icon-tone="warning"
    data-testid="spending-overdrawn"
  >
    <template #value>
      <MoneyText :cents="owed" tone="balance" />
    </template>
    <AccountLines v-if="lined && accounts !== undefined" :accounts="accounts" :rates="rates" :day="day" />
  </KpiTile>
</template>
