import { computed } from 'vue'
import type { ComputedRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'

import { allTargets } from '../../links/application/linkTargets'
import type { ShownApp } from '../../links/application/linkTargets'
import { linkStateOf, targetsIn } from '../../links/domain/linkTarget'
import type { EuroRow } from '../../rates/domain/euroRows'
import { linkOfItems } from '../../workbook/domain/rowItems'
import { words as spendingWords } from '../../words'

/** Who paid an entry for you, with the page of their loan in Loans. */
export interface PaidByLink {
  readonly person: string
  readonly to: RouteLocationRaw
}

/** Where an entry's money sat, as a list names it: its account, or who paid it for you. */
export interface EntryPlace {
  readonly text: string
  /** Who paid for you while Loans shows the movement and its loan, else null. */
  readonly paidBy: PaidByLink | null
}

/** The place of a row against the apps on screen: its account, Paid by and the person of its movement, or Someone else paid while Loans does not show the movement and its loan. */
export function entryPlaceOf(row: Pick<EuroRow, 'account' | 'items'>, apps: readonly ShownApp[]): EntryPlace {
  if (row.account !== null) return { text: row.account.name, paidBy: null }
  const link = linkOfItems(row.items)
  const read = link === null ? null : linkStateOf(link, targetsIn(apps, link.app))
  if (link === null || read === null || read.state !== 'there' || read.target.kind !== 'movement') return { text: spendingWords.someoneElsePaid, paidBy: null }
  const loan = linkStateOf(read.target.loan, targetsIn(apps, link.app))
  if (loan.state !== 'there') return { text: spendingWords.someoneElsePaid, paidBy: null }
  return { text: spendingWords.paidBy(read.target.counterparty), paidBy: { person: read.target.counterparty, to: loan.target.to } }
}

/** The place of each row against the apps on screen, read once for every row. */
export function useEntryPlaces(): ComputedRef<(row: Pick<EuroRow, 'account' | 'items'>) => EntryPlace> {
  const apps = computed(() => allTargets())
  return computed(() => {
    const held = apps.value
    return (row) => entryPlaceOf(row, held)
  })
}
