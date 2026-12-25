<script setup lang="ts">
import { ref } from 'vue'
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'

import { moneyFromCents } from '../../shared/money/money'
import AppCard from '../../shared/ui/AppCard.vue'
import DashboardGrid from '../../shared/ui/DashboardGrid.vue'
import DrillLink from '../../shared/ui/DrillLink.vue'
import FigureTable from '../../shared/ui/FigureTable.vue'
import MoneyText from '../../shared/ui/MoneyText.vue'
import MoveButtons from '../../shared/ui/MoveButtons.vue'
import NoteLine from '../../shared/ui/NoteLine.vue'
import ListRow from '../../shared/ui/ListRow.vue'
import PickBox from '../../shared/ui/PickBox.vue'
import RecordRow from '../../shared/ui/RecordRow.vue'
import RowMenu from '../../shared/ui/RowMenu.vue'
import RowMenuList from '../../shared/ui/RowMenuList.vue'
import { editAction, openAction, pickAction } from '../../shared/ui/rowMenu'
import type { RowActions } from '../../shared/ui/rowMenu'
import SelectionBar from '../../shared/ui/SelectionBar.vue'
import GallerySection from './GallerySection.vue'

const picked = ref<ReadonlySet<string>>(new Set(['pharmacy']))
const reported = ref(false)
const copyValues = [
  { label: 'Name', value: 'Kuna' },
  { label: 'Redirect address', value: 'https://books.example.org/kuna/bank-sync/return/after-login' },
  { label: 'Privacy address', value: 'https://books.example.org/kuna/privacy.html', copied: true },
]
/** Where each specimen row opens, which is this specimen again. */
const recordLink = { path: '/gallery', hash: '#record-rows' }

function toggled(keys: ReadonlySet<string>, key: string): ReadonlySet<string> {
  const current = new Set(keys)
  if (current.has(key)) current.delete(key)
  else current.add(key)
  return current
}

function pick(key: string): void {
  picked.value = toggled(picked.value, key)
}

const pickedOrders = ref<ReadonlySet<string>>(new Set(['3/2026']))

function pickOrder(order: string): void {
  pickedOrders.value = toggled(pickedOrders.value, order)
}

const rowMenuLink = { path: '/gallery', hash: '#row-menu' }
const menuPicked = ref<ReadonlySet<string> | null>(null)
const menu = ref<RowActions | null>(null)

/** The actions of the sheet shown open, as a long press on Corner Market lists them. */
const openMenuActions = [openAction(rowMenuLink), editAction(rowMenuLink), pickAction(() => (menuPicked.value = new Set(['Corner Market'])))]

function showMenu(payee: string): void {
  menu.value = {
    title: payee,
    actions: [openAction(rowMenuLink), pickAction(() => (menuPicked.value = new Set([payee])))],
  }
}
</script>

<template>
  <GallerySection
    id="list-row"
    title="ListRow"
    description="A row of a list: its title beside its amount and the lines under it running on under the amount. A row that asks something of a person has its actions underneath, a control that acts on its words, such as Copy, sits beside them on the row's line, and as a button it expands as a whole. With a link it opens a page and ends with an arrow on the title's line, beside its amount, keeping any actions underneath as controls of their own, and a caption-sized figure beside the title shares its baseline. A row that opens nothing among rows that do keeps their arrow's column empty, so the amounts end at one edge. It spans a card with the card's gutter, or sits flush inside padding of its own."
  >
    <DashboardGrid>
      <AppCard title="Spanning a card">
        <ul class="divide-y divide-default">
          <ListRow title="Corner Market" caption="3 Mar 2026 · Current account">
            <template #amount><MoneyText :cents="moneyFromCents(-4_530)" tone="flow" /></template>
            <UButton class="self-start" label="Not cash" color="neutral" variant="outline" size="sm" />
          </ListRow>
          <ListRow title="Advance" caption="Not found among the bank rows">
            <template #amount><MoneyText :cents="moneyFromCents(30_000)" sign="magnitude" class="text-muted" /></template>
          </ListRow>
          <ListRow title="Savings → Current account" caption="5 Mar 2026">
            <template #details>
              <UBadge label="Waits for the other row" color="neutral" variant="subtle" size="sm" class="self-start" />
              <NoteLine tone="warning">The other row is a day later than this one.</NoteLine>
            </template>
            <template #amount><MoneyText :cents="moneyFromCents(120_000)" tone="flow" /></template>
            <div class="flex flex-wrap gap-2">
              <UButton label="Link" icon="i-lucide-link" color="neutral" variant="outline" size="sm" />
              <UButton label="Not this one" color="neutral" variant="outline" size="sm" />
            </div>
          </ListRow>
        </ul>
      </AppCard>
      <AppCard title="Flush inside a card's body">
        <ul class="flex flex-col divide-y divide-default px-4 pb-1 sm:px-5">
          <ListRow title="Corner Market" caption="3 Mar 2026 · Groceries" flush>
            <template #amount>
              <MoneyText :cents="moneyFromCents(-4_530)" tone="flow" />
              <MoneyText :cents="moneyFromCents(1_204_470)" class="type-caption" />
            </template>
          </ListRow>
          <ListRow title="Rent" caption="1 Mar 2026 · Already in the books" quiet flush>
            <template #amount><MoneyText :cents="moneyFromCents(-65_000)" class="text-muted" /></template>
          </ListRow>
          <ListRow title="Row 14" caption="The type in column B is not one Kuna knows" flush />
        </ul>
      </AppCard>
      <AppCard title="A row that expands as a whole">
        <ul class="divide-y divide-default">
          <li>
            <ListRow as="button" title="SNACK KIOSK" :aria-expanded="false">
              <template #details>
                <span class="mt-1 flex flex-wrap gap-1.5"><UBadge label="No rule" color="info" variant="subtle" size="sm" /></span>
              </template>
              <template #amount>
                <MoneyText :cents="moneyFromCents(-640)" tone="flow" />
                <span class="figure type-caption">8 Oct 2026, Main</span>
              </template>
            </ListRow>
          </li>
          <li>
            <ListRow as="button" title="GADGET CORNER" class="bg-elevated" :aria-expanded="true">
              <template #details>
                <span class="mt-1 flex flex-wrap gap-1.5"><UBadge label="No rule" color="info" variant="subtle" size="sm" /></span>
              </template>
              <template #amount>
                <MoneyText :cents="moneyFromCents(-3_890)" tone="flow" />
                <span class="figure type-caption">8 Aug 2026, Main</span>
              </template>
            </ListRow>
            <p class="bg-elevated px-4 pb-4 type-body sm:px-5">What opens under it. Tab to a row to see its ring inside its edge.</p>
          </li>
        </ul>
      </AppCard>
      <AppCard title="Rows that open with a control at their end">
        <ul class="row-list divide-y divide-default">
          <ListRow title="Harbour bistro" caption="Eating out · Current account" :page="recordLink">
            <template #lead><span class="size-2.5 rounded-full bg-primary" /></template>
            <template #amount><MoneyText :cents="moneyFromCents(-3_300)" tone="flow" /></template>
            <template #trailing><UButton icon="i-lucide-camera" aria-label="Add a photo" color="neutral" variant="ghost" size="sm" /></template>
          </ListRow>
          <li class="flex flex-col">
            <ListRow as="div" title="Gift for Ana" :page="recordLink">
              <template #lead><span class="size-2.5 rounded-full bg-primary" /></template>
              <template #amount><MoneyText :cents="moneyFromCents(-9_000)" tone="flow" /></template>
              <template #details><NoteLine as="span" tone="muted" icon="i-lucide-users">Gifts · 2 entries</NoteLine></template>
              <template #trailing><UButton icon="i-lucide-camera" aria-hidden="true" tabindex="-1" class="invisible" color="neutral" variant="ghost" size="sm" /></template>
            </ListRow>
            <ul class="pb-1.5">
              <ListRow title="3 Mar 2026 · Toy shop" nested :page="recordLink">
                <template #amount><MoneyText :cents="moneyFromCents(-12_000)" tone="flow" /></template>
                <template #trailing><UButton icon="i-lucide-camera" aria-hidden="true" tabindex="-1" class="invisible" color="neutral" variant="ghost" size="sm" /></template>
              </ListRow>
              <ListRow title="5 Mar 2026 · Petra" nested :page="recordLink">
                <template #amount><MoneyText :cents="moneyFromCents(3_000)" tone="flow" /></template>
                <template #trailing><UButton icon="i-lucide-camera" aria-hidden="true" tabindex="-1" class="invisible" color="neutral" variant="ghost" size="sm" /></template>
              </ListRow>
            </ul>
          </li>
        </ul>
        <p class="px-4 pb-4 type-aside sm:px-5">
          A tap on the words opens the entry's or the shared cost's page, ending with the arrow. The camera stays its own control, and every amount ends at one edge.
        </p>
      </AppCard>
      <AppCard title="Rows that open a page and ask something">
        <ul class="divide-y divide-default">
          <ListRow title="Corner Market" caption="3 Mar 2026 · Current account" :page="recordLink">
            <template #amount><MoneyText :cents="moneyFromCents(-4_530)" tone="flow" /></template>
            <UButton class="self-start" label="Not cash" color="neutral" variant="outline" size="sm" />
          </ListRow>
          <ListRow title="Savings → Current account" caption="5 Mar 2026" :page="recordLink">
            <template #amount><MoneyText :cents="moneyFromCents(120_000)" tone="move" /></template>
            <div class="flex flex-wrap gap-2">
              <UButton label="Link" icon="i-lucide-link" color="neutral" variant="outline" size="sm" />
              <UButton label="Not a pair" color="neutral" variant="outline" size="sm" />
            </div>
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span class="min-w-0 type-aside">Maybe the same money: the amount differs by €1.50</span>
              <UButton label="Same money" color="neutral" variant="outline" size="sm" />
            </div>
          </ListRow>
        </ul>
        <p class="px-4 pb-4 type-aside sm:px-5">
          A tap on the words opens the entry's page and only the words light up. The actions underneath stay their own and start under the words, and a button that answers a sentence follows it, as on
          To review.
        </p>
      </AppCard>
      <AppCard title="Values with Copy beside them">
        <ul class="divide-y divide-default">
          <ListRow v-for="{ label, value, copied } in copyValues" :key="label" :title="label">
            <template #caption>
              <span class="font-mono wrap-anywhere">{{ value }}</span>
            </template>
            <template #trailing>
              <UButton
                class="justify-center max-sm:min-w-11 sm:min-w-24"
                :icon="copied ? 'i-lucide-check' : 'i-lucide-copy'"
                :aria-label="copied ? `${label} copied` : `Copy ${label}`"
                color="neutral"
                variant="outline"
                size="sm"
              >
                <span class="max-sm:sr-only">{{ copied ? 'Copied' : 'Copy' }}</span>
              </UButton>
            </template>
          </ListRow>
        </ul>
        <p class="px-4 pb-4 type-aside sm:px-5">A long value wraps beside its button, a copied one shows a check, and on a phone the button keeps only its icon in a 44 px square.</p>
      </AppCard>
      <AppCard title="Rows being picked">
        <ul class="divide-y divide-default">
          <ListRow title="City pharmacy" caption="3 Mar 2026 · Current account" :picked="picked.has('pharmacy')" @pick="pick('pharmacy')">
            <template #amount><MoneyText :cents="moneyFromCents(-1_280)" tone="flow" /></template>
            <UButton class="self-start" label="Hidden while picking" color="neutral" variant="outline" size="sm" />
          </ListRow>
          <ListRow title="Corner Market" caption="4 Mar 2026 · Current account" :picked="picked.has('market')" @pick="pick('market')">
            <template #amount><MoneyText :cents="moneyFromCents(-4_530)" tone="flow" /></template>
          </ListRow>
          <ListRow title="Hardware store" caption="Split into parts, so each part is filed on its own" :picked="false" unpickable>
            <template #amount><MoneyText :cents="moneyFromCents(-12_000)" tone="flow" /></template>
          </ListRow>
          <ListRow title="Harbour bistro" caption="Opens its page when not picking, and its camera hides while picking" :page="recordLink" :picked="picked.has('bistro')" @pick="pick('bistro')">
            <template #lead><span class="size-2.5 rounded-full bg-primary" /></template>
            <template #amount><MoneyText :cents="moneyFromCents(-3_300)" tone="flow" /></template>
            <template #trailing><UButton icon="i-lucide-camera" aria-label="Add a photo" color="neutral" variant="ghost" size="sm" /></template>
          </ListRow>
          <li class="flex flex-col">
            <ListRow as="div" title="Gift for Ana" :page="recordLink" :picked="false" unpickable>
              <template #lead><span class="size-2.5 rounded-full bg-primary" /></template>
              <template #amount><MoneyText :cents="moneyFromCents(-9_000)" tone="flow" /></template>
            </ListRow>
            <ul class="pb-1.5">
              <ListRow title="3 Mar 2026 · Toy shop, a line under a row that cannot be picked, with no box" nested :page="recordLink" :picked="false" unpickable>
                <template #amount><MoneyText :cents="moneyFromCents(-12_000)" tone="flow" /></template>
              </ListRow>
            </ul>
          </li>
        </ul>
      </AppCard>
      <AppCard title="Rows that open a page">
        <ul class="row-list flex flex-col pb-2">
          <li class="border-t border-default first:border-t-0">
            <ListRow :to="recordLink" title="Current account" caption="Bank · Main Bank · EUR">
              <template #amount><MoneyText :cents="moneyFromCents(1_204_470)" class="text-highlighted" /></template>
            </ListRow>
          </li>
          <li class="border-t border-default first:border-t-0">
            <ListRow :to="recordLink" title="Travel card" caption="Bank · Card Bank · USD">
              <template #amount>
                <span class="figure text-highlighted">$1,234.56</span>
                <span class="figure type-caption">€1,140.20</span>
              </template>
              <template #details><span class="text-end type-caption">At the ECB rate of 13 Nov</span></template>
            </ListRow>
          </li>
          <li class="border-t border-default first:border-t-0">
            <ListRow :to="recordLink" title="Savings for the long summer holiday by the sea with the whole family" caption="Savings · Main Bank · EUR">
              <template #amount><MoneyText :cents="moneyFromCents(560_000)" class="text-highlighted" /></template>
            </ListRow>
          </li>
          <li class="border-t border-default first:border-t-0">
            <ListRow as="div" title="Cash at the broker" caption="Opens nothing, and its amount ends where the others do">
              <template #amount><MoneyText :cents="moneyFromCents(31_250)" class="text-highlighted" /></template>
            </ListRow>
          </li>
          <li class="border-t border-default first:border-t-0">
            <ListRow :to="recordLink" title="Car loan">
              <template #caption>Bank loan · <span class="text-toned">Main Bank</span></template>
              <template #amount><span class="type-caption">Settled on 3 Mar 2026</span></template>
            </ListRow>
          </li>
        </ul>
      </AppCard>
    </DashboardGrid>
    <AppCard title="Rows that open a page across a wide card">
      <ul class="near-figures flex flex-col pb-2" data-testid="near-figure-rows">
        <li class="border-t border-default first:border-t-0">
          <ListRow :to="recordLink" title="Loan of 10 May 2026" caption="Part of a business lunch">
            <template #amount><MoneyText :cents="moneyFromCents(2_500)" /></template>
          </ListRow>
        </li>
        <ListRow title="Corner Market" caption="Its words open its page, and its amount ends where the row above ends its own" :page="recordLink" class="border-t border-default">
          <template #amount><MoneyText :cents="moneyFromCents(-4_530)" tone="flow" /></template>
        </ListRow>
        <ListRow title="Kids" caption="Its dot moves its words along, and its amount still ends where the rows above end their own" :page="recordLink" class="border-t border-default">
          <template #lead><span class="size-2.5 rounded-full bg-primary" /></template>
          <template #amount><MoneyText :cents="moneyFromCents(-6_200)" tone="flow" /></template>
        </ListRow>
        <ListRow title="3 Mar 2026 · Toy shop" nested :page="recordLink">
          <template #amount><MoneyText :cents="moneyFromCents(-2_700)" tone="flow" /></template>
        </ListRow>
        <ListRow
          title="Payee contains “Corner market”"
          caption="Its words open its page, with no amount, and its arrow and move buttons follow its words"
          :page="recordLink"
          class="border-t border-default"
        >
          <template #trailing>
            <MoveButtons up-label="Move the Corner market rule up" down-label="Move the Corner market rule down" first :last="false" />
          </template>
        </ListRow>
        <ListRow title="Payee contains “Harbour bistro”" :page="recordLink" class="border-t border-default">
          <template #details>
            <span class="break-words type-caption">and the amount is over €40.00</span>
            <span class="break-words type-caption">Files under Eating out, with the labels Work and Trips, and decides 12 rows of the last year</span>
          </template>
          <template #trailing>
            <MoveButtons up-label="Move the Harbour bistro rule up" down-label="Move the Harbour bistro rule down" :first="false" last />
          </template>
        </ListRow>
        <li class="border-t border-default first:border-t-0">
          <ListRow :to="recordLink" title="Harbour bistro" caption="2 entries · newest 14 Oct 2026" />
        </li>
      </ul>
      <p class="px-4 pb-4 type-aside sm:px-5">
        The amount ends at one edge, whether the whole row or only its words open the page and whether a dot or a nested row's gutter moves its words along, and the arrow follows it. A row lights up
        as a whole and opens from anywhere it lights. A row that is a link as a whole and has no amount keeps its arrow at the card's edge. The lines under a row with move buttons take a line of their
        own under the buttons, so on a phone they keep the row's width.
      </p>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="selection-bar"
    title="SelectionBar"
    description="The bar that stays in reach while rows are being picked: how many are picked, Pick all where the list offers it, the actions on the picked rows, and Cancel. It sticks under the top bar and the tab row, and on a phone Cancel is a cross so Pick all shares the count's line, while the other buttons wrap under it. From 640 px the count and Cancel hold the ends of one line and the buttons between them wrap among themselves."
  >
    <AppCard as="div" class="flex flex-col">
      <SelectionBar :count="picked.size" :all-picked="picked.size === 2" @pick-all="picked = new Set(['pharmacy', 'market'])" @cancel="picked = new Set()">
        <UButton label="File under" color="neutral" variant="outline" trailing-icon="i-lucide-chevron-down" :disabled="picked.size === 0" />
      </SelectionBar>
      <p class="px-4 py-3 type-body sm:px-5">The rows above share these picks.</p>
    </AppCard>
    <AppCard as="div" class="flex flex-col">
      <SelectionBar :count="1" @cancel="() => {}">
        <UButton label="Label" color="neutral" variant="outline" />
      </SelectionBar>
      <p class="px-4 py-3 type-body sm:px-5">A list that offers no Pick all, as Entries.</p>
    </AppCard>
    <AppCard as="div" class="flex flex-col">
      <SelectionBar :count="2" @cancel="() => {}">
        <UButton label="Add to an event" icon="i-lucide-calendar-days" color="neutral" variant="outline" />
        <UButton label="Make a shared cost" icon="i-lucide-users" color="neutral" variant="outline" />
        <UButton label="Add to a shared cost" icon="i-lucide-user-plus" color="neutral" variant="outline" />
        <UButton label="Label" icon="i-lucide-tag" />
      </SelectionBar>
      <p class="px-4 py-3 type-body sm:px-5">More actions than fit beside the count wrap among themselves, while the count and Cancel keep their line.</p>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="pick-box"
    title="PickBox"
    description="The box before a row while rows are being picked, which ListRow draws itself. A row of its own, such as a phone card, puts it first. Ticked in the accent when picked, dashed when the row cannot be picked."
  >
    <AppCard as="div" class="flex flex-wrap items-center gap-6 p-5">
      <span class="flex items-center gap-2 type-body"><PickBox :picked="false" />Not picked</span>
      <span class="flex items-center gap-2 type-body"><PickBox picked />Picked</span>
      <span class="flex items-center gap-2 type-body"><PickBox :picked="false" unpickable />Cannot be picked</span>
    </AppCard>
  </GallerySection>

  <GallerySection
    id="record-rows"
    title="RecordRow"
    description="A table row that stands for a record opens it on a tap anywhere on the row, and its name stays the one real link for the keyboard and a new tab. A link in a cell opens only that cell's own details, a control works only itself, and a total opens nothing. While rows are being picked, each starts with its box and a tap picks it. Where the table does not fit, a card in a list stands in for the row the same way."
  >
    <AppCard title="Travel orders" subtitle="Made-up trips. Each row opens this gallery again.">
      <FigureTable class="px-1 pb-2 sm:px-2" label="Travel orders">
        <thead>
          <tr>
            <th scope="col" class="text-start">Order</th>
            <th scope="col" class="text-start">Destination</th>
            <th scope="col" class="text-end">Payout</th>
          </tr>
        </thead>
        <tbody>
          <RecordRow :to="recordLink" data-testid="gallery-record-row">
            <th scope="row" class="text-start font-normal">
              <DrillLink kind="record" :to="recordLink" label="Travel order 3/2026" in-cell class="font-medium text-highlighted">3/2026</DrillLink>
            </th>
            <td class="cell-wraps">Zagreb, three days</td>
            <td class="text-end">
              <DrillLink kind="rows" :to="recordLink" label="Open the payout's rows" in-cell><MoneyText :cents="moneyFromCents(41_250)" /></DrillLink>
            </td>
          </RecordRow>
          <RecordRow :to="recordLink">
            <th scope="row" class="cell-wraps text-start font-normal">
              <DrillLink kind="record" :to="recordLink" label="Travel order 4/2026" in-cell class="font-medium text-highlighted">4/2026</DrillLink>
              <UCheckbox v-model="reported" class="mt-1" label="Reported" />
            </th>
            <td class="cell-wraps">Split, one day</td>
            <td class="text-end"><MoneyText :cents="moneyFromCents(12_800)" /></td>
          </RecordRow>
          <RecordRow :to="null" class="total-row">
            <th scope="row" class="text-start" colspan="2">Together</th>
            <td class="text-end"><MoneyText :cents="moneyFromCents(54_050)" /></td>
          </RecordRow>
        </tbody>
      </FigureTable>
    </AppCard>
    <AppCard title="While picking" subtitle="Each row starts with its box and a tap anywhere on it picks it. The total cannot be picked.">
      <FigureTable class="px-1 pb-2 sm:px-2" label="Travel orders to pick">
        <thead>
          <tr>
            <th scope="col"><span class="sr-only">Picked</span></th>
            <th scope="col" class="text-start">Order</th>
            <th scope="col" class="text-end">Payout</th>
          </tr>
        </thead>
        <tbody>
          <RecordRow
            v-for="order in ['3/2026', '4/2026']"
            :key="order"
            :to="recordLink"
            :picked="pickedOrders.has(order)"
            :pick-name="`Travel order ${order}`"
            data-testid="gallery-record-pick-row"
            @pick="pickOrder(order)"
          >
            <th scope="row" class="text-start font-normal">
              <DrillLink kind="record" :to="null" in-cell class="font-medium text-highlighted">{{ order }}</DrillLink>
            </th>
            <td class="text-end"><MoneyText :cents="moneyFromCents(order === '3/2026' ? 41_250 : 12_800)" /></td>
          </RecordRow>
          <RecordRow :to="recordLink" :picked="false" unpickable pick-name="Together" class="total-row">
            <th scope="row" class="text-start">Together</th>
            <td class="text-end"><MoneyText :cents="moneyFromCents(54_050)" /></td>
          </RecordRow>
        </tbody>
      </FigureTable>
    </AppCard>
    <AppCard title="As phone cards" subtitle="Where the table does not fit, each card stands in for its row.">
      <ul class="grid gap-2 px-4 pb-4 sm:grid-cols-2 sm:px-5 sm:pb-5">
        <RecordRow as="li" :to="recordLink" class="rounded-control border border-default px-3 py-2.5" data-testid="gallery-record-card">
          <div class="flex items-start justify-between gap-3">
            <DrillLink kind="record" :to="recordLink" label="Travel order 3/2026" class="type-card-title">3/2026</DrillLink>
            <MoneyText :cents="moneyFromCents(41_250)" />
          </div>
          <p class="type-caption">Zagreb, three days</p>
        </RecordRow>
        <RecordRow as="li" :to="null" class="rounded-control border border-default px-3 py-2.5">
          <div class="flex items-start justify-between gap-3">
            <span class="type-card-title">5/2026</span>
            <MoneyText :cents="moneyFromCents(9_600)" />
          </div>
          <p class="type-caption">No payment yet, so the card opens nothing.</p>
        </RecordRow>
      </ul>
    </AppCard>
  </GallerySection>
  <GallerySection
    id="row-menu"
    title="RowMenu"
    description="A long press on a row, or a right click with a mouse, opens the row's actions in a sheet from the bottom. Pick starts picking on that row, and a tap then picks more rows. A long press is only a shortcut, so every action is also on the row, its page or a button beside the list, such as Select for picking."
  >
    <AppCard as="div" class="flex flex-col" title="Long press a row" subtitle="Made-up payees. Open shows this gallery again.">
      <SelectionBar v-if="menuPicked !== null" :count="menuPicked.size" @cancel="menuPicked = null" />
      <ul class="divide-y divide-default pb-2">
        <ListRow
          v-for="payee in ['Corner Market', 'Pharmacy']"
          :key="payee"
          :title="payee"
          caption="12 entries"
          :page="rowMenuLink"
          :picked="menuPicked === null ? null : menuPicked.has(payee)"
          :menu="menuPicked === null"
          data-testid="gallery-row-menu-row"
          @pick="menuPicked = toggled(menuPicked ?? new Set(), payee)"
          @menu="showMenu(payee)"
        />
      </ul>
    </AppCard>
    <AppCard as="div" title="Corner Market" subtitle="The sheet a long press opens, shown open. RowMenuList draws its actions." class="max-w-md">
      <RowMenuList
        :actions="openMenuActions"
        class="opening-row px-2 pb-2 [--opening-room:--spacing(2)] max-sm:[--opening-room:--spacing(3)]"
        data-testid="gallery-row-menu-open"
        @choose="(action) => action.run?.()"
      />
    </AppCard>
    <RowMenu v-model="menu" />
  </GallerySection>

  <GallerySection
    id="note-line"
    title="NoteLine"
    description="An icon and a short line of words in a tone that picks its icon. A caption takes the tone in its words too, and body size only in its icon. In inherit size it keeps the size and ink of where it sits, as a figure beside other figures. Inline, it flows on inside a sentence or a cell. A tone icon before words is always one."
  >
    <AppCard as="div" class="flex flex-col gap-2 p-4 sm:p-5">
      <NoteLine tone="warning">This settles in the next tax year.</NoteLine>
      <NoteLine tone="error">The file could not be read.</NoteLine>
      <NoteLine tone="success">Done.</NoteLine>
      <NoteLine tone="muted" icon="i-lucide-link">Linked to an instalment that Loans is still opening.</NoteLine>
      <NoteLine icon="i-lucide-arrow-right">The chat goes on once this is written.</NoteLine>
      <NoteLine tone="info">Kuna fills this in once the bank sends the next statement.</NoteLine>
      <NoteLine tone="warning"
        >A long note wraps under its own first word rather than under the icon, so a reason that runs over several lines on a phone still reads as one line with its mark.</NoteLine
      >
      <NoteLine size="body" tone="warning">The tax is an estimate until every rate of the year is known. In body size the words keep body ink and only the icon takes the tone.</NoteLine>
      <p class="flex gap-4">
        <MoneyText :cents="moneyFromCents(412_000)" />
        <NoteLine as="span" size="inherit" inline tone="warning"><MoneyText :cents="moneyFromCents(-1_250)" sign="always" /></NoteLine>
      </p>
      <p class="type-caption">
        A sentence with a flag in it
        <NoteLine as="span" tone="warning" inline class="ms-1 font-medium">differs</NoteLine>
      </p>
    </AppCard>
  </GallerySection>
</template>
