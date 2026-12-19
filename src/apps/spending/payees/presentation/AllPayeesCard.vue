<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { words } from './words'
import { words as partyWords } from '../application/words'
import { keyOfPayee } from '../domain/payeeDetails'
import { payeeKey } from '../domain/payeeKey'
import type { PayeeTotals } from '../domain/payeeTotals'
import type { PayeePeriod } from '../domain/payeePeriod'
import { editPayeeLink, payeePageLink } from '../../overview/presentation/spendingLinks'
import type { Payee } from '../../workbook/domain/payee'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { usePhoneLayout } from '../../../../shared/layout/viewport'
import { normaliseIban } from '../../../../shared/text/fold'
import { groupedIban } from '../../../../shared/text/iban'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import RowMenu from '../../../../shared/ui/RowMenu.vue'
import { editAction, openAction, pickAction } from '../../../../shared/ui/rowMenu'
import type { RowActions } from '../../../../shared/ui/rowMenu'
import SearchField from '../../../../shared/ui/SearchField.vue'
import SelectionBar from '../../../../shared/ui/SelectionBar.vue'
import ShowAllButton, { FIRST_SHOWN } from '../../../../shared/ui/ShowAllButton.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'

/**
 * Every payee of the period from A to Z, each with their IBANs and opening their entries, found by any of their names or an IBAN.
 * Select picks payees to merge instead, and a picked payee stays listed whatever the search, so payees found by different
 * searches can be merged together. A long press or a right click on a payee offers their page, their details and Pick, which starts
 * picking with that payee.
 */
const props = defineProps<{
  totals: readonly PayeeTotals[]
  period: PayeePeriod
  /** The keys of the payees who are people. */
  people: ReadonlySet<string>
  /** The payees you keep details of, whose other names find them too. */
  payees: readonly Payee[]
}>()
/** The keys of the payees picked to merge, or null while a tap opens a payee. */
const picked = defineModel<ReadonlySet<string> | null>('picked', { required: true })
const emit = defineEmits<{ merge: [payees: readonly PayeeTotals[]] }>()

const phone = usePhoneLayout()

const find = ref('')
const allShown = ref(false)
watch([find, () => props.period], () => (allShown.value = false))
watch(
  () => props.period,
  () => {
    if (picked.value !== null) picked.value = new Set()
  },
)

const found = computed(() => {
  const name = payeeKey(find.value)
  const iban = normaliseIban(find.value)
  const namesOf = new Map(props.payees.map((payee) => [keyOfPayee(payee), payee.names.map(payeeKey)]))
  return props.totals.filter(
    (payee) =>
      picked.value?.has(payee.key) === true ||
      name === '' ||
      (namesOf.get(payee.key) ?? [payee.key]).some((held) => held.includes(name)) ||
      (iban !== '' && payee.ibans.some((held) => held.includes(iban))),
  )
})
const lines = computed(() =>
  (allShown.value ? found.value : found.value.slice(0, FIRST_SHOWN)).map((payee) => ({
    payee,
    caption: [
      ...(props.people.has(payee.key) ? [partyWords.parties.person] : []),
      plural(words.entries(payee.rows), payee.rows),
      ...(payee.latest === null ? [] : [words.newest(dayLabel(payee.latest))]),
    ].join(' · '),
    ibans: payee.ibans.map(groupedIban),
  })),
)

function pick(key: string): void {
  const current = new Set(picked.value ?? [])
  if (current.has(key)) current.delete(key)
  else current.add(key)
  picked.value = current
}

const pickedTotals = computed(() => props.totals.filter((payee) => picked.value?.has(payee.key) === true))

/** The actions of the payee a long press or a right click asks for, or null while none is asked. */
const menu = ref<RowActions | null>(null)

function showMenu(payee: PayeeTotals): void {
  menu.value = {
    title: payee.name,
    actions: [
      openAction(payeePageLink(payee.key, props.period)),
      editAction(editPayeeLink(payee.key, props.period), words.edit.edit),
      ...(props.totals.length > 1 ? [pickAction(() => pick(payee.key))] : []),
    ],
  }
}
</script>

<template>
  <div class="flex flex-col">
    <SelectionBar v-if="picked !== null" :count="picked.size" @cancel="picked = null">
      <UButton :label="words.merge.action" icon="i-lucide-merge" :disabled="picked.size < 2" data-testid="spending-payees-merge" @click="emit('merge', pickedTotals)" />
    </SelectionBar>
    <AppCard :title="words.all.title" :subtitle="totals.some((payee) => payee.ibans.length > 0) ? words.all.subtitle : undefined" data-testid="spending-payees-all">
      <template v-if="totals.length > 0" #header>
        <div class="flex items-center gap-2">
          <SearchField v-model="find" :label="words.all.find" :placeholder="words.all.findPlaceholder" data-testid="spending-payees-find" />
          <UButton
            v-if="picked === null && totals.length > 1"
            v-bind="phone ? {} : { label: words.all.select }"
            :aria-label="words.all.selectHelp"
            icon="i-lucide-list-checks"
            color="neutral"
            variant="outline"
            class="ms-auto shrink-0"
            data-testid="spending-payees-select"
            @click="picked = new Set()"
          />
        </div>
      </template>
      <EmptyState v-if="totals.length === 0" line :title="words.all.none" data-testid="spending-payees-all-none" />
      <EmptyState v-else-if="lines.length === 0" line :title="words.all.unmatched" data-testid="spending-payees-all-unmatched" />
      <ul v-else class="flex flex-col py-2">
        <ListRow
          v-for="line in lines"
          :key="line.payee.key"
          :page="payeePageLink(line.payee.key, period)"
          :picked="picked === null ? null : picked.has(line.payee.key)"
          :menu="picked === null"
          :title="line.payee.name"
          :caption="line.caption"
          class="border-t border-default first:border-t-0"
          data-testid="spending-payees-all-row"
          @pick="pick(line.payee.key)"
          @menu="showMenu(line.payee)"
        >
          <template v-if="line.ibans.length > 0" #details>
            <span v-for="iban in line.ibans" :key="iban" class="figure type-caption break-all" data-testid="spending-payee-iban">{{ iban }}</span>
          </template>
        </ListRow>
      </ul>
      <ShowAllButton v-if="found.length > FIRST_SHOWN" v-model:expanded="allShown" :total="found.length" class="px-4 pb-4 sm:px-5" />
    </AppCard>
    <RowMenu v-model="menu" />
  </div>
</template>
