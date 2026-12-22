<script setup lang="ts">
import { computed, provide, ref } from 'vue'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import AppCard from '../../shared/ui/AppCard.vue'
import AppDialog from '../../shared/ui/AppDialog.vue'
import { CHANGES_REFUSED } from '../../shared/ui/changesRefused'
import CurrencySelect from '../../shared/ui/CurrencySelect.vue'
import DayField from '../../shared/ui/DayField.vue'
import DayTimeField from '../../shared/ui/DayTimeField.vue'
import FigureTable from '../../shared/ui/FigureTable.vue'
import FormGrid from '../../shared/ui/FormGrid.vue'
import LabelPickerDialog from '../../shared/ui/LabelPickerDialog.vue'
import LabelsSelect from '../../shared/ui/LabelsSelect.vue'
import type { Label } from '../../shared/categorising/domain/labels'
import { recordIdOf } from '../../shared/storage/domain/recordId'
import type { RecordId } from '../../shared/storage/domain/recordId'
import { recordKind } from '../../shared/storage/domain/recordKind'
import MoneyInput from '../../shared/ui/MoneyInput.vue'
import MoneyText from '../../shared/ui/MoneyText.vue'
import OptionalSelect from '../../shared/ui/OptionalSelect.vue'
import { moneyFromCents, plainAmount } from '../../shared/money/money'
import { typedAmount } from '../../shared/money/typedAmount'
import GallerySection from './GallerySection.vue'
import LabelsSelectEmptySpecimen from './LabelsSelectEmptySpecimen.vue'
import { TONE_ICONS } from '../../shared/ui/toneText'

const formOpen = ref(false)
/** Made-up labels of a kind only the gallery has. */
const GALLERY_LABELS = recordKind<Label>('gallery-label', {
  en: { one: 'label', many: 'labels', article: 'a' },
  hr: { one: 'oznaka', of: 'oznake', few: 'oznake', other: 'oznaka', gender: 'feminine' },
})
const galleryLabels = ref<Label[]>([
  { id: recordIdOf(GALLERY_LABELS, 'renovation'), name: 'Renovation' },
  { id: recordIdOf(GALLERY_LABELS, 'berlin'), name: 'Berlin conference' },
  { id: recordIdOf(GALLERY_LABELS, 'car'), name: 'New car' },
])
const noLabels = ref<readonly RecordId[]>([])
const someLabels = ref<readonly RecordId[]>([recordIdOf(GALLERY_LABELS, 'renovation'), recordIdOf(GALLERY_LABELS, 'berlin')])

/** The picked ids with a new label of the typed name, which the gallery adds to its labels. */
function withGalleryLabel(picked: readonly RecordId[], name: string): readonly RecordId[] {
  const label = { id: recordIdOf(GALLERY_LABELS, String(galleryLabels.value.length)), name: name.trim() }
  galleryLabels.value = [...galleryLabels.value, label]
  return [...picked, label.id]
}
const pickerOpen = ref(false)
const carriedByAll = ref<ReadonlySet<RecordId>>(new Set([recordIdOf(GALLERY_LABELS, 'berlin')]))
const pickerChoices = computed(() => galleryLabels.value.map((label) => ({ label, onAll: carriedByAll.value.has(label.id) })))

/** Puts the label on the gallery's picked rows or takes it off, as a screen's write would. */
function galleryApply(label: Label, on: boolean): void {
  const carried = new Set(carriedByAll.value)
  if (on) carried.add(label.id)
  else carried.delete(label.id)
  carriedByAll.value = carried
  pickerOpen.value = false
}

function galleryAddAndApply(name: string): void {
  const label = { id: recordIdOf(GALLERY_LABELS, String(galleryLabels.value.length)), name: name.trim() }
  galleryLabels.value = [...galleryLabels.value, label]
  galleryApply(label, true)
}
const refusedOpen = ref(false)
const savingOpen = ref(false)
// Only a dialog marked `changes` shows it, so the other specimens stay as they are.
provide(
  CHANGES_REFUSED,
  ref({ title: 'A newer version of Kuna saved this file', description: 'Until you reload, Kuna shows this file and saves nothing to it.', reloadLabel: 'Reload', reload: () => {} }),
)
const tableOpen = ref(false)
const confirmOpen = ref(false)
const questionOpen = ref(false)
const errorsShown = ref(false)
const boxTicked = ref(false)
const radioPicked = ref('A radio picked')
const gridInterest = ref('')
const dialogInterest = ref('')
const subsidised = ref(true)
const firstInstalment = ref('2026-07-12')
const blankDay = ref('')
const laterDay = ref('2026-11-20')
const savingDay = ref('2026-03-01')
const earlierDay = ref('2026-10-30')
const wrongDay = ref('')
const changedDay = ref<string | null>(null)
const leftAt = ref('2026-03-12 07:30')
const blankMoment = ref('')
const dayWithoutTime = ref('2026-03-12')
const typedMoney = ref('')
const givenMoney = ref(plainAmount(moneyFromCents(150000)))
const disabledMoney = ref(plainAmount(moneyFromCents(150000)))
const wrongMoney = ref('')
const pickedCurrency = ref('EUR')
const namedCurrency = ref('USD')
const optionalCurrency = ref('')
const keptCurrency = ref('EUR')
const wrongCurrency = ref('')
const GALLERY_ROOMS = [
  { label: 'Kitchen', value: 'kitchen' },
  { label: 'Living room', value: 'living' },
  { label: 'Bedroom', value: 'bedroom' },
]
const GALLERY_PLACES = [
  [
    { label: 'Kitchen', value: 'kitchen' },
    { label: 'Living room', value: 'living' },
  ],
  [
    { label: 'Garage', value: 'garage' },
    { label: 'Garden', value: 'garden' },
  ],
]
const GALLERY_SPACES = [
  { label: 'Kitchen', value: 'kitchen', description: 'kitchen' },
  { label: 'Workshop behind the garage', value: 'garage-workshop', description: 'garage-workshop' },
  { label: 'Spare room upstairs', value: 'spare-room-upstairs', description: 'spare-room-upstairs' },
]
const emptyRoom = ref('')
const pickedRoom = ref('kitchen')
const keptRoom = ref('bedroom')
const groupedPlace = ref('garden')
const fixedRoom = ref('living')
const wideSpace = ref('')
const readMoney = computed(() => typedAmount(typedMoney.value))

const ROWS = [
  { due: '20 Oct 2026', payment: moneyFromCents(82220), interest: moneyFromCents(39992), principal: moneyFromCents(42228) },
  { due: '20 Nov 2026', payment: moneyFromCents(82220), interest: moneyFromCents(39854), principal: moneyFromCents(42366) },
  { due: '20 Dec 2026', payment: moneyFromCents(82220), interest: moneyFromCents(39716), principal: moneyFromCents(42504) },
] as const
</script>

<template>
  <GallerySection
    id="form-grid"
    title="FormGrid"
    description="Two fields to a row from 640 px, the labels in a row of their own, so the inputs line up however long a label runs. A wide field spans the row, and so does an alert, with its icon beside its title."
  >
    <AppCard as="div" class="p-5">
      <FormGrid data-testid="gallery-form-grid">
        <UFormField label="Name" :error="(errorsShown && 'A name, such as Home loan') || false">
          <UInput placeholder="Home loan" class="w-full" />
        </UFormField>
        <UFormField label="Interest the bank charged before the first instalment, if it did" help="What the bank charged from the payout.">
          <MoneyInput v-model="gridInterest" placeholder="0.00" class="w-full" />
        </UFormField>
        <UFormField label="Monthly instalments" help="240 for 20 years.">
          <UInput inputmode="numeric" class="w-full" />
        </UFormField>
        <UFormField label="First instalment">
          <DayField v-model="firstInstalment" class="w-full" />
        </UFormField>
        <USwitch v-model="subsidised" label="A subsidy pays part of each instalment" description="A switch takes the whole row." />
        <UAlert
          :icon="TONE_ICONS.warning"
          color="warning"
          variant="subtle"
          title="Moving the first instalment later deletes what came before it"
          description="An alert takes the whole row."
          data-testid="gallery-form-grid-alert"
        />
        <UAlert color="info" variant="subtle" title="An alert without an icon takes the whole row too" />
        <UFormField label="Note" class="sm:col-span-2">
          <UInput class="w-full" />
        </UFormField>
      </FormGrid>
      <div class="mt-4 flex flex-wrap items-start gap-6">
        <USwitch v-model="errorsShown" label="Show the errors" />
        <UCheckbox v-model="boxTicked" label="A checkbox, unticked" />
        <URadioGroup v-model="radioPicked" :items="['A radio picked', 'One not picked']" />
      </div>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="money-input"
    title="MoneyInput"
    description="An amount of money, bound with v-model to the text shown, which typedAmount reads. It groups thousands while it is typed in the language on screen, takes a decimal mark with two digits at most, reads a group mark typed after a number as the decimal mark until a third digit follows it, turns 3k into 3,000 and 1.5m into 1,500,000 at once, and adds the cents when it is left. It holds zero or more, so a typed minus is dropped, and a paste that does not read as one amount leaves it as it was."
  >
    <AppCard as="div" class="p-5">
      <FormGrid>
        <UFormField label="Amount" help="Try 3k, 0.2k, 1.5m or paste 1.234,56.">
          <MoneyInput v-model="typedMoney" placeholder="0.00" class="w-full" />
        </UFormField>
        <UFormField label="Given an amount" help="Opened on an amount the screen already has.">
          <MoneyInput v-model="givenMoney" class="w-full" data-testid="gallery-money" />
        </UFormField>
        <UFormField label="With an error" error="An amount, such as 1,500.00">
          <MoneyInput v-model="wrongMoney" placeholder="0.00" class="w-full" data-testid="gallery-money-error" />
        </UFormField>
        <UFormField label="Disabled">
          <MoneyInput v-model="disabledMoney" disabled class="w-full" />
        </UFormField>
        <p class="type-caption sm:col-span-2">
          <template v-if="readMoney === null">The first field reads no amount yet.</template>
          <template v-else>The first field reads <MoneyText :cents="readMoney" />.</template>
        </p>
      </FormGrid>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="day-field"
    title="DayField"
    description="A day typed or picked from the calendar beside it, shown in the language on screen whatever the browser's, bound with v-model to the day as YYYY-MM-DD, blank while no whole day is typed. The value follows each keystroke, and change comes once the field is left or a day is picked, so a field that writes listens to change. Its min and max limit the calendar, and a whole day typed outside them shows as an error. A native date field shows the browser's order, which lint refuses."
  >
    <AppCard as="div" class="p-5">
      <FormGrid>
        <UFormField label="Opened on">
          <DayField v-model="firstInstalment" class="w-full" data-testid="gallery-day-field" @change="changedDay = $event" />
        </UFormField>
        <UFormField label="Blank" help="No day yet.">
          <DayField v-model="blankDay" class="w-full" />
        </UFormField>
        <UFormField label="From today on" help="A day before 11 Nov 2026 shows as an error.">
          <DayField v-model="laterDay" min="2026-11-11" class="w-full" />
        </UFormField>
        <UFormField label="Up to today" help="A day after 11 Nov 2026 shows as an error.">
          <DayField v-model="earlierDay" max="2026-11-11" class="w-full" />
        </UFormField>
        <UFormField label="With an error" error="A day, such as 1 Mar 2026">
          <DayField v-model="wrongDay" class="w-full" />
        </UFormField>
        <UFormField label="Disabled" help="A day that another field sets.">
          <DayField v-model="savingDay" disabled class="w-full" />
        </UFormField>
        <UFormField label="Saving">
          <DayField v-model="savingDay" loading class="w-full" />
        </UFormField>
        <UFormField label="Small" help="As in a filter bar or an editor's row.">
          <DayField v-model="earlierDay" size="sm" class="w-40" />
        </UFormField>
        <p class="type-caption sm:col-span-2">
          The first field holds <span class="identifier">{{ firstInstalment || 'blank' }}</span
          >, and its last change said <span class="identifier">{{ changedDay ?? 'nothing yet' }}</span
          >.
        </p>
      </FormGrid>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="day-time-field"
    title="DayTimeField"
    description="A day and a time, the day as in a DayField and the time as hours and minutes on a 24-hour clock, both in the language on screen whatever the browser's. It is bound with v-model to YYYY-MM-DD HH:MM, blank while both parts are blank, and to the one part alone while the other is still blank, which the screen's check refuses. A native datetime-local field shows the browser's order and clock, which lint refuses."
  >
    <AppCard as="div" class="p-5">
      <FormGrid>
        <UFormField label="Left">
          <DayTimeField v-model="leftAt" class="w-full" data-testid="gallery-day-time-field" />
        </UFormField>
        <UFormField label="Blank" help="No day or time yet.">
          <DayTimeField v-model="blankMoment" class="w-full" />
        </UFormField>
        <UFormField label="With an error" error="Pick a day and a time">
          <DayTimeField v-model="dayWithoutTime" class="w-full" />
        </UFormField>
        <p class="type-caption sm:col-span-2">
          The first field holds <span class="identifier">{{ leftAt || 'blank' }}</span
          >.
        </p>
      </FormGrid>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="currency-select"
    title="CurrencySelect"
    description="A currency picked by its code, bound with v-model to the code. The euro comes first unless the screen names other codes to list first, the rest follow in alphabetical order, and typing searches them. A field that may stay empty passes the label of a choice of no currency."
  >
    <AppCard as="div" class="p-5">
      <FormGrid>
        <UFormField label="Currency">
          <CurrencySelect v-model="pickedCurrency" search="Find a currency" class="w-full" />
        </UFormField>
        <UFormField label="Those the file names first" help="USD and GBP before the rest.">
          <CurrencySelect v-model="namedCurrency" search="Find a currency" :first="['USD', 'GBP']" class="w-full" />
        </UFormField>
        <UFormField label="May stay empty">
          <CurrencySelect v-model="optionalCurrency" search="Find a currency" :first="[]" none="No other currency" class="w-full" />
        </UFormField>
        <UFormField label="Disabled" help="An account with entries keeps its currency.">
          <CurrencySelect v-model="keptCurrency" search="Find a currency" disabled class="w-full" />
        </UFormField>
        <UFormField label="With an error" error="A currency, such as EUR">
          <CurrencySelect v-model="wrongCurrency" search="Find a currency" class="w-full" data-testid="gallery-currency-error" />
        </UFormField>
      </FormGrid>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="optional-select"
    title="OptionalSelect"
    description="A select whose field may stay empty, bound with v-model to a string that is blank while nothing is picked. Once picked it shows a cross beside its chevron, named Clear and the field's label, which empties it by mouse or touch, and the words for empty, the list's first row, do so by keyboard, screen reader and search. While empty the field shows those words in grey and only the chevron. A short list passes search as false, and a field that must keep its value passes clearable as false, which drops the cross and the row and leaves the words for empty as its prompt. While loading, a spinner takes the chevron's place and the spinner turns, not the chevron. A wide one opens a list as wide as its longest row, up to the window, for rows that show a description such as a slug."
  >
    <AppCard as="div" class="p-5">
      <FormGrid>
        <UFormField label="Empty">
          <OptionalSelect v-model="emptyRoom" :items="GALLERY_ROOMS" none="Not set" :search="false" class="w-full" data-testid="gallery-optional-empty" />
        </UFormField>
        <UFormField label="Picked" help="The cross clears it, and so does Not set in the list.">
          <OptionalSelect v-model="pickedRoom" :items="GALLERY_ROOMS" none="Not set" :search="false" class="w-full" data-testid="gallery-optional-picked" />
        </UFormField>
        <UFormField label="Grouped, with search">
          <OptionalSelect v-model="groupedPlace" :items="GALLERY_PLACES" none="No place" search="Find a place" class="w-full" data-testid="gallery-optional-grouped" />
        </UFormField>
        <UFormField label="Disabled">
          <OptionalSelect v-model="keptRoom" :items="GALLERY_ROOMS" none="Not set" :search="false" disabled class="w-full" />
        </UFormField>
        <UFormField label="Saving">
          <OptionalSelect v-model="keptRoom" :items="GALLERY_ROOMS" none="Not set" :search="false" loading disabled class="w-full" data-testid="gallery-optional-saving" />
        </UFormField>
        <UFormField label="Not clearable" help="Such as a field that must keep its value while a link holds it.">
          <OptionalSelect v-model="fixedRoom" :items="GALLERY_ROOMS" none="Not set" :search="false" :clearable="false" class="w-full" />
        </UFormField>
        <UFormField label="Wide" help="Each row's slug sits beside its name where it fits and under it where not.">
          <OptionalSelect v-model="wideSpace" :items="GALLERY_SPACES" none="Not set" search="Find a space" :filter-fields="['label', 'value']" wide class="w-full" />
        </UFormField>
        <p class="type-caption sm:col-span-2">
          The picked field holds <span class="identifier">{{ pickedRoom || 'blank' }}</span
          >.
        </p>
      </FormGrid>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="labels-select"
    title="LabelsSelect"
    description="The labels a part carries, picked from the file's labels and each shown as a badge. A name typed into its search that no label has is handed to the screen, which adds the label in the same write. In a file with no labels its open list says to type a name to add one."
  >
    <AppCard as="div" class="p-5">
      <FormGrid>
        <UFormField label="No labels yet">
          <LabelsSelect v-model="noLabels" :labels="galleryLabels" name="Labels of the payment" class="w-full" @create="noLabels = withGalleryLabel(noLabels, $event)" />
        </UFormField>
        <UFormField label="Two labels picked">
          <LabelsSelect v-model="someLabels" :labels="galleryLabels" name="Labels of the part" class="w-full" @create="someLabels = withGalleryLabel(someLabels, $event)" />
        </UFormField>
        <LabelsSelectEmptySpecimen />
      </FormGrid>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="label-picker-dialog"
    title="LabelPickerDialog"
    description="Each label with Put on, or Take off for one every picked row carries, and a new label to add and put on. The screen does the write, in one write with Undo, and closes it."
  >
    <div class="flex flex-wrap gap-2">
      <UButton label="Label 3 rows" icon="i-lucide-tag" color="neutral" variant="outline" data-testid="gallery-label-picker" @click="pickerOpen = true" />
    </div>
    <LabelPickerDialog
      v-model:open="pickerOpen"
      title="Label 3 rows"
      description="A label sits beside the category and changes no figure."
      :choices="pickerChoices"
      :saving="() => false"
      :busy="false"
      :changes-refused="false"
      @apply="galleryApply"
      @add="galleryAddAndApply"
    />
  </GallerySection>

  <GallerySection
    id="dialog"
    title="AppDialog"
    description="Full screen on a phone, and centred above any toasts from 640 px. A question with no body shows none. Delete and the like at the start of the footer, Cancel and the primary action at its end. With `save`, a dialog that adds or changes one record ends on Add for a new one and Save for a changed one, as an edit page does."
  >
    <div class="flex flex-wrap gap-2">
      <UButton label="A form" color="neutral" variant="outline" data-testid="gallery-dialog-form" @click="formOpen = true" />
      <UButton label="A wide table" color="neutral" variant="outline" @click="tableOpen = true" />
      <UButton label="A confirmation" color="neutral" variant="outline" data-testid="gallery-dialog-confirm" @click="confirmOpen = true" />
      <UButton label="A question" color="neutral" variant="outline" data-testid="gallery-dialog-question" @click="questionOpen = true" />
      <UButton label="A form saving" color="neutral" variant="outline" @click="savingOpen = true" />
      <UButton label="A form that cannot save" color="neutral" variant="outline" data-testid="gallery-dialog-refused" @click="refusedOpen = true" />
    </div>

    <AppDialog
      v-model:open="formOpen"
      title="Change the bank loan"
      description="Its terms. Rate periods and extra payments change on the loan's page."
      :save="{ form: 'gallery-form', adding: false, loading: false, disabled: false, testId: 'gallery-dialog-save' }"
    >
      <FormGrid id="gallery-form" as="form" @submit.prevent="formOpen = false">
        <UFormField label="Name">
          <UInput placeholder="Home loan" class="w-full" />
        </UFormField>
        <UFormField label="Interest before the first instalment" help="What the bank charged from the payout, if it did.">
          <MoneyInput v-model="dialogInterest" placeholder="0.00" class="w-full" />
        </UFormField>
        <UFormField label="Note" class="sm:col-span-2">
          <UInput class="w-full" />
        </UFormField>
      </FormGrid>
      <template #start>
        <UButton label="Delete loan" icon="i-lucide-trash-2" color="error" variant="ghost" @click="formOpen = false" />
      </template>
      <template #end>
        <UButton label="Cancel" color="neutral" variant="ghost" @click="formOpen = false" />
      </template>
    </AppDialog>

    <AppDialog v-model:open="tableOpen" width="2xl" title="Plan for 2026" description="A dialog whose body is a table takes a wider panel.">
      <FigureTable label="Plan for 2026">
        <thead>
          <tr>
            <th scope="col" class="text-start">Due</th>
            <th scope="col" class="text-end">Instalment</th>
            <th scope="col" class="text-end">Interest</th>
            <th scope="col" class="text-end">Principal</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in ROWS" :key="row.due">
            <th scope="row" class="text-start font-normal text-toned">{{ row.due }}</th>
            <td class="text-end"><MoneyText :cents="row.payment" /></td>
            <td class="text-end"><MoneyText :cents="row.interest" /></td>
            <td class="text-end"><MoneyText :cents="row.principal" /></td>
          </tr>
        </tbody>
      </FigureTable>
      <template #end>
        <UButton label="Close" color="neutral" @click="tableOpen = false" />
      </template>
    </AppDialog>

    <AppDialog
      v-model:open="savingOpen"
      title="Change the bank loan"
      description="While its write runs, Save spins at its full colour and takes no taps."
      :save="{ form: 'gallery-saving-form', adding: false, loading: true, disabled: false, testId: 'gallery-saving-save' }"
    >
      <FormGrid id="gallery-saving-form" as="form" @submit.prevent>
        <UFormField label="Name">
          <UInput placeholder="Home loan" class="w-full" />
        </UFormField>
      </FormGrid>
      <template #end>
        <UButton label="Cancel" color="neutral" variant="ghost" @click="savingOpen = false" />
      </template>
    </AppDialog>

    <AppDialog
      v-model:open="refusedOpen"
      changes
      title="Add a bank loan"
      description="With `changes`, a dialog opens with the reason the app takes none at the top of its body, and its Save stays off."
      :save="{ form: 'gallery-refused-form', adding: true, loading: false, disabled: true, testId: 'gallery-refused-save' }"
    >
      <FormGrid id="gallery-refused-form" as="form" @submit.prevent="refusedOpen = false">
        <UFormField label="Name">
          <UInput placeholder="Home loan" class="w-full" />
        </UFormField>
      </FormGrid>
      <template #end>
        <UButton label="Cancel" color="neutral" variant="ghost" @click="refusedOpen = false" />
      </template>
    </AppDialog>

    <AppDialog v-model:open="confirmOpen" width="md" title="Delete the books in this browser" description="The books are deleted from this browser and cannot be recovered.">
      <p class="type-body">A confirmation keeps its question in the title and its answer in the buttons.</p>
      <template #end>
        <UButton label="Keep them" color="neutral" variant="ghost" @click="confirmOpen = false" />
        <UButton label="Delete the books" icon="i-lucide-trash-2" color="error" @click="confirmOpen = false" />
      </template>
    </AppDialog>

    <AppDialog v-model:open="questionOpen" title="Leave without saving?" description="A question whose title and description say it all has no body, so its buttons follow the description.">
      <template #end>
        <UButton label="Keep editing" color="neutral" variant="ghost" data-testid="gallery-dialog-question-keep" @click="questionOpen = false" />
        <UButton label="Leave" color="neutral" @click="questionOpen = false" />
      </template>
    </AppDialog>
  </GallerySection>
</template>
