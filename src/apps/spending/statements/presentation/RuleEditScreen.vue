<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UButton from '@nuxt/ui/components/Button.vue'
import UFormField from '@nuxt/ui/components/FormField.vue'
import USelectMenu from '@nuxt/ui/components/SelectMenu.vue'
import USwitch from '@nuxt/ui/components/Switch.vue'

import { rowsRulesWouldChange, writeRules } from '../application/statementWrites'
import type { RuleEdits } from '../application/statementWrites'
import RuleApplyDialog from './RuleApplyDialog.vue'
import { changesHeldRule } from './ruleAsk'
import type { RuleAsk } from './ruleAsk'
import { conditionField, conditionOfField } from './conditionFields'
import type { ConditionField } from './conditionFields'
import RuleConditionField from './RuleConditionField.vue'
import { ruleTestOf, words } from './words'
import { entryCategoryChoices } from '../../entries/presentation/categoryChoices'
import { addLabel } from '../../labels/application/labelWrites'
import { newLabel } from '../../labels/domain/labels'
import { ruleAssets } from '../../links/application/assetTargets'
import { loanTargets } from '../../links/application/loanRecords'
import { paidLoansIn } from '../../links/domain/linkTarget'
import { ruleLinks } from '../../links/presentation/ruleLinks'
import { ruleLink, ruleNamed, SPENDING_RULE_EDIT_ROUTE, SPENDING_RULES_LINK } from '../../overview/presentation/spendingLinks'
import { words as screenWords } from '../../screenWords'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import { isTransferCategory } from '../../workbook/domain/category'
import type { Category } from '../../workbook/domain/category'
import { rowLinkOf, rowLinkText } from '../../workbook/domain/rowLink'
import type { RowLink } from '../../workbook/domain/rowLink'
import { conditionProblem, ruleProblem } from '../../workbook/domain/spendingRule'
import type { RuleDraft, RuleWithdrawal, SpendingRule } from '../../workbook/domain/spendingRule'
import { words as spendingWords } from '../../words'
import { labelCalled, labelNameProblem } from '../../../../shared/categorising/domain/labels'
import type { Label } from '../../../../shared/categorising/domain/labels'
import type { UnitOfWork } from '../../../../shared/storage/application/repository'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import EditPage from '../../../../shared/ui/EditPage.vue'
import FormGrid from '../../../../shared/ui/FormGrid.vue'
import LabelsSelect from '../../../../shared/ui/LabelsSelect.vue'
import OptionalSelect from '../../../../shared/ui/OptionalSelect.vue'
import { useHeldRecord } from '../../../../shared/ui/detailsPage'
import { useEditPageForm } from '../../../../shared/ui/useEditPageForm'
import { useTried } from '../../../../shared/ui/useTried'

/**
 * Adds a rule, or edits the one `?rule=` names: its conditions, every one of which must hold, the category it files under or none,
 * the labels it adds and whether it stops the rules after it. A rule into Between my accounts may spot cash taken out, and any other
 * may name the bank loan in Loans its rows pay, or an asset in Assets they are for. Save writes at once when no row already in the
 * book would change, and otherwise asks whether they follow it. Delete asks the same of the rows the rule filed.
 */
const store = useSpendingBooks()
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const book = computed(() => store.state.workbook)
const adding = computed(() => route.path !== SPENDING_RULE_EDIT_ROUTE)

/** The change waiting on whether the rows already in the book follow it, and whether it deletes the rule. */
const asked = ref<RuleAsk | null>(null)
const askOpen = ref(false)
const named = computed(() => (adding.value || book.value === null ? null : ruleNamed(book.value.rules, route.query.rule)))

const NO_CATEGORY = 'none'
/** What the money goes to under Between my accounts: another account, the cash account of its currency, or a cash account's id. */
const ANOTHER_ACCOUNT = 'another'
const CASH_BY_CURRENCY = 'cash'
const created = ref<readonly Label[]>([])

const address = [adding, () => route.query.rule]
watch(address, () => (created.value = []))
const { form, leaving, changed, pageState } = useEditPageForm({
  books: store.state,
  address,
  found: () => adding.value || named.value !== null,
  compared: ({ conditions, ...fields }) => ({ ...fields, conditions: conditions.map(({ key: _key, ...condition }) => condition) }),
  fill: () => {
    const shown = named.value
    return {
      /** The picked category's id, or none for a rule that only labels, blank until one is picked, since a select item never holds a blank value. */
      picked: shown === null ? '' : (shown.category ?? NO_CATEGORY),
      conditions: shown === null ? [conditionField()] : shown.conditions.map(conditionField),
      labels: shown?.labels ?? ([] as readonly RecordId[]),
      stop: shown?.stop ?? false,
      goesTo: shown?.withdrawal == null ? ANOTHER_ACCOUNT : (shown.withdrawal.cashAccount ?? CASH_BY_CURRENCY),
      /** The loan or asset the rows are for as its link reads, or blank for none. */
      pays: shown?.link == null ? '' : rowLinkText(shown.link),
    }
  },
})
/** The rule while the page shows it, held while its question is open and while a save or delete leaves, so the page shows no not-found state before it leaves. */
const { record: rule } = useHeldRecord(
  () => named.value,
  () => leaving.value || askOpen.value,
)

const accountName = (id: string): string => book.value?.accounts.find((account) => account.id === id)?.name ?? ''
const ruleName = computed(() => (rule.value === null ? '' : ruleTestOf(rule.value, accountName)))
const back = computed(() => (rule.value === null ? { to: SPENDING_RULES_LINK, label: words.rules.page.allRules } : { to: ruleLink(rule.value), label: ruleName.value }))
const missing = { title: screenWords.rule, line: words.rules.page.missing, description: words.rules.page.missingHelp, icon: 'i-lucide-list-x' }

const picked = computed(() => form.value?.picked ?? '')
const conditions = computed((): readonly ConditionField[] => form.value?.conditions ?? [])
const labels = computed(() => form.value?.labels ?? [])
const goesTo = computed(() => form.value?.goesTo ?? ANOTHER_ACCOUNT)
const pays = computed(() => form.value?.pays ?? '')
const { tried, markTried } = useTried()

const categories = computed(() => book.value?.categories ?? [])
const accounts = computed(() => book.value?.accounts ?? [])
const labelChoices = computed(() => [...(book.value?.labels ?? []), ...created.value])
const pickedCategory = computed(() => categories.value.find((category) => category.id === picked.value) ?? null)
const isTransfer = computed(() => pickedCategory.value !== null && isTransferCategory(pickedCategory.value))
/** The open cash accounts, and the one the rule names though closed, so changing the rule does not drop it. */
const cashAccounts = computed(() => accounts.value.filter((account) => account.kind === 'cash' && (!account.closed || account.id === rule.value?.withdrawal?.cashAccount)))
const goesToItems = computed(() => [
  { value: ANOTHER_ACCOUNT, label: words.rules.form.anotherAccount },
  { value: CASH_BY_CURRENCY, label: words.rules.form.cashByCurrency },
  ...cashAccounts.value.map((account) => ({ value: account.id, label: account.name, description: account.currency })),
])
/** The assets the rows may be linked to, by name, after the loans. */
const assetItems = computed(() =>
  ruleAssets()
    .targets.flatMap((target) => (target.kind === 'asset' ? [target] : []))
    .sort((one, other) => one.name.localeCompare(other.name))
    .map((asset) => ({ value: rowLinkText(asset.link), label: asset.name })),
)

/**
 * The bank loans Loans has a plan of, then the assets, and the record the rule names though its app no longer has it, so
 * changing the rule does not drop it. While neither can be read the field is left out, and the rule keeps the record it names.
 */
const linkItems = computed(() => {
  const targets = loanTargets()
  const loans = targets === null || typeof targets === 'string' ? [] : paidLoansIn(targets).map((loan) => ({ value: rowLinkText(loan.link), label: loan.loanName }))
  const shown = [...loans, ...assetItems.value]
  if (shown.length === 0) return []
  const named = rule.value?.link ?? null
  const kept = named === null || shown.some((item) => item.value === rowLinkText(named)) ? [] : [{ value: rowLinkText(named), label: words.rules.paysGone }]
  return [...shown, ...kept]
})
/** Whether the record picked is an asset, whose rows keep the category whole. */
const linksAsset = computed(() => assetItems.value.some((item) => item.value === pays.value))
const link = computed((): RowLink | null => (pickedCategory.value === null || isTransfer.value || pays.value === '' ? null : rowLinkOf(pays.value)))
const withdrawal = computed((): RuleWithdrawal | null =>
  !isTransfer.value || goesTo.value === ANOTHER_ACCOUNT ? null : { cashAccount: cashAccounts.value.find((account) => account.id === goesTo.value)?.id ?? null },
)
const groupOf = (category: Category): Category | null => categories.value.find((candidate) => candidate.id === category.parent) ?? null
/** A category with the group it sits under, so Transport's Fuel and Boat's Fuel read apart. */
const namedWithGroup = (category: Category): string => [category.name, groupOf(category)?.name ?? ''].filter((part) => part !== '').join(' · ')
/** No category first, then the categories a rule can file into, each child with its group as its description. */
const categoryItems = computed(() => [
  [{ value: NO_CATEGORY, label: words.rules.form.noCategory }],
  ...entryCategoryChoices(categories.value, 'in', pickedCategory.value?.id ?? null, { withTransfer: true }).map((choices) =>
    choices.map((choice) => {
      const category = categories.value.find((candidate) => candidate.id === choice.value)
      const group = category === undefined ? null : groupOf(category)
      return group === null ? choice : { ...choice, description: group.name }
    }),
  ),
])

/** The labels with the one a typed name names: a label already there, or a new one Save adds. */
function withTyped(typed: string): void {
  const shown = form.value
  if (shown === null) return
  const called = labelCalled(typed, labelChoices.value)
  const label = called ?? (labelNameProblem(typed, labelChoices.value, null) === null ? newLabel(typed) : null)
  if (label === null || shown.labels.includes(label.id)) return
  if (called === null) created.value = [...created.value, label]
  shown.labels = [...shown.labels, label.id]
}

const typedConditions = computed(() => conditions.value.map(conditionOfField))
/** The rule the fields state, or null while an amount does not read as one. */
const draft = computed((): RuleDraft | null => {
  const typed = typedConditions.value
  if (typed.some((condition) => condition === null)) return null
  return {
    conditions: typed.flatMap((condition) => (condition === null ? [] : [condition])),
    category: pickedCategory.value?.id ?? null,
    labels: labels.value,
    stop: form.value?.stop ?? false,
    withdrawal: withdrawal.value,
    link: link.value,
  }
})

const errors = computed(() => {
  const problems = words.rules.form.problems
  const problem = draft.value === null ? null : ruleProblem(draft.value)
  return {
    category: picked.value === '' ? words.rules.form.pickCategory : problem === 'no-outcome' || problem === 'needs-category' ? problems[problem] : null,
    conditions: problem === 'no-condition' || problem === 'repeated-test' ? problems[problem] : null,
    each: typedConditions.value.map((condition) => {
      const each = condition === null ? 'no-value' : conditionProblem(condition)
      return each === null ? null : problems[each]
    }),
  }
})

const failed = computed(() => errors.value.category !== null || errors.value.conditions !== null || errors.value.each.some((error) => error !== null))

/** Writes at once when no row already in the book would change, and otherwise asks whether they follow the change. */
async function writeOrAsk(ask: RuleAsk, key: string): Promise<boolean> {
  const current = book.value
  if (current === null) return false
  if (rowsRulesWouldChange(current, ask.edits, ruleLinks()) > 0) {
    asked.value = ask
    askOpen.value = true
    return false
  }
  return writes.write(
    ask.written,
    (unit) => {
      ask.alongside?.(unit)
      writeRules(unit, current, ask.edits, ruleLinks())
    },
    { key, failedTitle: spendingWords.form.notSaved },
  )
}

async function save(): Promise<void> {
  markTried()
  const current = book.value
  const ruled = draft.value
  if (current === null || ruled === null || failed.value) return
  const changing = rule.value
  const edits: RuleEdits = changing === null ? { adding: [ruled] } : { changing: [{ rule: changing, draft: ruled }] }
  const added = created.value.filter((label) => labels.value.includes(label.id))
  const alongside = (unit: UnitOfWork): void => added.forEach((label) => addLabel(unit, label))
  const written = changing === null && !changesHeldRule(current.rules, edits) ? words.rules.form.saved : words.rules.form.changed
  if (await writeOrAsk({ edits, choice: 'apply', title: words.rules.apply.title, written, alongside }, 'save')) leaveAfterSave(changing)
}

function leaveAfterSave(changing: SpendingRule | null): void {
  leaving.value = true
  page.value?.leave(changing === null ? SPENDING_RULES_LINK : ruleLink(changing))
}

async function remove(): Promise<void> {
  const shown = rule.value
  if (shown === null) return
  leaving.value = true
  const ask: RuleAsk = { edits: { deleting: [shown] }, choice: 'refile', title: words.rules.apply.title, description: words.rules.delete(ruleName.value), written: words.rules.deleted }
  if (await writeOrAsk(ask, 'delete')) page.value?.leaveTo(SPENDING_RULES_LINK)
  else if (!askOpen.value) leaving.value = false
}

/** Whether the asked change is written, so the page leaves as its question closes. */
const answered = ref(false)

/** The asked change is written: a delete goes to the list, since the rule's page is gone too, and a save goes back. */
function written(): void {
  answered.value = true
  if (asked.value?.edits.deleting !== undefined) page.value?.leaveTo(SPENDING_RULES_LINK)
  else leaveAfterSave(rule.value)
}

// Closing the question without an answer keeps the rule and the page.
watch(askOpen, (open) => {
  if (!open && !answered.value) leaving.value = false
})

function addCondition(): void {
  if (form.value !== null) form.value.conditions = [...form.value.conditions, conditionField()]
}

function removeCondition(place: number): void {
  if (form.value !== null) form.value.conditions = form.value.conditions.filter((_, at) => at !== place)
}
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.rules.form.addTitle : words.rules.form.editTitle"
    :description="ruleName"
    :missing="missing"
    form-id="spending-rule-form"
    :changed="changed"
    :adding="adding"
    :loading="writes.saving('save')"
    :disabled="writes.busy.value || writes.refused.value"
    test-id="spending-rule-form"
    class="max-w-measure"
    data-testid="spending-rule-edit-page"
    @save="save"
  >
    <div v-if="form !== null" class="flex flex-col gap-6" data-testid="spending-rule-form">
      <section class="flex flex-col gap-2" aria-labelledby="spending-rule-form-conditions">
        <h2 id="spending-rule-form-conditions" class="type-card-title">{{ words.rules.form.conditions }}</h2>
        <p class="type-aside">{{ words.rules.form.description }}</p>
        <ol class="flex flex-col gap-3">
          <RuleConditionField
            v-for="(field, place) in form.conditions"
            :key="field.key"
            v-model="form.conditions[place]!"
            :place="place + 1"
            :accounts="accounts"
            :error="tried ? (errors.each[place] ?? null) : null"
            @remove="removeCondition(place)"
          />
        </ol>
        <p v-if="tried && errors.conditions !== null" class="type-body text-error" data-testid="spending-rule-form-conditions-error">{{ errors.conditions }}</p>
        <UButton
          :label="words.rules.form.addCondition"
          icon="i-lucide-plus"
          color="neutral"
          variant="outline"
          class="self-start"
          data-testid="spending-rule-form-add-condition"
          @click="addCondition"
        />
      </section>
      <FormGrid>
        <UFormField :label="link === null || linksAsset ? words.rules.form.category : words.rules.form.interestUnder" :error="(tried && errors.category) || false">
          <USelectMenu v-model="form.picked" :items="categoryItems" value-key="value" :placeholder="words.rules.form.pickCategory" class="w-full" data-testid="spending-rule-form-category">
            <template v-if="pickedCategory !== null" #default>
              <span class="truncate">{{ namedWithGroup(pickedCategory) }}</span>
            </template>
          </USelectMenu>
        </UFormField>
        <UFormField :label="words.rules.form.labels" :help="words.rules.form.labelsHelp">
          <LabelsSelect v-model="form.labels" :labels="labelChoices" :name="words.rules.form.labels" class="w-full" @create="withTyped" />
        </UFormField>
        <UFormField v-if="isTransfer" :label="words.rules.form.goesTo" :help="words.rules.form.goesToHelp" class="sm:col-span-2">
          <USelectMenu v-model="form.goesTo" :items="goesToItems" value-key="value" :search-input="false" class="w-full" data-testid="spending-rule-form-goes-to" />
        </UFormField>
        <UFormField
          v-else-if="linkItems.length > 0 && pickedCategory !== null"
          :label="words.rules.form.pays"
          :help="link === null ? '' : linksAsset ? words.rules.form.assetHelp : words.rules.form.paysHelp"
          class="sm:col-span-2"
        >
          <OptionalSelect v-model="form.pays" :items="linkItems" :none="words.rules.form.noLoan" :search="false" class="w-full" data-testid="spending-rule-form-pays" />
        </UFormField>
        <USwitch v-model="form.stop" :label="words.rules.form.stop" :description="words.rules.form.stopHelp" class="sm:col-span-2" data-testid="spending-rule-form-stop" />
      </FormGrid>
    </div>
    <template #start>
      <UButton
        v-if="!adding && rule !== null"
        :label="words.rules.page.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :loading="writes.saving('delete')"
        :disabled="writes.busy.value || writes.refused.value"
        data-testid="spending-rule-form-delete"
        @click="remove"
      />
    </template>
    <template #dialogs>
      <RuleApplyDialog v-model:open="askOpen" :asked="asked" @written="written" />
    </template>
  </EditPage>
</template>
