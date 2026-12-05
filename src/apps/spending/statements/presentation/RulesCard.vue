<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import UAlert from '@nuxt/ui/components/Alert.vue'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'

import { rowsRulesWouldChange, writeRules } from '../application/statementWrites'
import type { RuleEdits } from '../application/statementWrites'
import { ruleOverlaps } from '../domain/ruleOverlaps'
import RuleApplyDialog from './RuleApplyDialog.vue'
import { changesHeldRule } from './ruleAsk'
import type { RuleAsk } from './ruleAsk'
import { ruleGoesTo } from './ruleGoesTo'
import { conditionTestOf, conditionValuesOf, ruleTestOf, words } from './words'
import { loanTargets } from '../../links/application/loanRecords'
import { ruleAssets } from '../../links/application/assetTargets'
import { assetRuleOffers } from '../../links/domain/assetLinks'
import { loanRuleOffers } from '../../links/domain/instalmentOffers'
import type { RowLink } from '../../workbook/domain/rowLink'
import type { SpendingRuleCondition } from '../../workbook/domain/spendingRule'
import type { RecordId } from '../../../../shared/storage/domain/recordId'
import { ruleLinks } from '../../links/presentation/ruleLinks'
import { categoryNamed, labelNamed, newRuleLink, ruleLink } from '../../overview/presentation/spendingLinks'
import { useSpendingBooks } from '../../workbook/application/spendingStore'
import type { SpendingRule } from '../../workbook/domain/spendingRule'
import { words as spendingWords } from '../../words'
import { inTryingOrder } from '../../../../shared/categorising/domain/ruleOrder'
import { rulesFiling } from '../../../../shared/categorising/domain/rulesFiling'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import { plural } from '../../../../shared/text/translation'
import AppCard from '../../../../shared/ui/AppCard.vue'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import EmptyState from '../../../../shared/ui/EmptyState.vue'
import ListRow from '../../../../shared/ui/ListRow.vue'
import MoveButtons from '../../../../shared/ui/MoveButtons.vue'
import RecordRow from '../../../../shared/ui/RecordRow.vue'
import RemovableChip from '../../../../shared/ui/RemovableChip.vue'
import { TONE_ICONS } from '../../../../shared/ui/toneText'

/**
 * Spending's rules in the order they are tried, each with its conditions, what it files and labels, Stop here, where a
 * withdrawal's cash goes or the loan its rows pay, and buttons to try it earlier or later. A rule opens its page, and Add a rule
 * opens the add page. Above them, the rows two rules fit counted on the book, and a rule per loan that no rule names and whose
 * linked rows' payee no rule tests yet, made with one tap. Making or moving a rule asks whether the rows already in the book
 * follow, when any would change.
 * A `?category=` or `?label=` in the address shows only the rules that file under that category or put that label on, with a chip that shows them all again. The move arrows show only with every rule, since the order means something only there.
 */
const store = useSpendingBooks()
const writes = useRecordWrites(store)
const loans = computed(() => loanTargets())
const book = computed(() => store.state.workbook)
const accountName = (id: string): string => book.value?.accounts.find((account) => account.id === id)?.name ?? ''

const route = useRoute()
const router = useRouter()

/** The category or label the address shows the rules of, or null for every rule. */
const shownFor = computed(() => {
  const current = book.value
  if (current === null) return null
  const category = categoryNamed(current.categories, route.query.category)
  if (category !== null) return { id: category.id, name: category.name }
  const label = labelNamed(current.labels, route.query.label)
  return label === null ? null : { id: label.id, name: label.name }
})

function showEveryRule(): void {
  const { category: _category, label: _label, ...query } = route.query
  void router.replace({ query })
}

/** A rule the card offers: rows to a payee pay a loan, or are linked to an asset, under a category. */
interface RuleOffer {
  readonly condition: SpendingRuleCondition
  readonly category: RecordId
  readonly link: RowLink
}

/** The rules each loan and each asset offers, the loans' first. */
const offers = computed(() => {
  const current = book.value
  if (current === null) return []
  const names = new Map(current.categories.map((category) => [category.id, category.name]))
  const targets = loans.value
  const forLoans = targets === null || typeof targets === 'string' ? [] : loanRuleOffers(current, targets)
  const loanOffers = forLoans.map(({ condition, category, loan }) => {
    const test = conditionValuesOf(condition, accountName)
    const offer: RuleOffer = { condition, category, link: loan.link }
    return { offer, key: `${loan.link.key} ${test}`, title: words.rules.offerTitle(test, loan.loanName), caption: words.rules.offerCaption(names.get(category) ?? '') }
  })
  const assetOffers = assetRuleOffers(current, ruleAssets().targets).map(({ condition, category, asset }) => {
    const test = conditionValuesOf(condition, accountName)
    const offer: RuleOffer = { condition, category, link: asset.link }
    return { offer, key: `${asset.link.key} ${test}`, title: words.rules.assetOfferTitle(test, asset.name), caption: words.rules.assetOfferCaption(names.get(category) ?? '', asset.name) }
  })
  return [...loanOffers, ...assetOffers]
})

/** The rule a loan or an asset offers, asked about first when rows already in the book would change. */
async function makeRule(key: string, title: string, { condition, category, link }: RuleOffer): Promise<void> {
  const edits: RuleEdits = { adding: [{ conditions: [condition], category, labels: [], stop: false, withdrawal: null, link }] }
  const written = book.value !== null && changesHeldRule(book.value.rules, edits) ? words.rules.dialog.changed : words.rules.made
  await writeOrAsk({ edits, choice: 'apply', title: words.rules.apply.title, description: title, written }, `offer-${key}`)
}

const rules = computed(() => {
  const current = book.value
  if (current === null) return []
  const categories = new Map(current.categories.map((category) => [category.id, category.name]))
  const labels = new Map(current.labels.map((label) => [label.id, label.name]))
  const ordered = inTryingOrder(current.rules)
  const shown = shownFor.value === null ? ordered : rulesFiling(ordered, shownFor.value.id, (rule) => rule)
  return shown.map((rule) => ({
    rule,
    first: rule === ordered[0],
    last: rule === ordered.at(-1),
    tests: rule.conditions.map((condition) => conditionTestOf(condition, accountName)),
    name: ruleTestOf(rule, accountName),
    files: rule.category === null ? words.rules.labelsOnly : words.rules.filesUnder(categories.get(rule.category) ?? ''),
    labels: rule.labels.map((label) => labels.get(label) ?? ''),
    goesTo: ruleGoesTo(rule, accountName),
  }))
})

const warnings = computed(() => {
  const current = book.value
  if (current === null) return []
  return ruleOverlaps(current).map(({ first, then, rows }) => ({
    key: `${first.id} ${then.id}`,
    text: plural(words.rules.overlap(ruleTestOf(first, accountName), ruleTestOf(then, accountName), rows), rows),
  }))
})

/** The move of the rule whose write runs, which its button shows. */
function movingOf(rule: SpendingRule): 'up' | 'down' | null {
  return writes.saving(`up-${rule.id}`) ? 'up' : writes.saving(`down-${rule.id}`) ? 'down' : null
}

const asked = ref<RuleAsk | null>(null)
const askOpen = ref(false)

/** Writes a change at once when no row already in the book would change, and otherwise asks whether they follow it. */
async function writeOrAsk(ask: RuleAsk, key: string): Promise<void> {
  const current = book.value
  if (current === null) return
  if (rowsRulesWouldChange(current, ask.edits, ruleLinks()) === 0) {
    await writes.write(ask.written, (unit) => writeRules(unit, current, ask.edits, ruleLinks()), { key, failedTitle: spendingWords.form.notSaved })
    return
  }
  asked.value = ask
  askOpen.value = true
}

async function move(rule: SpendingRule, name: string, direction: 'up' | 'down'): Promise<void> {
  const description = direction === 'up' ? words.rules.moveUp(name) : words.rules.moveDown(name)
  await writeOrAsk({ edits: { moving: { rule: rule.id, direction } }, choice: 'refile', title: words.rules.apply.title, description, written: words.rules.moved }, `${direction}-${rule.id}`)
}
</script>

<template>
  <div>
    <EmptyState
      v-if="(book?.rules.length ?? 0) === 0 && offers.length === 0"
      icon="i-lucide-list-ordered"
      :title="words.rules.empty"
      :description="words.rules.emptyDescription"
      data-testid="spending-rules-empty"
    >
      <template #actions>
        <UButton :to="newRuleLink()" :label="words.rules.add" icon="i-lucide-plus" data-testid="spending-rules-add" />
      </template>
    </EmptyState>
    <AppCard v-else :title="words.rules.title" :subtitle="words.rules.subtitle" data-testid="spending-rules">
      <template #actions>
        <UButton :to="newRuleLink()" :label="words.rules.add" icon="i-lucide-plus" color="neutral" variant="outline" size="sm" data-testid="spending-rules-add" />
      </template>
      <div v-if="shownFor !== null" class="flex flex-wrap items-center gap-2 px-4 pt-3 sm:px-5" data-testid="spending-rules-shown-for">
        <RemovableChip :label="words.rules.onlyFor(shownFor.name)" :remove-label="words.rules.showAll(shownFor.name)" icon="i-lucide-filter" @remove="showEveryRule" />
      </div>
      <ul v-if="offers.length > 0 && shownFor === null" class="divide-y divide-default" data-testid="spending-rule-offers">
        <ListRow v-for="{ offer, key, title, caption } in offers" :key="key" :title="title" :caption="caption" data-testid="spending-rule-offer">
          <UButton
            class="self-start"
            :label="words.rules.makeRule"
            icon="i-lucide-list-plus"
            :loading="writes.saving(`offer-${key}`)"
            :disabled="writes.refused.value"
            data-testid="spending-rule-offer-make"
            @click="makeRule(key, title, offer)"
          />
        </ListRow>
      </ul>
      <UAlert
        v-if="warnings.length > 0"
        color="warning"
        variant="subtle"
        :icon="TONE_ICONS.warning"
        :title="words.rules.overlapTitle"
        class="mx-4 mt-3 w-auto sm:mx-5"
        data-testid="spending-rule-overlap"
      >
        <template #description>
          <p v-for="warning in warnings" :key="warning.key" class="break-words">{{ warning.text }}</p>
        </template>
      </UAlert>
      <ol v-if="rules.length > 0" class="@container flex flex-col pt-1 pb-2" data-testid="spending-rule-list">
        <RecordRow
          v-for="{ rule, first, last, tests, name, files, labels, goesTo } in rules"
          :key="rule.id"
          as="li"
          :to="ruleLink(rule)"
          class="flex items-start gap-2 border-b border-default ps-4 pe-2 last:border-b-0 sm:ps-5 sm:pe-3"
          data-testid="spending-rule"
        >
          <span class="flex min-w-0 flex-1 flex-col items-start gap-1 py-2">
            <template v-for="(test, place) in tests" :key="test">
              <DrillLink v-if="place === 0" kind="record" :to="ruleLink(rule)" class="break-words type-row-title" data-testid="spending-rule-test">{{ test }}</DrillLink>
              <span v-else class="break-words type-row-title" data-testid="spending-rule-test">{{ test }}</span>
            </template>
            <span class="flex flex-wrap items-center gap-1">
              <span class="break-words type-caption" data-testid="spending-rule-files">{{ files }}</span>
              <UBadge v-for="label in labels" :key="label" :label="label" color="neutral" variant="subtle" size="sm" class="max-w-full" data-testid="spending-rule-label" />
              <UBadge v-if="rule.stop" :label="words.rules.stopHere" icon="i-lucide-octagon-x" color="neutral" variant="outline" size="sm" data-testid="spending-rule-stop" />
            </span>
            <span v-if="goesTo !== null" class="break-words type-caption" data-testid="spending-rule-goes-to">{{ goesTo }}</span>
          </span>
          <MoveButtons
            v-if="shownFor === null"
            :up-label="words.rules.moveUp(name)"
            :down-label="words.rules.moveDown(name)"
            :first="first"
            :last="last"
            :saving="movingOf(rule)"
            test-id="spending-rule"
            @up="move(rule, name, 'up')"
            @down="move(rule, name, 'down')"
          />
        </RecordRow>
      </ol>
      <p v-else-if="shownFor !== null" class="px-4 pt-3 pb-4 type-aside sm:px-5" data-testid="spending-rules-none-for">{{ words.rules.noneFor(shownFor.name) }}</p>
    </AppCard>
    <RuleApplyDialog v-model:open="askOpen" :asked="asked" />
  </div>
</template>
