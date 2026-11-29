<script setup lang="ts">
import { computed } from 'vue'
import { isOverdrawn } from '../../accounts/domain/accountStanding'
import AccountLines from '../../accounts/presentation/AccountLines.vue'
import OverdrawnTile from '../../accounts/presentation/OverdrawnTile.vue'
import { spendingHubFigures } from '../../home/presentation/spendingHubFigures'
import { words as homeWords } from '../../home/presentation/words'
import { countedAccounts, unconvertedCount } from '../../rates/domain/euroRows'
import { words as rateWords } from '../../rates/presentation/words'
import type { SpendingBook } from '../../workbook/domain/readSpendingBook'
import { SPENDING_ACCOUNTS_ROUTE } from './spendingLinks'
import { words } from './words'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { ZERO, negateMoney } from '../../../../shared/money/money'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { everydayRates } from '../../../../shared/rates/domain/ratesState'
import type { RatesState } from '../../../../shared/rates/domain/ratesState'
import { plural } from '../../../../shared/text/translation'
import DashboardGrid from '../../../../shared/ui/DashboardGrid.vue'
import KpiTile from '../../../../shared/ui/KpiTile.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'

/**
 * What the accounts hold today as Bank and cash counts it, with each account it adds up under it, and beside it what the overdrawn ones owe,
 * with each of them. A tile opens Accounts and an account's row opens that account. Until two tiles fit with their accounts, Available takes the whole row.
 */
const props = defineProps<{
  book: Pick<SpendingBook, 'accounts' | 'transactions'>
  rates: RatesState
  day: CivilDate
}>()

const figures = computed(() => spendingHubFigures(props.book, props.rates, props.day))
const waiting = computed(() => figures.value === 'opening')
const parts = computed(() => (figures.value === null || figures.value === 'opening' ? [] : figures.value.parts))
const held = computed(() => parts.value.find((part) => part.side === 'has')?.cents ?? ZERO)
const owed = computed(() => negateMoney(parts.value.find((part) => part.side === 'owes')?.cents ?? ZERO))

const counted = computed(() => countedAccounts(props.book, props.day, everydayRates(props.rates)))
const heldAccounts = computed(() => counted.value.filter((shown) => !isOverdrawn(shown)))
const overdrawnAccounts = computed(() => counted.value.filter(isOverdrawn))

const notConverted = computed(() => {
  const count = props.rates === 'loading' ? 0 : unconvertedCount(counted.value)
  return count === 0 ? null : plural(homeWords.notConverted(count), count)
})
</script>

<template>
  <DashboardGrid layout="tiles" data-testid="spending-available-tiles">
    <KpiTile :label="words.available.title" :value="waiting ? rateWords.loading : formatMoney(held)" :to="SPENDING_ACCOUNTS_ROUTE" class="basis-full @4xl:basis-0" data-testid="spending-available">
      <template #value>
        <span v-if="waiting" class="block type-body font-normal" data-testid="spending-available-waiting">{{ rateWords.loading }}</span>
        <MoneyText v-else :cents="held" tone="balance" />
      </template>
      <AccountLines v-if="heldAccounts.length > 0" :accounts="heldAccounts" :rates="rates" :day="day" />
      <p v-if="notConverted !== null" class="mt-2 type-caption" data-testid="spending-available-not-converted">{{ notConverted }}</p>
    </KpiTile>
    <OverdrawnTile v-if="!waiting && overdrawnAccounts.length > 0" :owed="owed" :accounts="overdrawnAccounts" :rates="rates" :day="day" :to="SPENDING_ACCOUNTS_ROUTE" />
  </DashboardGrid>
</template>
