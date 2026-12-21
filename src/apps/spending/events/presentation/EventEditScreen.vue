<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { words } from './words'
import { addEvent, changeEvent, deleteEvent } from '../application/eventWrites'
import { eventProblem, newEvent } from '../domain/events'
import { words as eventWords } from '../domain/words'
import { eventLink, eventNamed, SPENDING_EVENT_EDIT_ROUTE, SPENDING_EVENTS_ROUTE } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { words as spendingWords } from '../../words'
import { parseCivilDate } from '../../../../shared/calendar/civilDate'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'

/** Adds an event, or edits the name and days of the one `?event=` names, with Delete, which puts the parts put in it by hand back on their days. */
const store = useSpendingBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const adding = computed(() => route.path !== SPENDING_EVENT_EDIT_ROUTE)
const named = computed(() => (adding.value || state.workbook === null ? null : eventNamed(state.workbook.events, route.query.event)))
const { form, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address: [adding, () => route.query.event],
  found: () => adding.value || named.value !== null,
  fill: () => ({ name: named.value?.name ?? '', from: named.value?.days.from ?? '', to: named.value?.days.to ?? '' }),
})
/** The event while the page shows it, held while a save or delete leaves, so its title and Delete stay until the page is gone. */
const { record: event } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)

const back = computed(() => (adding.value || event.value === null ? { to: SPENDING_EVENTS_ROUTE, label: words.page.allEvents } : { to: eventLink(event.value), label: event.value.name }))
const missing = { title: screenWords.event, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-calendar-x' }

const name = computed(() => form.value?.name ?? '')
const from = computed(() => form.value?.from ?? '')
const to = computed(() => form.value?.to ?? '')

const { tried, markTried } = useTried()

const days = computed(() => {
  const [first, last] = [parseCivilDate(from.value), parseCivilDate(to.value)]
  return first === null || last === null ? null : { from: first, to: last }
})

const errors = computed(() => {
  const problem = days.value === null ? null : eventProblem(name.value, days.value)
  return {
    name: name.value.trim() === '' ? eventWords.blank : null,
    from: parseCivilDate(from.value) === null ? words.edit.noDay : null,
    to: parseCivilDate(to.value) === null ? words.edit.noDay : problem === 'ends-before' ? eventWords.endsBefore : null,
  }
})

/** How many parts were put in the event by hand, which Delete puts back on their days. */
const putIn = computed(() => {
  const shown = event.value
  const book = state.workbook
  return shown === null || book === null ? 0 : book.items.filter((item) => item.event === shown.id).length
})

async function save(): Promise<void> {
  markTried()
  const chosen = days.value
  if (chosen === null || Object.values(errors.value).some((error) => error !== null)) return
  const changing = event.value
  const done =
    changing === null
      ? await writes.write(words.added, (unit) => addEvent(unit, newEvent(name.value, chosen)), { failedTitle: spendingWords.form.notAdded })
      : await writes.write(words.saved, (unit) => changeEvent(unit, changing, { name: name.value, days: chosen }), { failedTitle: spendingWords.form.notSaved })
  if (!done) return
  leaving.value = true
  page.value?.leave(changing === null ? SPENDING_EVENTS_ROUTE : eventLink(changing))
}

async function remove(): Promise<void> {
  const shown = event.value
  const records = state.records
  if (shown === null || records === null) return
  leaving.value = true
  if (await writes.write(words.deleted, (unit) => deleteEvent(unit, records, shown), { key: 'delete', failedTitle: spendingWords.form.notDeleted })) page.value?.leaveTo(SPENDING_EVENTS_ROUTE)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.edit.addTitle : words.edit.editTitle"
    :description="adding ? '' : (event?.name ?? '')"
    :missing="missing"
    form-id="spending-event"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-event"
    class="max-w-measure"
    data-testid="spending-event-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null">
      <UFormField :label="words.edit.name" :error="(tried && errors.name) || false" class="sm:col-span-2">
        <UInput v-model="form.name" class="w-full" data-testid="spending-event-name" />
      </UFormField>
      <UFormField :label="words.edit.from" :error="(tried && errors.from) || false">
        <DayField v-model="form.from" class="w-full" data-testid="spending-event-from" />
      </UFormField>
      <UFormField :label="words.edit.to" :error="(tried && errors.to) || false">
        <DayField v-model="form.to" v-bind="form.from === '' ? {} : { min: form.from }" class="w-full" data-testid="spending-event-to" />
      </UFormField>
      <p class="type-aside sm:col-span-2">
        {{ !adding && putIn > 0 ? words.edit.deleteHelp(plural(words.edit.parts(putIn), putIn)) : words.edit.help }}
      </p>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && event !== null"
        :label="words.edit.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-event-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
