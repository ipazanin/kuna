<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { waitingRowsSettledBySave, writeRuleSave } from '../application/ruleWrites'
import { useRulesChangePreview } from '../application/useRulesChange'
import { draftChange, draftOfRule } from '../domain/ruleDraft'
import type { EditedRule, RuleDraft } from '../domain/ruleDraft'
import type { CategoryCount } from '../domain/ruleCoverage'
import type { RulesTabChange } from '../domain/rulesTabChange'
import { rulesChangeInWords } from '../domain/ruleSummary'
import { ruleLabelIdsIn } from '../domain/readRules'
import RuleChangeDialog from './RuleChangeDialog.vue'
import type { PendingRulesChange } from './RuleChangeDialog.vue'
import RuleChangeReview from './RuleChangeReview.vue'
import RuleForm from './RuleForm.vue'
import { newRuleSource } from './ruleSource'
import { words } from './words'
import { useTypedLabels } from '../../labels/presentation/useTypedLabels'
import { COMPANY_RULE_EDIT_ROUTE, RULES_LINK, ruleLink, ruleNamed } from '../../sorting/presentation/sortingLinks'
import CategoryChip from '../../transactions/presentation/CategoryChip.vue'
import { useDisplayNames } from '../../workbook/application/useDisplayNames'
import { useWorkbook } from '../../workbook/application/workbookStore'
import { UNCLASSIFIED } from '../../workbook/domain/bucket'
import { storesItems } from '../../workbook/domain/rowItems'
import { recordsOf } from '../../../../shared/storage/domain/recordsRead'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import EditPage from '../../../../shared/ui/EditPage.vue'
import { detailsStateOf, useHeldRecord } from '../../../../shared/ui/detailsPage'

/**
 * Adds a rule, or edits the one `?rule=` names, with its back-test under the form, live. A new rule starts blank, or drafted from
 * the bank row `?row=` names or the rows of the coverage group `?group=` names. A save files the rows still waiting for review that
 * the rule settles in the same write, with the rule's labels and the labels typed into the form, so one Undo takes back all of it.
 * Delete shows what the rules would do without it before it writes.
 */
const store = useWorkbook()
const { state } = store
const names = useDisplayNames()
const writes = useRecordWrites(store)
const route = useRoute()
const page = useTemplateRef('page')

const adding = computed(() => route.path !== COMPANY_RULE_EDIT_ROUTE)
/** Whether a save or a delete is written or being written, so the page keeps the rule it opened, renamed or deleted, until it leaves. */
const holding = ref(false)
const deleteOpen = ref(false)
const { record: rule } = useHeldRecord(
  () => (adding.value || state.workbook === null ? null : ruleNamed(state.workbook.rules, route.query.rule)),
  () => holding.value || deleteOpen.value,
)
const pageState = computed(() => detailsStateOf(state, adding.value || rule.value !== null))
const back = computed(() => (rule.value === null ? { to: RULES_LINK, label: words.page.allRules } : { to: ruleLink(rule.value.id), label: rule.value.id }))
const missing = { title: words.page.rule, line: words.page.missing, description: words.page.missingHelp, icon: 'i-lucide-list-x' }

const draft = ref<RuleDraft | null>(null)
const edited = ref<EditedRule | null>(null)
const from = ref('')
const split = ref<readonly CategoryCount[]>([])
const opened = ref('')
const accepted = ref(false)
const typed = useTypedLabels()

// The form starts from the rule, or from what the address drafts a new one from, once the books are read.
watch(
  [() => state.workbook !== null && state.records !== null, () => rule.value?.id, () => route.query.row, () => route.query.group],
  ([read]) => {
    const workbook = state.workbook
    const records = state.records
    if (!read || workbook === null || records === null || holding.value || deleteOpen.value) return
    const shown = rule.value
    const source = shown === null ? null : draftOfRule(shown, recordsOf(records.rules), workbook.rules)
    const started = adding.value ? newRuleSource(workbook, route.query) : null
    draft.value = source?.draft ?? started?.draft ?? null
    edited.value = source?.edited ?? null
    from.value = started?.from ?? ''
    split.value = started !== null && started.split.length > 1 ? started.split : []
    accepted.value = false
    typed.forget()
    opened.value = JSON.stringify(draft.value)
  },
  { immediate: true },
)
const changed = computed(() => JSON.stringify(draft.value) !== opened.value)

/** The labels the form offers, the books' and those typed into it, or null on books from before items, which keep none. */
const labelChoices = computed(() => (state.records !== null && storesItems(state.records) ? typed.choices.value : null))
const ruleLabels = computed(() => ruleLabelIdsIn(labelChoices.value ?? [], labelChoices.value !== null))

function createLabel(name: string): void {
  if (draft.value !== null) draft.value = { ...draft.value, labels: typed.withTyped(draft.value.labels, name) }
}

const change = computed((): RulesTabChange | null => {
  const workbook = state.workbook
  const records = state.records
  if (draft.value === null || workbook === null || records === null) return null
  return draftChange(draft.value, workbook.rules, recordsOf(records.rules), edited.value)
})

const preview = useRulesChangePreview(
  () => change.value,
  () => labelChoices.value ?? [],
)

watch(change, () => {
  accepted.value = false
})

const needsAcceptance = computed(() => (preview.value?.backtest.brokenAgreements.length ?? 0) + (preview.value?.backtest.humanConflicts.length ?? 0) > 0)
const canSave = computed(() => preview.value !== null && preview.value.refusals.length === 0 && (!needsAcceptance.value || accepted.value))

/** The rows still waiting that the rule settles, which its save files. None for a rule that only flags rows for review. */
const waiting = computed(() => {
  const workbook = state.workbook
  const records = state.records
  const pending = change.value
  if (draft.value === null || workbook === null || records === null || pending === null) return []
  return waitingRowsSettledBySave(workbook, records.rules, pending, draft.value.id.trim(), ruleLabels.value)
})

async function save(): Promise<void> {
  const pending = change.value
  const workbook = state.workbook
  const records = state.records
  if (pending === null || draft.value === null || workbook === null || records === null || !canSave.value) return
  const settledBy = draft.value.id.trim()
  const filed = waiting.value.length
  const carried = new Set(draft.value.labels)
  const labels = ruleLabels.value
  const work = (unit: Parameters<typeof writeRuleSave>[0]) => {
    typed.addCarried(unit, carried)
    writeRuleSave(unit, workbook, records, pending, settledBy, labels)
  }
  holding.value = true
  const written = await writes.write(rulesChangeInWords(pending), work, {
    key: 'save',
    failedTitle: words.editor.notSaved,
    ...(filed === 0 ? {} : { description: plural(words.editor.filedBy(filed, settledBy), filed) }),
  })
  if (!written) {
    holding.value = false
    return
  }
  const before = edited.value
  // A renamed rule's page has a new address, so the page the person came from is gone.
  if (before !== null && before.id.toLowerCase() !== settledBy.toLowerCase()) page.value?.leaveTo(ruleLink(settledBy))
  else page.value?.leave(before === null ? RULES_LINK : ruleLink(before.id))
}

/** The delete waiting on its back-test, which its dialog shows before it writes. */
const pendingDelete = computed((): PendingRulesChange | null => {
  const removed = edited.value
  if (removed === null) return null
  const deletion: RulesTabChange = { appended: null, edited: [], removed: removed.expected }
  return {
    title: words.editor.deleteTitle(removed.id),
    description: words.editor.leavesTab,
    change: deletion,
    saved: rulesChangeInWords(deletion),
    action: words.editor.deleteRule,
    failedTitle: words.editor.notDeleted,
  }
})

function deleted(): void {
  holding.value = true
  page.value?.leaveTo(RULES_LINK)
}

const splitRows = computed(() => split.value.reduce((total, entry) => total + entry.count, 0))
const bucketBySlug = computed(() => new Map((state.workbook?.categories ?? []).map((category) => [category.slug, category.bucket])))
</script>

<template>
  <EditPage
    ref="page"
    :back="back"
    :state="pageState"
    :title="adding ? words.page.addTitle : words.page.editTitle"
    :description="adding ? from : (rule?.id ?? '')"
    :missing="missing"
    form-id="company-rule-form"
    :changed="changed && !holding"
    :save-label="adding ? words.editor.add : words.editor.save"
    :save-icon="adding ? 'i-lucide-plus' : 'i-lucide-save'"
    :loading="writes.saving('save')"
    :disabled="!canSave || writes.busy.value || writes.refused.value"
    test-id="company-rule-form"
    class="max-w-measure"
    data-testid="company-rule-edit-page"
    @save="save"
  >
    <div v-if="draft" class="flex flex-col gap-6" data-testid="rule-editor">
      <UAlert v-if="split.length > 0" icon="i-lucide-split" color="warning" variant="subtle" :title="words.editor.splitTitle(splitRows, split.length)" data-testid="rule-split">
        <template #description>
          <ul class="mt-1 flex flex-wrap gap-1.5">
            <li v-for="entry in split" :key="entry.category" class="flex items-center gap-1">
              <CategoryChip :category="entry.category" :bucket="bucketBySlug.get(entry.category) ?? UNCLASSIFIED" />
              <span class="figure type-caption">{{ entry.count }}</span>
            </li>
          </ul>
          <p class="mt-2">{{ words.editor.startsOn(names.category(split[0]!.category)) }}</p>
        </template>
      </UAlert>
      <RuleForm
        v-model="draft"
        :rules="state.workbook?.rules ?? []"
        :categories="state.workbook?.categories ?? []"
        :labels="labelChoices"
        :label-refused="typed.refused.value"
        :editing-id="edited?.id ?? null"
        @create-label="createLabel"
      />
      <section class="flex flex-col gap-3 border-t border-default pt-5">
        <header>
          <h2 class="type-card-title">{{ words.editor.backtest }}</h2>
          <p class="mt-0.5 type-caption">{{ words.editor.backtestHelp }}</p>
        </header>
        <RuleChangeReview v-if="preview" v-model:accepted="accepted" :preview="preview" :labels="labelChoices ?? []" />
        <UAlert v-if="waiting.length" icon="i-lucide-inbox" color="info" variant="subtle" :description="words.editor.filedOnSave" data-testid="rule-files-waiting" />
      </section>
    </div>
    <template #start>
      <UButton
        v-if="!adding && edited !== null"
        :label="words.editor.delete"
        icon="i-lucide-trash-2"
        color="error"
        variant="ghost"
        :disabled="writes.refused.value"
        data-testid="delete-rule"
        @click="deleteOpen = true"
      />
    </template>
    <template #dialogs>
      <RuleChangeDialog v-model:open="deleteOpen" :pending="pendingDelete" @written="deleted" />
    </template>
  </EditPage>
</template>
