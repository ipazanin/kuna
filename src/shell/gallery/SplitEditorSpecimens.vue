<script setup lang="ts">
import { computed, ref } from 'vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'
import USelect from '@nuxt/ui/components/Select.vue'

import { moneyFromCents, negateMoney } from '../../shared/money/money'
import type { Money } from '../../shared/money/money'
import { typedAmount } from '../../shared/money/typedAmount'
import AppCard from '../../shared/ui/AppCard.vue'
import DashboardGrid from '../../shared/ui/DashboardGrid.vue'
import MoneyInput from '../../shared/ui/MoneyInput.vue'
import MoneyText from '../../shared/ui/MoneyText.vue'
import SplitEditor from '../../shared/ui/SplitEditor.vue'
import SplitPart from '../../shared/ui/SplitPart.vue'
import { splitField, sumOfFields } from '../../shared/ui/splitFields'
import type { SplitField } from '../../shared/ui/splitFields'
import GallerySection from './GallerySection.vue'
import type { Label } from '../../shared/categorising/domain/labels'
import { recordIdOf } from '../../shared/storage/domain/recordId'
import type { RecordId } from '../../shared/storage/domain/recordId'
import { recordKind } from '../../shared/storage/domain/recordKind'
import LabelsSelect from '../../shared/ui/LabelsSelect.vue'

/** A made-up payment of €45.30 split into made-up categories. */
const WHOLE: Money = moneyFromCents(4_530)
const CATEGORIES = [
  { value: 'groceries', label: 'Groceries' },
  { value: 'restaurants', label: 'Restaurants' },
  { value: 'household', label: 'Household' },
]

const SPECIMENS = [
  { title: 'A new split', parts: ref<SplitField[]>([splitField('', 'groceries', '', false), splitField('', '', '', true)]), tried: false, refusal: null },
  {
    title: 'Three parts, the second one the rest',
    parts: ref<SplitField[]>([splitField('20.00', 'groceries', '', false), splitField('', 'restaurants', '', true), splitField('15.30', 'household', 'Soap and bulbs', false)]),
    tried: false,
    refusal: null,
  },
  {
    title: 'Saved with fields missing',
    parts: ref<SplitField[]>([splitField('', 'groceries', '', false), splitField('', '', '', true)]),
    tried: true,
    refusal: 'A refusal from the caller, shown once saving was tried.',
  },
  { title: 'The amounts leave the rest nothing', parts: ref<SplitField[]>([splitField('50.00', 'groceries', '', false), splitField('', 'restaurants', '', true)]), tried: false, refusal: null },
] as const

/** Made-up labels for the specimen whose parts carry them. */
const GALLERY_LABELS = recordKind<Label>('gallery-split-label', {
  en: { one: 'label', many: 'labels', article: 'a' },
  hr: { one: 'oznaka', of: 'oznake', few: 'oznake', other: 'oznaka', gender: 'feminine' },
})
const LABELS: readonly Label[] = [
  { id: recordIdOf(GALLERY_LABELS, 'trip'), name: 'Summer trip' },
  { id: recordIdOf(GALLERY_LABELS, 'flat'), name: 'New flat' },
]
const labelled = ref<SplitField[]>([splitField('30.00', 'restaurants', 'Dinner', false), splitField('', 'household', '', true)])
const partLabels = ref<Record<number, readonly RecordId[]>>({ [labelled.value[0]!.id]: [LABELS[0]!.id] })

/** Made-up people a part may count under, for the specimen with the beside and tools slots. */
const PEOPLE = ['The shop', 'A friend']
const shared = ref<SplitField[]>([splitField('22.65', 'restaurants', '', false), splitField('', 'restaurants', '', true)])
const sharedWith = ref<Record<number, string>>({ [shared.value[1]!.id]: 'A friend' })

function halve(): void {
  shared.value = [splitField('22.65', 'restaurants', '', false), splitField('', 'restaurants', '', true)]
  sharedWith.value = { [shared.value[1]!.id]: 'A friend' }
}

/** A split whose whole is what its parts add up to, each part typed and none the rest. */
const following = ref<SplitField[]>([splitField('2.00', 'restaurants', 'Coffee', false), splitField('1.00', 'restaurants', 'Tip', false)])
const followed = computed(() => sumOfFields(following.value, typedAmount))

/** Parts drawn with SplitPart alone: one whose amount a receipt printed with its labels folded, one fixed whole, a rest gone below zero, and one typed. */
const FIXED_AMOUNT: Money = moneyFromCents(1_240)
const REST_OVER: Money = negateMoney(moneyFromCents(470))
const restCategory = ref('restaurants')
const fixedCategory = ref('household')
const fixedNote = ref('Soap and bulbs')
const fixedPerson = ref(PEOPLE[0]!)
const typedPart = ref('5.00')
const typedLabels = ref<readonly RecordId[]>([])
const printedLabels = ref<readonly RecordId[]>([])

function categoryError(field: SplitField): string | null {
  return field.category === '' ? 'Choose a category' : null
}
</script>

<template>
  <GallerySection
    id="split-editor"
    title="SplitEditor"
    description="The whole above its parts, each with an amount, a category and a note, and one part that takes the rest. The equals button makes a part the rest, and the part that was the rest keeps its figure. A rest of nothing shows in red with why. A whole of null follows the parts, so every part takes an amount, no part is the rest and no equals button shows. Remove stays off while two parts are left. The part slot adds fields of a part under its note, such as its labels. The beside slot adds fields under a part's category, such as who it counts under, and the tools slot holds shortcuts above the parts, such as Half and half."
  >
    <DashboardGrid>
      <AppCard v-for="specimen in SPECIMENS" :key="specimen.title" :title="specimen.title">
        <div class="px-4 pt-3 pb-4 sm:px-5">
          <SplitEditor
            v-model="specimen.parts.value"
            whole-label="The payment, money out"
            :whole="WHOLE"
            :typed="typedAmount"
            :tried="specimen.tried"
            :category-error="categoryError"
            :refusal="specimen.refusal"
          >
            <template #whole>
              <MoneyText :cents="negateMoney(WHOLE)" tone="flow" />
            </template>
            <template #category="{ field, invalid }">
              <USelect v-model="field.category" :items="CATEGORIES" placeholder="Choose a category" :color="invalid ? 'error' : 'neutral'" :highlight="invalid" class="w-full" />
            </template>
            <template #rest="{ cents }">
              <MoneyText :cents="cents" />
            </template>
          </SplitEditor>
        </div>
      </AppCard>
      <AppCard title="Each part with its labels, in the part slot, folded behind More on a part that starts with none">
        <div class="px-4 pt-3 pb-4 sm:px-5">
          <SplitEditor
            v-model="labelled"
            whole-label="The payment, money out"
            :whole="WHOLE"
            :typed="typedAmount"
            :tried="false"
            :category-error="categoryError"
            :part-folded="(field) => (partLabels[field.id] ?? []).length === 0"
          >
            <template #whole>
              <MoneyText :cents="negateMoney(WHOLE)" tone="flow" />
            </template>
            <template #category="{ field, invalid }">
              <USelect v-model="field.category" :items="CATEGORIES" placeholder="Choose a category" :color="invalid ? 'error' : 'neutral'" :highlight="invalid" class="w-full" />
            </template>
            <template #rest="{ cents }">
              <MoneyText :cents="cents" />
            </template>
            <template #part="{ field, place }">
              <LabelsSelect
                :model-value="partLabels[field.id] ?? []"
                :labels="LABELS"
                :name="`Labels of part ${place}`"
                class="w-full"
                @update:model-value="partLabels = { ...partLabels, [field.id]: $event }"
              />
            </template>
          </SplitEditor>
        </div>
      </AppCard>
      <AppCard title="A whole that follows its parts">
        <div class="px-4 pt-3 pb-4 sm:px-5">
          <SplitEditor v-model="following" whole-label="In all, money out" :whole="null" :typed="typedAmount" :tried="false" :category-error="categoryError">
            <template #whole>
              <MoneyText :cents="negateMoney(followed)" tone="flow" />
            </template>
            <template #category="{ field, invalid }">
              <USelect v-model="field.category" :items="CATEGORIES" placeholder="Choose a category" :color="invalid ? 'error' : 'neutral'" :highlight="invalid" class="w-full" />
            </template>
          </SplitEditor>
        </div>
      </AppCard>
      <AppCard title="Who each part counts under, with a shortcut above the parts">
        <div class="px-4 pt-3 pb-4 sm:px-5">
          <SplitEditor v-model="shared" whole-label="The payment, money out" :whole="WHOLE" :typed="typedAmount" :tried="false" :category-error="categoryError">
            <template #whole>
              <MoneyText :cents="negateMoney(WHOLE)" tone="flow" />
            </template>
            <template #tools>
              <UButton label="Half and half" icon="i-lucide-divide" color="neutral" variant="outline" size="sm" @click="halve" />
            </template>
            <template #category="{ field, invalid }">
              <USelect v-model="field.category" :items="CATEGORIES" placeholder="Choose a category" :color="invalid ? 'error' : 'neutral'" :highlight="invalid" class="w-full" />
            </template>
            <template #beside="{ field, place }">
              <USelect
                :model-value="sharedWith[field.id] ?? PEOPLE[0]"
                :items="PEOPLE"
                :aria-label="`Who part ${place} counts under`"
                size="sm"
                class="w-full"
                @update:model-value="sharedWith = { ...sharedWith, [field.id]: $event }"
              />
            </template>
            <template #rest="{ cents }">
              <MoneyText :cents="cents" />
            </template>
          </SplitEditor>
        </div>
      </AppCard>
      <AppCard title="SplitPart outside the editor: a fixed amount with its labels folded, a fixed category, a rest gone over, and a typed part with an error">
        <ol class="flex flex-col gap-5 px-4 pt-3 pb-4 sm:px-5">
          <SplitPart :place="1" :figure="{ label: 'Amount', testid: 'gallery-part-figure-printed' }" :more-folded="printedLabels.length === 0">
            <template #figure>
              <MoneyText :cents="FIXED_AMOUNT" />
            </template>
            <template #category>
              <USelect v-model="fixedCategory" :items="CATEGORIES" class="w-full" />
            </template>
            <template #beside>
              <USelect v-model="fixedPerson" :items="PEOPLE" aria-label="Who part 1 counts under" class="w-full" />
            </template>
            <template #note>
              <UInput v-model="fixedNote" class="w-full" />
            </template>
            <template #more>
              <UFormField label="Labels">
                <LabelsSelect v-model="printedLabels" :labels="LABELS" name="Labels of part 1" class="w-full" />
              </UFormField>
            </template>
          </SplitPart>
          <SplitPart :place="2" :figure="{ label: 'Amount', testid: 'gallery-part-figure-fixed' }" fixed-category="Groceries" fixed-note="Fixed by the record it came from">
            <template #figure>
              <MoneyText :cents="FIXED_AMOUNT" />
            </template>
          </SplitPart>
          <SplitPart :place="3" :figure="{ label: 'Rest', live: true, over: true, testid: 'gallery-part-figure-over' }">
            <template #figure>
              <MoneyText :cents="REST_OVER" />
            </template>
            <template #category>
              <USelect v-model="restCategory" :items="CATEGORIES" class="w-full" />
            </template>
          </SplitPart>
          <SplitPart :place="4" category-error="A refusal from the caller about this category">
            <template #remove>
              <UButton icon="i-lucide-x" color="neutral" variant="ghost" aria-label="Remove part 4" />
            </template>
            <template #amount>
              <UFormField label="Amount">
                <MoneyInput v-model="typedPart" aria-label="Amount of part 4" class="w-full" />
              </UFormField>
            </template>
            <template #category>
              <USelect model-value="restaurants" :items="CATEGORIES" color="error" highlight class="w-full" />
            </template>
            <template #more>
              <UFormField label="Labels">
                <LabelsSelect v-model="typedLabels" :labels="LABELS" name="Labels of part 4" class="w-full" />
              </UFormField>
            </template>
          </SplitPart>
        </ol>
      </AppCard>
    </DashboardGrid>
  </GallerySection>
</template>
