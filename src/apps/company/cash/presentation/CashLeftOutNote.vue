<script setup lang="ts">
import { computed } from 'vue'

import { COMPANY_ACCOUNTS_ROUTE } from '../../accounts/presentation/accountLinks'
import { accountsOutOfCash } from '../domain/balances'
import type { CashBook } from '../domain/balances'
import { words } from './words'
import { listInWords } from '../../../../shared/text/listInWords'
import { plural } from '../../../../shared/text/translation'
import { withFullStop } from '../../../../shared/text/withFullStop'
import DrillLink from '../../../../shared/ui/DrillLink.vue'
import NoteLine from '../../../../shared/ui/NoteLine.vue'

/** Warns which short names cash on hand leaves out, since more than one account has each, with the way to Accounts to rename one. Nothing while every account counts. */
const props = withDefaults(
  defineProps<{
    problems: CashBook['problems']
    /** False on Accounts itself, which lists the accounts to rename. */
    linked?: boolean
  }>(),
  { linked: true },
)

const names = computed(() => accountsOutOfCash(props.problems))
</script>

<template>
  <NoteLine v-if="names.length > 0" tone="warning" size="body" data-testid="company-cash-left-out">
    {{ withFullStop(plural(words.outOfCash(listInWords(names.map(words.quoted))), names.length)) }}
    <DrillLink v-if="linked" kind="record" :to="COMPANY_ACCOUNTS_ROUTE" in-prose class="text-highlighted">{{ words.renameOnAccounts }}</DrillLink>
  </NoteLine>
</template>
