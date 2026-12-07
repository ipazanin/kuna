<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import { amountForTyping } from '../../../../../../shared/money/typedAmount'
import type { ReadRecord } from '../../../../../../shared/storage/domain/recordsRead'
import { useRecordWrites } from '../../../../../../shared/storage/presentation/useRecordWrites'
import DayField from '../../../../../../shared/ui/DayField.vue'
import EditPage from '../../../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../../../shared/ui/FormGrid.vue'
import IbanTagsField from '../../../../../../shared/ui/IbanTagsField.vue'
import MoneyInput from '../../../../../../shared/ui/MoneyInput.vue'
import { detailsStateOf } from '../../../../../../shared/ui/detailsPage'
import { useWorkbook } from '../../../../workbook/application/workbookStore'
import { recordsOfKindIn } from '../../../../workbook/domain/readWorkbook'
import { draftTextOf } from '../../../../workbook/domain/recordDrafts'
import { useFactTabEditForm } from '../../../../workbook/presentation/useFactTabEditForm'
import type { Employee } from '../../domain/employees/employees'
import { employeeFieldOf, employeeOfFields } from '../../domain/employees/employeesReading'
import { EMPLOYEE_RECORDS } from '../../domain/hrDooKinds'
import { EMPLOYEE_WRITES } from '../../domain/hrDooWrites'
import { EMPLOYEE_COLUMNS } from '../editorColumns'
import { words as packWords } from '../words'
import { COMPANY_EMPLOYEE_NEW_ROUTE, EMPLOYEES_LINK, employeeLink, employeeSlugNamed } from './employeeLinks'
import { employeeName } from './salariesView'
import { words } from './words'

/**
 * Adds an employee, or edits the one `?employee=` names by their short name: every field the employees table edits, saved in one
 * write with Undo. It starts from the employee's stored fields, so a field it does not show is kept, and it refuses what the table
 * refuses, each reason under its field. Delete shows only while no travel order names the employee, and the reason in its place otherwise.
 */
const store = useWorkbook()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const said = words.employeeForm
const columns = packWords.employeeColumns

type TextField = 'employee' | 'name' | 'residence_city' | 'dependants' | 'birth_year'
type DateField = 'from' | 'to'

interface EmployeeForm {
  texts: Record<TextField, string>
  days: Record<DateField, string>
  ibans: string[]
  agreedGross: string
  pensionPillarTwo: boolean
  director: boolean
}

const adding = computed(() => route.path === COMPANY_EMPLOYEE_NEW_ROUTE)
const slug = computed(() => employeeSlugNamed(route.query.employee) ?? '')
const kindRead = computed(() => (state.records === null || state.records === undefined ? null : recordsOfKindIn(state.records, EMPLOYEE_RECORDS)))
const stored = computed((): ReadRecord<Employee> | null => (adding.value ? null : (kindRead.value?.records.find((candidate) => candidate.record.slug === slug.value) ?? null)))

function formOf(record: ReadRecord<Employee> | null): EmployeeForm {
  const fields = record?.fields ?? {}
  const text = (name: string) => draftTextOf(fields[name], EMPLOYEE_COLUMNS.find((column) => column.name === name)?.kind ?? 'text')
  const agreed = record?.record.agreedGross ?? null
  return {
    texts: { employee: text('employee'), name: text('name'), residence_city: text('residence_city'), dependants: text('dependants'), birth_year: text('birth_year') },
    days: { from: text('from'), to: text('to') },
    ibans: [...(record?.record.ibans ?? [])],
    agreedGross: agreed === null ? '' : amountForTyping(agreed),
    // A new employee starts in pillar II, as a new row of the table does.
    pensionPillarTwo: record === null ? true : record.record.pensionPillarTwo,
    director: record?.record.director ?? false,
  }
}

const form = ref<EmployeeForm | null>(null)
/** The form as the page opened it, which tells what was changed since. */
const opened = ref<EmployeeForm | null>(null)
/** Holds the page on the employee while its save or delete leaves, since a renamed or deleted employee is gone from the books first. */
const leaving = ref(false)

function fill(): void {
  if (!adding.value && stored.value === null) return
  form.value = formOf(stored.value)
  opened.value = formOf(stored.value)
}
watch([adding, slug], () => {
  form.value = null
  fill()
})
watch(stored, () => {
  if (form.value === null) fill()
})
fill()

const changed = computed(() => form.value !== null && !leaving.value && JSON.stringify(form.value) !== JSON.stringify(opened.value))
const pageState = computed(() => detailsStateOf(state, form.value !== null && (adding.value || stored.value !== null || leaving.value)))
const named = computed(() => (stored.value === null ? '' : employeeName(stored.value.record)))
const back = computed(() => (adding.value || stored.value === null ? { to: EMPLOYEES_LINK, label: words.employeePage.allEmployees } : { to: employeeLink(slug.value), label: named.value }))
const missing = { title: words.employeePage.employee, line: words.employeePage.missing, description: words.employeePage.missingHelp, icon: 'i-lucide-user-x' }

/** Delete shows in place of the reason, such as travel orders that name the employee, only while it is null. */
const { errorOf, trySave, deleteRefused } = useFactTabEditForm({
  rules: EMPLOYEE_WRITES,
  columns: EMPLOYEE_COLUMNS,
  make: employeeOfFields,
  stored,
  draft: () => {
    const shown = form.value
    if (shown === null) return null
    return {
      fields: {
        ...shown.texts,
        ...shown.days,
        iban: shown.ibans.join(', '),
        pension_pillar_2: shown.pensionPillarTwo ? 'TRUE' : '',
        director: shown.director ? 'TRUE' : '',
      },
      amounts: { agreed_gross: shown.agreedGross },
    }
  },
  fieldOf: employeeFieldOf,
  nameField: 'employee',
  amountError: said.amountError,
})

async function save(): Promise<void> {
  const after = trySave()
  if (after === null) return
  const before = stored.value
  const written = await writes.write(
    before === null ? said.added : said.saved,
    (unit) => (before === null ? unit.of(EMPLOYEE_WRITES).add(after) : unit.of(EMPLOYEE_WRITES).change(before.record, after)),
    { failedTitle: said.notSaved },
  )
  if (!written) return
  leaving.value = true
  if (adding.value) page.value?.leave(EMPLOYEES_LINK)
  // A new short name leaves the page the person came from naming no employee, so the renamed employee's page takes its place.
  else if (after.slug !== slug.value) page.value?.leaveTo(employeeLink(after.slug))
  else page.value?.leave(employeeLink(after.slug))
}

async function remove(): Promise<void> {
  const before = stored.value
  if (before === null) return
  leaving.value = true
  const removed = await writes.write(said.deleted, (unit) => unit.of(EMPLOYEE_WRITES).remove(before.record), { key: 'delete', failedTitle: said.notDeleted })
  if (removed) page.value?.leaveTo(EMPLOYEES_LINK)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? said.addTitle : said.editTitle"
    :description="adding ? '' : named"
    :missing="missing"
    form-id="employee-form"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="employee"
    class="max-w-measure"
    data-testid="employee-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="employee-form">
      <UFormField :label="columns.employee" :help="said.employeeHelp" :error="errorOf('employee')">
        <UInput v-model="form.texts.employee" autocapitalize="none" class="w-full" data-testid="employee-employee" />
      </UFormField>
      <UFormField :label="columns.name" :error="errorOf('name')">
        <UInput v-model="form.texts.name" :placeholder="columns.namePlaceholder" class="w-full" data-testid="employee-name" />
      </UFormField>
      <UFormField :label="columns.iban" :help="said.ibansHelp" :error="errorOf('iban')" class="sm:col-span-2">
        <IbanTagsField v-model="form.ibans" class="w-full" data-testid="employee-ibans" />
      </UFormField>
      <UFormField :label="columns.residence_city" :error="errorOf('residence_city')">
        <UInput v-model="form.texts.residence_city" :placeholder="columns.cityPlaceholder" class="w-full" data-testid="employee-residence-city" />
      </UFormField>
      <UFormField :label="columns.agreed_gross" :error="errorOf('agreed_gross')">
        <MoneyInput v-model="form.agreedGross" class="w-full" data-testid="employee-agreed-gross" />
      </UFormField>
      <UFormField :label="columns.from" :error="errorOf('from')">
        <DayField v-model="form.days.from" class="w-full" data-testid="employee-from" />
      </UFormField>
      <UFormField :label="columns.to" :error="errorOf('to')">
        <DayField v-model="form.days.to" class="w-full" data-testid="employee-to" />
      </UFormField>
      <UFormField :label="columns.dependants" :error="errorOf('dependants')">
        <UInput v-model="form.texts.dependants" inputmode="numeric" placeholder="0" class="w-full" data-testid="employee-dependants" />
      </UFormField>
      <UFormField :label="columns.birth_year" :error="errorOf('birth_year')">
        <UInput v-model="form.texts.birth_year" inputmode="numeric" class="w-full" data-testid="employee-birth-year" />
      </UFormField>
      <UFormField :help="said.pillarHelp" :error="errorOf('pension_pillar_2')" class="sm:col-span-2">
        <USwitch v-model="form.pensionPillarTwo" :label="columns.pension_pillar_2" data-testid="employee-pension-pillar-2" />
      </UFormField>
      <UFormField :help="said.directorHelp" :error="errorOf('director')" class="sm:col-span-2">
        <USwitch v-model="form.director" :label="columns.director" data-testid="employee-director" />
      </UFormField>
    </FormGrid>
    <template #start>
      <template v-if="!adding && stored !== null">
        <p v-if="deleteRefused !== null" class="type-caption" data-testid="employee-delete-refused">{{ deleteRefused }}</p>
        <UButton
          v-else
          :label="said.delete"
          icon="i-lucide-trash-2"
          color="error"
          variant="ghost"
          :loading="writes.saving('delete')"
          :disabled="writes.busy.value || writes.refused.value"
          data-testid="employee-delete"
          @click="remove"
        />
      </template>
    </template>
  </EditPage>
</template>
