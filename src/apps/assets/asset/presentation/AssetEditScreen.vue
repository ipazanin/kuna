<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import UInput from '@nuxt/ui/components/Input.vue'

import { ASSET_WRITES, newAsset, removeAsset } from '../application/assetWrites'
import { loanChoices, loanReasonOf } from './loanChoices'
import { assetLoans } from '../../loans/application/assetLoans'
import { assetLink } from '../../overview/domain/assetRoute'
import { ASSET_EDIT_ROUTE, ASSET_SHARE_FIELD, assetNamed, ASSETS_OVERVIEW_ROUTE } from '../../overview/presentation/assetLinks'
import { words as valueWords } from '../../values/presentation/words'
import { useAssetsBooks } from '../../workbook/application/assetsStore'
import { ASSET_KINDS, HOUSE_REGIONS } from '../../workbook/domain/asset'
import type { AssetKind, HouseRegion } from '../../workbook/domain/asset'
import { words as assetsWords } from '../../words'
import { typedAssetTerms } from './assetTexts'
import { words } from './words'
import { today } from '../../../../shared/calendar/civilDate'
import { plainAmount } from '../../../../shared/money/money'
import { partShown } from '../../../../shared/money/yourPart'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import ChoiceButtons from '../../../../shared/ui/ChoiceButtons.vue'
import DayField from '../../../../shared/ui/DayField.vue'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import MoneyInput from '../../../../shared/ui/MoneyInput.vue'
import OptionalSelect from '../../../../shared/ui/OptionalSelect.vue'
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds something you own, or edits the one `?asset=` names: what it is, when it was bought and for how much, a flat's region or a car's
 * first registration, your part of it, and the bank loan on it, picked from Loans. `?field=share` opens the page at your part.
 */
const store = useAssetsBooks()
const { state } = store
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const SHARE_FIELD_ID = 'asset-share-field'
const KIND_OPTIONS = ASSET_KINDS.map((kind) => ({ value: kind, label: valueWords.kinds[kind] }))
const REGION_ITEMS = HOUSE_REGIONS.map((region) => ({ label: valueWords.regions[region], value: region }))

const adding = computed(() => route.path !== ASSET_EDIT_ROUTE)
const deleting = ref(false)
const { record: entry } = useHeldRecord(
  () => (adding.value || state.workbook === null ? null : assetNamed(state.workbook, route.query.asset)),
  () => deleting.value,
)
const pageState = computed(() => detailsStateOf(state, adding.value || entry.value !== null))
const back = computed(() => (adding.value || entry.value === null ? { to: ASSETS_OVERVIEW_ROUTE, label: words.allAssets } : { to: assetLink(entry.value.asset), label: entry.value.asset.name }))
const missing = { title: words.asset, line: words.missing, icon: 'i-lucide-house' }
const focus = computed(() => (!adding.value && route.query.field === ASSET_SHARE_FIELD ? SHARE_FIELD_ID : undefined))

const loans = computed(() => assetLoans(today()))
const loanItems = computed(() => loanChoices(loans.value, state.workbook ?? { assets: [] }, entry.value?.asset ?? null))
const loanReason = computed(() => loanReasonOf(loans.value))

const name = ref('')
const kind = ref<AssetKind>('home')
const bought = ref('')
const price = ref('')
const region = ref<HouseRegion | ''>('')
const firstRegistration = ref('')
const loan = ref('')
const share = ref('')
const note = ref('')
const { tried, markTried } = useTried()

const typedFields = computed(() => JSON.stringify([name.value, kind.value, bought.value, price.value, region.value, firstRegistration.value, loan.value, share.value, note.value]))
const startFields = ref('')

watch(
  () => entry.value?.asset.id,
  () => {
    const asset = entry.value?.asset ?? null
    name.value = asset?.name ?? ''
    kind.value = asset?.kind ?? 'home'
    bought.value = asset?.bought ?? ''
    price.value = asset === null || asset.price === null ? '' : plainAmount(asset.price)
    region.value = asset?.region ?? ''
    firstRegistration.value = asset?.firstRegistration ?? ''
    loan.value = asset?.loan ?? ''
    share.value = partShown(asset?.share)
    note.value = asset?.note ?? ''
    startFields.value = typedFields.value
  },
  { immediate: true },
)
const changed = computed(() => typedFields.value !== startFields.value)

const typed = computed(() =>
  typedAssetTerms({ name: name.value, kind: kind.value, bought: bought.value, price: price.value, region: region.value, firstRegistration: firstRegistration.value, share: share.value }),
)
const errors = computed(() => typed.value.errors)

async function save(): Promise<void> {
  markTried()
  const { terms } = typed.value
  if (terms === null) return
  const asset = newAsset({ ...terms, loan: loan.value === '' ? null : loan.value, note: note.value })
  const before = entry.value?.asset ?? null
  if (before === null) {
    if (await writes.write(words.assetDialog.added, (unit) => unit.of(ASSET_WRITES).add(asset), { failedTitle: assetsWords.form.notAdded })) page.value?.leaveTo(assetLink(asset))
    return
  }
  if (await writes.write(words.assetDialog.saved, (unit) => unit.of(ASSET_WRITES).change(before, { ...asset, id: before.id }), { failedTitle: assetsWords.form.notSaved }))
    page.value?.leave(assetLink(before))
}

async function remove(): Promise<void> {
  const asset = entry.value?.asset ?? null
  const records = state.records
  if (asset === null || records === null) return
  deleting.value = true
  if (await writes.write(words.assetDialog.deleted, (unit) => removeAsset(unit, records, asset), { key: 'delete', failedTitle: assetsWords.form.notDeleted }))
    page.value?.leaveTo(ASSETS_OVERVIEW_ROUTE)
  else deleting.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.assetDialog.addTitle : words.assetDialog.editTitle"
    :description="adding ? words.assetDialog.description : (entry?.asset.name ?? '')"
    :missing="missing"
    form-id="asset"
    :changed="changed && !deleting"
    :save-label="adding ? words.assetDialog.add : words.assetDialog.save"
    :save-icon="adding ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="asset"
    :focus="focus"
    class="max-w-measure"
    data-testid="asset-edit-page"
    @save="save"
  >
    <FormGrid data-testid="asset-form">
      <UFormField :label="words.assetDialog.name" :error="(tried && errors.name) || false">
        <UInput v-model="name" :placeholder="words.assetDialog.namePlaceholder" class="w-full" data-testid="asset-name" />
      </UFormField>
      <UFormField :label="words.assetDialog.kind">
        <ChoiceButtons v-model="kind" :options="KIND_OPTIONS" :label="words.assetDialog.kind" data-testid="asset-kind" />
      </UFormField>
      <UFormField :label="words.assetDialog.bought" :error="(tried && errors.bought) || false">
        <DayField v-model="bought" class="w-full" data-testid="asset-bought" />
      </UFormField>
      <UFormField :label="words.assetDialog.price" :help="words.assetDialog.priceHelp" :error="(tried && errors.price) || false">
        <MoneyInput v-model="price" :placeholder="assetsWords.form.amountPlaceholder" class="w-full" data-testid="asset-price" />
      </UFormField>
      <UFormField v-if="kind === 'home'" :label="words.assetDialog.region" :help="valueWords.indexDefinition" class="sm:col-span-2">
        <OptionalSelect v-model="region" :items="REGION_ITEMS" :none="words.assetDialog.noRegion" :search="false" class="w-full" data-testid="asset-region" />
      </UFormField>
      <UFormField
        v-if="kind === 'car'"
        :label="words.assetDialog.firstRegistration"
        :help="words.assetDialog.firstRegistrationHelp"
        :error="(tried && errors.firstRegistration) || false"
        class="sm:col-span-2"
      >
        <DayField v-model="firstRegistration" class="w-full" data-testid="asset-first-registration" />
      </UFormField>
      <UFormField :id="SHARE_FIELD_ID" :label="words.assetDialog.share" :help="words.assetDialog.shareHelp" :error="(tried && errors.share) || false">
        <UInput v-model="share" inputmode="decimal" placeholder="100" class="w-full" data-testid="asset-share" />
      </UFormField>
      <UFormField :label="words.assetDialog.loan" :help="loanReason" class="sm:col-span-2">
        <OptionalSelect v-model="loan" :items="loanItems" :none="words.assetDialog.noLoan" :search="false" :disabled="loanReason !== ''" class="w-full" data-testid="asset-loan" />
      </UFormField>
      <UFormField :label="assetsWords.form.note" class="sm:col-span-2">
        <UInput v-model="note" class="w-full" data-testid="asset-note" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && entry !== null"
        :label="words.assetDialog.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="asset-delete"
        @click="remove"
      />
    </template>
  </EditPage>
</template>
