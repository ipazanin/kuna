<script setup lang="ts">
import AccountMoneyText from './AccountMoneyText.vue'
import { euroLine } from './euroLine'
import { accountLink } from '../../overview/presentation/spendingLinks'
import type { AccountOnDay } from '../../rates/domain/euroRows'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { RatesState } from '../../../../shared/rates/domain/ratesState'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoneyText from '../../../../shared/ui/MoneyText.vue'

/**
 * The accounts under a tile's figure, each a row that opens its own page, with its balance in euros and a foreign one's rate line under its name.
 * While a foreign account has no euro figure it shows in its own currency. The list sits above the tile's own link, so a tap on a row opens the account.
 */
defineProps<{
  accounts: readonly AccountOnDay[]
  rates: RatesState
  day: CivilDate
}>()
</script>

<template>
  <ul class="near-figures relative z-control flex flex-col">
    <li v-for="shown in accounts" :key="shown.account.id" class="border-t border-default first:border-t-0">
      <ListRow :to="accountLink(shown.account)" :title="shown.account.name" :caption="euroLine(shown, rates, day)?.caption ?? ''" flush data-testid="spending-account-line">
        <template #amount>
          <MoneyText v-if="shown.euros !== null" :cents="shown.euros" tone="balance" />
          <AccountMoneyText v-else :cents="shown.balance" :currency="shown.account.currency" tone="balance" />
        </template>
      </ListRow>
    </li>
  </ul>
</template>
