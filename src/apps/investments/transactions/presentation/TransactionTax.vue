<script setup lang="ts">
import { computed } from 'vue'

import type { SaleTax } from '../domain/tradePreview'
import type { PaymentTax } from '../domain/transactionEffect'
import { words } from './words'
import { words as taxWords } from '../../tax/presentation/words'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import AppCard from '../../../../shared/ui/AppCard.vue'
import FactGrid from '../../../../shared/ui/FactGrid.vue'
import type { Fact } from '../../../../shared/ui/FactGrid.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'

/** A sale's or a payment's tax: what a sale adds to its year's capital gains tax, or a payment's Croatian tax, its credit and how it is settled. */
const props = defineProps<{
  sale: SaleTax | null
  payment: PaymentTax | null
}>()

const foreign = taxWords.foreign

/** How the payment's tax is settled, as Tax's Foreign income says it. */
const route = computed(() => {
  const shown = props.payment
  if (shown === null) return ''
  const { payment, inoDohDue } = shown
  switch (payment.route) {
    case 'ino-doh':
      return foreign.routes.inoDoh(dayLabel(inoDohDue.due), dayLabel(inoDohDue.fileBy))
    case 'joppd':
      return payment.due === null ? '' : foreign.routes.joppd(dayLabel(payment.due))
    case 'referral':
      return payment.due === null ? '' : foreign.routes.referral(dayLabel(payment.due))
    case 'booked-net':
      return foreign.routes.bookedNet
    case 'none':
      return foreign.routes.none
  }
})

const facts = computed((): Fact[] => {
  const { sale, payment } = props
  if (sale !== null) {
    return [
      {
        label: words.summary.tax,
        value: sale.estimated ? words.summary.about(formatMoney(sale.onSale)) : formatMoney(sale.onSale),
        caption: (sale.beforeSurtax ? words.summary.taxForYearBeforeSurtax : words.summary.taxForYear)(formatMoney(sale.forYear), sale.year),
      },
    ]
  }
  const tax = payment?.payment.tax ?? null
  return [
    ...(tax === null
      ? []
      : [
          { label: foreign.gross, amount: { cents: tax.gross } },
          { label: foreign.withheld, amount: { cents: tax.withheld } },
          { label: foreign.croatian(payment?.incomeRate ?? 0), amount: { cents: tax.croatian } },
          { label: foreign.credit, amount: { cents: tax.credit } },
          { label: foreign.leftToPay, amount: { cents: tax.leftToPay } },
        ]),
    ...(route.value === '' ? [] : [{ label: words.tax.settled, value: route.value, wide: true }]),
  ]
})
</script>

<template>
  <AppCard :title="words.tax.title" :subtitle="sale === null ? words.tax.paymentSubtitle : words.tax.saleSubtitle" data-testid="transaction-tax">
    <FactGrid :facts="facts" class="px-4 pt-3 pb-4 sm:px-5" />
    <NoteLine v-if="sale !== null && sale.nearTaxFreeDay !== null" size="body" tone="warning" class="px-4 pb-4 sm:px-5" data-testid="transaction-near-tax-free">{{
      words.summary.nearTaxFreeDay(dayLabel(sale.nearTaxFreeDay))
    }}</NoteLine>
  </AppCard>
</template>
