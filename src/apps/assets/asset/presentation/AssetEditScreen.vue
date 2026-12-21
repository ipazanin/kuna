<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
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
import type { Asset, AssetKind, HouseRegion } from '../../workbook/domain/asset'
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
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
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

interface AssetForm {
  name: string
  kind: AssetKind
  bought: string
  price: string
  region: HouseRegion | ''
  firstRegistration: string
  loan: string
  share: string
  note: string
}

function formOf(asset: Asset | null): AssetForm {
  return {
    name: asset?.name ?? '',
    kind: asset?.kind ?? 'home',
    bought: asset?.bought ?? '',
    price: asset === null || asset.price === null ? '' : plainAmount(asset.price),
    region: asset?.region ?? '',
    firstRegistration: asset?.firstRegistration ?? '',
    loan: asset?.loan ?? '',
    share: partShown(asset?.share),
    note: asset?.note ?? '',
  }
}

const adding = computed(() => route.path !== ASSET_EDIT_ROUTE)
const named = computed(() => (adding.value || state.workbook === null ? null : assetNamed(state.workbook, route.query.asset)))
const { form, leaving, changed, pageState } = useEditPageForm({
  books: state,
  address: [adding, () => route.query.asset],
  found: () => adding.value || named.value !== null,
  fill: () => formOf(named.value?.asset ?? null),
})
/** The asset while the page shows it, held while a save or delete leaves, so its title and Delete stay until the page is gone. */
const { record: entry } = useHeldRecord(
  () => named.value,
  () => leaving.value,
)
const back = computed(() => (adding.value || entry.value === null ? { to: ASSETS_OVERVIEW_ROUTE, label: words.allAssets } : { to: assetLink(entry.value.asset), label: entry.value.asset.name }))
const missing = { title: words.asset, line: words.missing, icon: 'i-lucide-house' }
const focus = computed(() => (!adding.value && route.query.field === ASSET_SHARE_FIELD ? SHARE_FIELD_ID : undefined))

const loans = computed(() => assetLoans(today()))
const loanItems = computed(() => loanChoices(loans.value, state.workbook ?? { assets: [] }, entry.value?.asset ?? null))
const loanReason = computed(() => loanReasonOf(loans.value))

const { tried, markTried } = useTried()

const typed = computed(() => typedAssetTerms(form.value ?? formOf(null)))
const errors = computed(() => typed.value.errors)

async function save(): Promise<void> {
  markTried()
  const { terms } = typed.value
  if (terms === null || form.value === null) return
  const asset = newAsset({ ...terms, loan: form.value.loan === '' ? null : form.value.loan, note: form.value.note })
  const before = entry.value?.asset ?? null
  if (before === null) {
    if (!(await writes.write(words.assetForm.added, (unit) => unit.of(ASSET_WRITES).add(asset), { failedTitle: assetsWords.form.notAdded }))) return
    leaving.value = true
    page.value?.leaveTo(assetLink(asset))
    return
  }
  if (!(await writes.write(words.assetForm.saved, (unit) => unit.of(ASSET_WRITES).change(before, { ...asset, id: before.id }), { failedTitle: assetsWords.form.notSaved }))) return
  leaving.value = true
  page.value?.leave(assetLink(before))
}

async function remove(): Promise<void> {
  const asset = entry.value?.asset ?? null
  const records = state.records
  if (asset === null || records === null) return
  leaving.value = true
  if (await writes.write(words.assetForm.deleted, (unit) => removeAsset(unit, records, asset), { key: 'delete', failedTitle: assetsWords.form.notDeleted })) page.value?.leaveTo(ASSETS_OVERVIEW_ROUTE)
  else leaving.value = false
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.assetForm.addTitle : words.assetForm.editTitle"
    :description="adding ? words.assetForm.description : (entry?.asset.name ?? '')"
    :missing="missing"
    form-id="asset"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="asset"
    :focus="focus"
    class="max-w-measure"
    data-testid="asset-edit-page"
    @save="save"
  >
    <FormGrid v-if="form !== null" data-testid="asset-form">
      <UFormField :label="words.assetForm.name" :error="(tried && errors.name) || false">
        <UInput v-model="form.name" :placeholder="words.assetForm.namePlaceholder" class="w-full" data-testid="asset-name" />
      </UFormField>
      <UFormField :label="words.assetForm.kind">
        <ChoiceButtons v-model="form.kind" :options="KIND_OPTIONS" :label="words.assetForm.kind" data-testid="asset-kind" />
      </UFormField>
      <UFormField :label="words.assetForm.bought" :error="(tried && errors.bought) || false">
        <DayField v-model="form.bought" class="w-full" data-testid="asset-bought" />
      </UFormField>
      <UFormField :label="words.assetForm.price" :help="words.assetForm.priceHelp" :error="(tried && errors.price) || false">
        <MoneyInput v-model="form.price" :placeholder="assetsWords.form.amountPlaceholder" class="w-full" data-testid="asset-price" />
      </UFormField>
      <UFormField v-if="form.kind === 'home'" :label="words.assetForm.region" :help="valueWords.indexDefinition" class="sm:col-span-2">
        <OptionalSelect v-model="form.region" :items="REGION_ITEMS" :none="words.assetForm.noRegion" :search="false" class="w-full" data-testid="asset-region" />
      </UFormField>
      <UFormField
        v-if="form.kind === 'car'"
        :label="words.assetForm.firstRegistration"
        :help="words.assetForm.firstRegistrationHelp"
        :error="(tried && errors.firstRegistration) || false"
        class="sm:col-span-2"
      >
        <DayField v-model="form.firstRegistration" class="w-full" data-testid="asset-first-registration" />
      </UFormField>
      <UFormField :id="SHARE_FIELD_ID" :label="words.assetForm.share" :help="words.assetForm.shareHelp" :error="(tried && errors.share) || false">
        <UInput v-model="form.share" inputmode="decimal" placeholder="100" class="w-full" data-testid="asset-share" />
      </UFormField>
      <UFormField :label="words.assetForm.loan" :help="loanReason" class="sm:col-span-2">
        <OptionalSelect v-model="form.loan" :items="loanItems" :none="words.assetForm.noLoan" :search="false" :disabled="loanReason !== ''" class="w-full" data-testid="asset-loan" />
      </UFormField>
      <UFormField :label="assetsWords.form.note" class="sm:col-span-2">
        <UInput v-model="form.note" class="w-full" data-testid="asset-note" />
      </UFormField>
    </FormGrid>
    <template #start>
      <UButton
        v-if="!adding && entry !== null"
        :label="words.assetForm.delete"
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
