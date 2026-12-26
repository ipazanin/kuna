<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { onBeforeRouteLeave, useRoute } from 'vue-router'
import type { RouteLocationNormalized } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'

import { parseCivilDate, today, yearOf } from '../../../../shared/calendar/civilDate'
import type { CivilDate } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { amountForTyping, typedAmount } from '../../../../shared/money/typedAmount'
import { NO_RECORDS, recordWithId } from '../../../../shared/storage/domain/recordsRead'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { addsForField, holdPage, takeHeldPage } from '../../../../shared/ui/heldPage'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'
import ClientField from '../../invoicing/presentation/ClientField.vue'
import { COMPANY_CLIENT_NEW_ROUTE, newClientLink } from '../../invoicing/presentation/invoicingLinks'
import { useWorkbook } from '../../workbook/application/workbookStore'
import type { BillingItem } from '../../workbook/domain/billingPlan'
import { newestBookingOf } from '../../workbook/domain/workbook'
import { BILLING_WRITES, newBillingItem } from '../application/billingWrites'
import { itemStatistics } from '../domain/itemStatistics'
import { COMPANY_BILLING_ROW_NEW_ROUTE, billingRowIdNamed, billingRowLink, planLink } from './billingRowLinks'
import { words } from './words'

/**
 * Adds a plan row, or edits the one `?row=` names: its item, the day it becomes billable, its amount, client and description,
 * saved in one write with Undo. A change writes only the fields that differ, so a formula amount left alone is never rewritten.
 * A new row starts on the newest booking and the billing client. New client opens the page that adds one, which picks the new
 * client here on the way back with nothing typed lost. Delete takes the row out with Undo.
 */
const store = useWorkbook()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

interface BillingRowForm {
  item: string
  date: string
  amount: string
  client: string
  description: string
}

const adding = computed(() => route.path === COMPANY_BILLING_ROW_NEW_ROUTE)
const id = computed(() => (adding.value ? null : billingRowIdNamed(route.query.row)))
/** The row as the app read it, which a change is written against. */
const stored = computed((): BillingItem | null => (id.value === null ? null : (recordWithId(state.records?.['outgoing-plan'] ?? NO_RECORDS, id.value)?.record ?? null)))

const clients = computed(() => state.workbook?.clients ?? [])
const clientItems = computed(() => clients.value.map((client) => ({ label: client.name || client.slug, value: client.slug })))
const terms = computed(() => state.workbook?.settings.billing ?? null)

function clientNameOf(slug: string): string {
  return clients.value.find((client) => client.slug === slug)?.name || slug
}

/** "Monthly Fee for Northwind, 31 Oct 2026", as the page and its toasts name the row. */
function named(row: Pick<BillingItem, 'item' | 'client' | 'date'>): string {
  return words.form.named(row.item, clientNameOf(row.client), dayLabel(row.date))
}

function formOf(row: BillingItem | null): BillingRowForm {
  if (row !== null) return { item: row.item, date: row.date, amount: amountForTyping(row.amount), client: row.client, description: row.description }
  const billingClient = terms.value?.client ?? ''
  const start: CivilDate = newestBookingOf(state.workbook?.transactions ?? []) ?? today()
  return {
    item: '',
    date: start,
    amount: '',
    client: clients.value.some((client) => client.slug === billingClient) ? billingClient : (clients.value[0]?.slug ?? ''),
    description: '',
  }
}

const { form, opened, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address: [adding, id],
  adding: () => adding.value,
  named: () => stored.value,
  fill: formOf,
  kept: () => takeHeldPage<BillingRowForm>(route.fullPath),
})

const keepsTyped = (to: RouteLocationNormalized): boolean => addsForField(to, [COMPANY_CLIENT_NEW_ROUTE], ['client'])

onBeforeRouteLeave((to) => {
  if (keepsTyped(to) && form.value !== null && opened.value !== null)
    holdPage({
      page: route.fullPath,
      label: words.page.backToRow,
      form: { ...form.value },
      opened: opened.value,
      fields: ['client'],
      picked: (typed, _field, slug) => ({ ...typed, client: slug }),
    })
})

const back = computed(() => (adding.value || stored.value === null ? { to: planLink(), label: words.page.allRows } : { to: billingRowLink(stored.value), label: stored.value.item }))
const missing = { title: words.page.row, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-calendar-x' }
const title = computed(() => (adding.value ? words.form.addTitle : words.form.editTitle))
const description = computed(() => (adding.value || stored.value === null ? '' : named(stored.value)))

/** Every item the plan uses, largest first, then the items the terms name, then those typed here. */
const created = ref<string[]>([])
const itemChoices = computed(() => {
  const used = itemStatistics(state.workbook?.billingPlan ?? []).items.map((total) => total.item)
  const named = [terms.value?.monthlyItem, terms.value?.subscriptionItem, terms.value?.bonusItem].filter((item): item is string => item !== undefined && item !== '')
  return [...new Set([...used, ...named, ...created.value])]
})

function createItem(text: string): void {
  const typed = text.trim()
  if (typed === '' || form.value === null) return
  created.value = [...created.value, typed]
  form.value.item = typed
}

const parsedAmount = computed(() => {
  const cents = typedAmount(form.value?.amount ?? '')
  return cents !== null && cents > 0 ? cents : null
})

const errors = computed(() => ({
  item: (form.value?.item.trim() ?? '') === '' ? words.form.itemError : null,
  date: parseCivilDate(form.value?.date ?? '') === null ? words.form.dateError : null,
  amount: parsedAmount.value === null ? words.form.amountError : null,
  client: (form.value?.client ?? '') === '' ? words.form.clientError : null,
}))

const valid = computed(() => Object.values(errors.value).every((error) => error === null))
const { tried, markTried } = useTried()

async function save(): Promise<void> {
  markTried()
  const shown = form.value
  const day = parseCivilDate(shown?.date ?? '')
  if (!valid.value || shown === null || day === null || parsedAmount.value === null) return
  const typed = newBillingItem({ item: shown.item, date: day, amount: parsedAmount.value, client: shown.client, description: shown.description })
  const before = stored.value
  const after: BillingItem = before === null ? typed : { ...typed, id: before.id }
  const written = await writes.write(
    before === null ? words.form.added : words.form.saved,
    (unit) => (before === null ? unit.of(BILLING_WRITES).add(after) : unit.of(BILLING_WRITES).change(before, after)),
    { description: named(after), undone: named(before ?? after), failedTitle: before === null ? words.form.notAdded : words.form.notSaved },
  )
  if (!written) return
  leaving.value = true
  page.value?.leave(before === null ? planLink(yearOf(after.date)) : billingRowLink(after))
}

async function remove(): Promise<void> {
  const before = stored.value
  if (before === null) return
  leaving.value = true
  const removed = await writes.write(words.form.deleted, (unit) => unit.of(BILLING_WRITES).remove(before), {
    key: 'delete',
    description: named(before),
    undone: named(before),
    failedTitle: words.form.notDeleted,
  })
  if (removed) page.value?.leaveTo(planLink(yearOf(before.date)))
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="title"
    :description="description"
    :missing="missing"
    form-id="billing-row"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="billing-row"
    :keeps-typed="keepsTyped"
    class="max-w-measure"
    data-testid="billing-row-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="billing-row-form">
      <UFormField :label="words.form.item" :error="(tried && errors.item) || false" :help="words.form.itemHelp" class="sm:col-span-2">
        <USelectMenu
          v-model="form.item"
          :items="itemChoices"
          create-item
          :placeholder="words.form.itemPlaceholder"
          :search-input="{ placeholder: words.form.itemSearch }"
          class="w-full"
          data-testid="billing-row-item"
          @create="createItem"
        />
      </UFormField>
      <UFormField :label="words.form.billableFrom" :error="(tried && errors.date) || false" :help="words.form.billableHelp">
        <DayField v-model="form.date" class="w-full" />
      </UFormField>
      <UFormField :label="words.form.amount" :error="(tried && errors.amount) || false">
        <MoneyInput v-model="form.amount" :placeholder="words.form.amountPlaceholder" class="w-full" data-testid="billing-row-amount" />
      </UFormField>
      <ClientField
        v-model="form.client"
        :label="words.form.client"
        :error="(tried && errors.client) || false"
        :items="clientItems"
        :placeholder="words.form.clientPlaceholder"
        :new-client="newClientLink('client')"
        test-id="billing-row-client"
        class="sm:col-span-2"
      />
      <UFormField :label="words.form.description" :help="words.form.descriptionHelp" class="sm:col-span-2">
        <UInput v-model="form.description" class="w-full" data-testid="billing-row-description" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && stored !== null"
        :label="words.form.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="billing-row-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
