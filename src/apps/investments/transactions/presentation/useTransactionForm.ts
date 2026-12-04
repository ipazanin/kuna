import { computed, reactive, ref, shallowRef, watch } from 'vue'
import type { ComputedRef, Ref } from 'vue'

import { writeTransaction } from '../application/transactionWrites'
import { matchingDeposit } from '../domain/matchingDeposit'
import { withImportFacts } from '../domain/listedTransactions'
import type { TransactionKind, TransactionRecord } from '../domain/listedTransactions'
import { tradePreview } from '../domain/tradePreview'
import type { TradePreview } from '../domain/tradePreview'
import { HAPPENINGS, ecbRateText, happeningsOfKind, importKeysOf, kindOfHappening, keyOf, rateCurrency, textsOf, transactionDraft } from '../domain/transactionDraft'
import type { Happening, TransactionStart, TransactionTexts } from '../domain/transactionDraft'
import { transactionErrors, words } from './words'
import type { TransactionErrors } from './words'
import type { HeldTransaction } from './heldTransaction'
import { usePortfolio } from '../../holdings/presentation/usePortfolio'
import { useInvestmentsBooks } from '../../workbook/application/investmentsStore'
import type { Instrument } from '../../workbook/domain/instrument'
import type { InvestmentBook } from '../../workbook/domain/investmentBook'
import { CASH_MOVEMENT_RECORDS } from '../../workbook/domain/investmentKinds'
import type { Trade } from '../../workbook/domain/trade'
import { parseCivilDate, today } from '../../../../shared/calendar/civilDate'
import { dayLabel } from '../../../../shared/calendar/dayLabel'
import type { CurrencyCode } from '../../../../shared/money/currencyCode'
import { NO_RATES } from '../../../../shared/money/rateBook'
import { newRecordId, recordIdOf } from '../../../../shared/storage/domain/recordId'
import { useRecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'
import type { RecordWrites } from '../../../../shared/storage/presentation/useRecordWrites'

/** How a transaction form starts: the record it changes or null, where a new one starts, and what else its save writes or answers. */
export interface TransactionFormStart {
  readonly editing: TransactionRecord | null
  readonly start?: Partial<Omit<TransactionStart, 'today'>>
  /** A buy of something already held: only buys are offered, and each is written with the deposit that paid for it, so one Undo takes both. */
  readonly alreadyHeld?: boolean
  /** The key a question of IBKR's report keeps on the record it books, so the question goes. */
  readonly importKey?: string
}

/** A trade as typed with what it would do to its account. */
export interface TypedTrade {
  readonly trade: Trade
  readonly instrument: Instrument
  readonly account: string
  readonly figures: TradePreview
}

export interface TransactionForm {
  readonly texts: TransactionTexts
  /** Whether the rate is the person's own rather than the ECB's, so a new date or currency leaves it alone. */
  readonly rateTyped: Ref<boolean>
  readonly happenings: ComputedRef<readonly Happening[]>
  readonly currencyOfRate: ComputedRef<CurrencyCode | null>
  readonly rateHelp: ComputedRef<string>
  readonly errors: ComputedRef<TransactionErrors>
  readonly kind: ComputedRef<TransactionKind>
  readonly preview: ComputedRef<TypedTrade | null>
  /** What the form holds, so a page tells a change from what it opened with. */
  readonly fieldsKey: ComputedRef<string>
  readonly writes: RecordWrites
  /** Fills the fields from the record or the start. */
  start(how: TransactionFormStart): void
  /** Fills the fields from a transaction held while a holding or an account was added for it. */
  restore(held: HeldTransaction, how: TransactionFormStart): void
  /** The fields, the rate's origin and the record's key, to hold while the person adds a holding or an account. */
  held(page: string, opened: string): HeldTransaction
  /** Writes the record as typed, with its deposit for a holding already held, and gives it back, or null when it is not valid or the write failed. */
  save(): Promise<TransactionRecord | null>
  /** Deletes the record the form changes, and says whether it did. */
  remove(): Promise<boolean>
}

/**
 * A record of what happened as its form types it: the kind first, then the fields it takes, with the rate at the ECB's for the
 * day and, for a trade, what it does to the account. Every write has Undo.
 */
export function useTransactionForm(book: () => InvestmentBook | null): TransactionForm {
  const store = useInvestmentsBooks()
  const writes = useRecordWrites(store)
  const { sources } = usePortfolio()
  const rates = computed(() => sources.value?.rates ?? null)

  const texts = reactive<TransactionTexts>(textsOf(null, { happened: 'buy', instrument: null, today: today() }, { accounts: [], instruments: [] }))
  const key = ref('')
  const rateTyped = ref(false)
  const how = shallowRef<TransactionFormStart>({ editing: null })

  const happenings = computed((): readonly Happening[] => (how.value.alreadyHeld === true ? ['buy'] : how.value.editing === null ? HAPPENINGS : happeningsOfKind(how.value.editing.kind)))
  const currencyOfRate = computed(() => {
    const current = book()
    return current === null ? null : rateCurrency(texts, current)
  })
  const ecbRate = computed(() => ecbRateText(rates.value, currencyOfRate.value, texts.date))

  watch(ecbRate, (rate) => {
    if (!rateTyped.value) texts.rate = rate
  })

  watch(
    () => texts.instrument,
    (instrument) => {
      const currency = book()?.instruments.find((candidate) => candidate.id === instrument)?.currency
      if (kindOfHappening(texts.happened) === 'income' && currency !== undefined) texts.currency = currency
    },
  )

  const importKeys = computed(() => (how.value.editing !== null ? importKeysOf(how.value.editing) : how.value.importKey === undefined ? [] : [how.value.importKey]))
  const draft = computed(() => {
    const current = book()
    return current === null ? null : transactionDraft(texts, current, key.value, importKeys.value)
  })
  const errors = computed(() => (draft.value === null ? {} : transactionErrors(draft.value.faults)))
  const kind = computed(() => kindOfHappening(texts.happened))

  const rateHelp = computed(() => {
    const day = parseCivilDate(texts.date)
    return !rateTyped.value && ecbRate.value !== '' && day !== null ? words.fields.rateFromEcb(dayLabel(day)) : words.fields.rateTyped
  })

  const preview = computed((): TypedTrade | null => {
    const current = book()
    const drafted = draft.value?.record ?? null
    const editing = how.value.editing
    const record = drafted === null || editing === null ? drafted : withImportFacts(editing, drafted)
    if (record?.kind !== 'trade' || current === null) return null
    const instrument = current.instruments.find((candidate) => candidate.id === record.record.instrument)
    const account = current.accounts.find((candidate) => candidate.id === record.record.account)
    if (instrument === undefined || account === undefined) return null
    return { trade: record.record, instrument, account: account.name, figures: tradePreview(current, rates.value ?? NO_RATES, instrument, record.record) }
  })

  // The ECB's rate arrives after the page opens, so only a rate the person typed counts as a change.
  const fieldsKey = computed(() => JSON.stringify({ ...texts, rate: rateTyped.value ? texts.rate : '' }))
  const kindName = computed(() => words.dialog.happenings[texts.happened])

  function start(started: TransactionFormStart): void {
    const current = book()
    if (current === null) return
    how.value = started
    const { editing } = started
    const begun = started.start
    Object.assign(
      texts,
      textsOf(editing, { happened: begun?.happened ?? 'buy', instrument: begun?.instrument ?? null, today: today(), ...(begun?.texts === undefined ? {} : { texts: begun.texts }) }, current),
    )
    key.value = editing === null ? newRecordId() : keyOf(editing)
    rateTyped.value = editing !== null
    if (!rateTyped.value) texts.rate = ecbRate.value
  }

  function restore(kept: HeldTransaction, started: TransactionFormStart): void {
    how.value = started
    Object.assign(texts, kept.texts)
    key.value = kept.key
    rateTyped.value = kept.rateTyped
    if (!rateTyped.value) texts.rate = ecbRate.value
  }

  function held(page: string, opened: string): HeldTransaction {
    return { page, texts: { ...texts }, rateTyped: rateTyped.value, key: key.value, opened }
  }

  async function save(): Promise<TransactionRecord | null> {
    const record = draft.value?.record ?? null
    const current = book()
    if (record === null || current === null) return null
    const before = how.value.editing
    const instrument = current.instruments.find((candidate) => record.kind === 'trade' && candidate.id === record.record.instrument)
    const deposit =
      how.value.alreadyHeld === true && record.kind === 'trade' && instrument !== undefined
        ? matchingDeposit(record.record, instrument, recordIdOf(CASH_MOVEMENT_RECORDS, newRecordId()), words.dialog.alreadyHeldNote)
        : null
    const written = before === null ? record : withImportFacts(before, record)
    const saved = await writes.write(
      before === null ? words.dialog.added(kindName.value) : words.dialog.saved(kindName.value),
      (unit) => {
        writeTransaction(unit, before, written)
        if (deposit !== null) writeTransaction(unit, null, { kind: 'cash-movement', record: deposit })
      },
      { failedTitle: before === null ? words.dialog.notAdded : words.dialog.notSaved },
    )
    return saved ? written : null
  }

  async function remove(): Promise<boolean> {
    const before = how.value.editing
    if (before === null) return false
    return writes.write(words.dialog.deleted(kindName.value), (unit) => writeTransaction(unit, before, null), { key: 'delete', failedTitle: words.dialog.notDeleted })
  }

  return { texts, rateTyped, happenings, currencyOfRate, rateHelp, errors, kind, preview, fieldsKey, writes, start, restore, held, save, remove }
}
