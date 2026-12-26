<script setup lang="ts">
import AppCard from '../../shared/ui/AppCard.vue'
import ClampedText from '../../shared/ui/ClampedText.vue'

const ACCOUNT = { details: { singleCurrency: true, hasIban: true }, transactions: { count: 4 } }
const INDENTED = JSON.stringify({ bank: 'Example bank', session: { status: 1, 'accounts[]': 2 }, accounts: [ACCOUNT] }, null, 2)
const ONE_LINE = JSON.stringify({ source: 'example', records: Array.from({ length: 8 }, (_, index) => ({ ref: `row-${index + 1}`, label: 'Made-up row', amount: '-12.50 EUR' })) })
const SHORT = JSON.stringify({ bank: 'Example bank', session: { status: 1 } }, null, 2)
</script>

<template>
  <AppCard
    title="ClampedText"
    subtitle="Raw text to read or copy shows its first ten lines or 400 characters. A short text shows whole."
    class="@max-8xl:basis-full"
    data-testid="gallery-clamped-text"
  >
    <div class="flex flex-col gap-4 px-4 pb-4 sm:px-5">
      <ClampedText :text="INDENTED" />
      <ClampedText :text="ONE_LINE" />
      <ClampedText :text="SHORT" />
    </div>
  </AppCard>
</template>
