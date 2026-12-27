<script lang="ts">
import type { RouteLocationRaw } from 'vue-router'

import type { RuleId } from '../../ruleset/ruleset'

export interface AssetLine {
  readonly key: string
  readonly name: string
  /** The asset's page. */
  readonly to: RouteLocationRaw
  /** Whether a ledger row that paid for it was found. */
  readonly paymentFound: boolean
  readonly bought: string
  readonly inUse: string
  readonly cost: Money
  readonly group: string
  /** "50%", "100%, doubled", or "Small inventory". */
  readonly rate: string
  /** The rule the rate comes from, which the register links under its rows. */
  readonly rateRule: RuleId
  /** Null when the asset carries no depreciation this year. */
  readonly charge: Money | null
  readonly accumulated: Money
  readonly bookValue: Money
  /** "Written off 12 Jun 2025" once nothing is left on the books, else null. */
  readonly gone: string | null
  readonly fundedBy: string | null
}

export interface AssetTotals {
  readonly cost: Money
  readonly charge: Money
  readonly accumulated: Money
  readonly bookValue: Money
}
</script>

<script setup lang="ts">
import { computed } from 'vue'

import { roomAtLeast } from '../../../../../../shared/layout/pageRoom'
import DrillLink from '../../../../../../shared/ui/DrillLink.vue'
import MoneyText from '../../../../../../shared/ui/MoneyText.vue'
import { chipsOf } from '../tracedFigureView'
import { words as packWords } from '../words'
import { words } from './words'
import type { Money } from '../../../../../../shared/money/money'
import CutText from '../../../../../../shared/ui/CutText.vue'
import RecordRow from '../../../../../../shared/ui/RecordRow.vue'

/**
 * The assets tab with what the books make of each asset: a table where the page has 60rem, which its ten columns need in either
 * language, and one card per asset below it. The rules the rates come from are linked under the rows, so each row opens only its asset.
 */
const props = defineProps<{
  lines: readonly AssetLine[]
  totals: AssetTotals
  year: number
  today: string
}>()

const tableFits = roomAtLeast(60)
const rateRules = computed(() => chipsOf(props.lines.map((line) => line.rateRule)))
</script>

<template>
  <div class="flex flex-col gap-3">
    <div v-if="!tableFits" class="flex flex-col gap-2">
      <ul class="grid grid-cols-1 gap-2 @2xl:grid-cols-2" data-testid="asset-register">
        <RecordRow v-for="line in lines" :key="line.key" as="li" :to="line.to" class="rounded-control border border-default px-3 py-2.5 @2xl:odd:last:col-span-2">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0">
              <DrillLink kind="record" :to="line.to" :label="words.register.openAsset(line.name)" class="block type-card-title">
                <CutText class="block">{{ line.name }}</CutText>
              </DrillLink>
              <p class="type-caption">
                {{ line.group }}<template v-if="line.fundedBy">{{ words.register.paidBy(line.fundedBy) }}</template>
              </p>
            </div>
            <div class="shrink-0 text-end">
              <MoneyText :cents="line.bookValue" class="type-card-title" />
              <p class="type-caption">{{ line.gone ?? words.register.bookValue }}</p>
            </div>
          </div>
          <dl class="asset-cells mt-2">
            <div>
              <dt>{{ words.register.bought }}</dt>
              <dd>{{ line.bought }}</dd>
            </div>
            <div>
              <dt>{{ words.register.inUse }}</dt>
              <dd>{{ line.inUse }}</dd>
            </div>
            <div>
              <dt>{{ words.register.cost }}</dt>
              <dd><MoneyText :cents="line.cost" /></dd>
            </div>
            <div>
              <dt>{{ words.register.rate }}</dt>
              <dd>{{ line.rate }}</dd>
            </div>
            <div>
              <dt>{{ words.register.chargeIn(year) }}</dt>
              <dd><MoneyText v-if="line.charge !== null" :cents="line.charge" /><span v-else class="text-muted">–</span></dd>
            </div>
            <div>
              <dt>{{ words.register.accumulated }}</dt>
              <dd><MoneyText :cents="line.accumulated" /></dd>
            </div>
          </dl>
          <p v-if="!line.paymentFound" class="mt-1.5 type-caption text-warning">{{ words.register.noPayment }}</p>
        </RecordRow>
      </ul>
      <dl class="asset-cells px-3">
        <div>
          <dt>{{ words.register.allCost }}</dt>
          <dd><MoneyText :cents="totals.cost" /></dd>
        </div>
        <div>
          <dt>{{ words.register.bookValueOn(today) }}</dt>
          <dd class="font-medium text-highlighted"><MoneyText :cents="totals.bookValue" /></dd>
        </div>
      </dl>
    </div>

    <div v-else class="overflow-x-auto">
      <table class="data-table asset-table w-full" data-testid="asset-register">
        <thead>
          <tr>
            <th scope="col" class="text-start">{{ words.register.asset }}</th>
            <th scope="col" class="text-start">{{ words.register.bought }}</th>
            <th scope="col" class="text-start">{{ words.register.inUse }}</th>
            <th scope="col" class="text-end">{{ words.register.cost }}</th>
            <th scope="col" class="text-start">{{ words.register.group }}</th>
            <th scope="col" class="text-end">{{ words.register.rate }}</th>
            <th scope="col" class="text-end">{{ words.register.chargeIn(year) }}</th>
            <th scope="col" class="text-end">{{ words.register.accumulated }}</th>
            <th scope="col" class="text-end">{{ words.register.bookValueOn(today) }}</th>
            <th scope="col" class="text-start">{{ words.register.fundedBy }}</th>
          </tr>
        </thead>
        <tbody>
          <RecordRow v-for="line in lines" :key="line.key" :to="line.to">
            <th scope="row" class="cell-wraps text-start font-normal">
              <DrillLink kind="record" :to="line.to" :label="words.register.openAsset(line.name)" in-cell class="text-highlighted">{{ line.name }}</DrillLink>
              <span v-if="!line.paymentFound" class="block type-caption text-warning">{{ words.register.noPayment }}</span>
            </th>
            <td class="figure text-toned">{{ line.bought }}</td>
            <td class="figure text-toned">{{ line.inUse }}</td>
            <td class="text-end"><MoneyText :cents="line.cost" /></td>
            <td class="cell-wraps text-toned">{{ line.group }}</td>
            <td class="figure cell-wraps text-end text-toned">{{ line.rate }}</td>
            <td class="text-end"><MoneyText v-if="line.charge !== null" :cents="line.charge" /><span v-else class="text-muted">–</span></td>
            <td class="text-end"><MoneyText :cents="line.accumulated" /></td>
            <td class="text-end">
              <MoneyText :cents="line.bookValue" class="text-highlighted" />
              <span v-if="line.gone" class="cell-wraps block type-caption">{{ line.gone }}</span>
            </td>
            <td class="cell-wraps text-toned">
              <span v-if="line.fundedBy" class="identifier">{{ line.fundedBy }}</span
              ><span v-else class="text-muted">–</span>
            </td>
          </RecordRow>
        </tbody>
        <tfoot>
          <tr>
            <th scope="row" class="text-start" colspan="3">{{ words.register.allAssets }}</th>
            <td class="text-end"><MoneyText :cents="totals.cost" /></td>
            <td colspan="2" />
            <td class="text-end"><MoneyText :cents="totals.charge" /></td>
            <td class="text-end"><MoneyText :cents="totals.accumulated" /></td>
            <td class="text-end"><MoneyText :cents="totals.bookValue" /></td>
            <td />
          </tr>
        </tfoot>
      </table>
    </div>
    <ul class="flex flex-wrap gap-x-4 gap-y-1 px-3 sm:px-2" :aria-label="packWords.figure.rules" data-testid="asset-rate-rules">
      <li v-for="rule in rateRules" :key="rule.id">
        <DrillLink kind="record" :to="rule.to" :label="packWords.figure.openRule(rule.title)" marked class="type-label">{{ rule.title }}</DrillLink>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.asset-table th,
.asset-table td {
  padding-inline: 0.5rem;
  vertical-align: top;
}

/* Long headers wrap so the ten columns fit beside the sidebar. */
.asset-table thead th {
  white-space: normal;
  vertical-align: bottom;
}

.asset-cells {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.375rem 0.75rem;
}

.asset-cells dt {
  font-size: 0.75rem;
  color: var(--ink-muted);
}

.asset-cells dd {
  font-size: 0.875rem;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
</style>
