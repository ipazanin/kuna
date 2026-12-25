import { computed, watch } from 'vue'
import type { ComputedRef, Ref, WritableComputedRef } from 'vue'

import { writeTransaction } from '../application/transactionWrites'
import { transactionErrors } from '../application/words'
import type { TransactionErrors } from '../application/words'
import { matchingDeposit } from '../domain/matchingDeposit'
import { withImportFacts } from '../domain/listedTransactions'
import type { TransactionKind, TransactionRecord } from '../domain/listedTransactions'
import { tradePreview } from '../domain/tradePreview'
import type { TradePreview } from '../domain/tradePreview'
import { HAPPENINGS, ecbRateText, happeningsOfKind, importKeysOf, kindOfHappening, rateCurrency, textsOf, transactionDraft } from '../domain/transactionDraft'
import type { Happening, TransactionTexts } from '../domain/transactionDraft'
import { incomeCurrency } from './transactionFormFields'
import type { TransactionFormFields, TransactionFormStart } from './transactionFormFields'
import { words } from './words'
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

/** A trade as typed with what it would do to its account. */
export interface TypedTrade {
  readonly trade: Trade
  readonly instrument: Instrument
  readonly account: string
  readonly figures: TradePreview
}

export interface TransactionForm {
  readonly texts: ComputedRef<TransactionTexts>
  readonly rateTyped: WritableComputedRef<boolean>
  readonly happenings: ComputedRef<readonly Happening[]>
  readonly currencyOfRate: ComputedRef<CurrencyCode | null>
  readonly rateHelp: ComputedRef<string>
  readonly errors: ComputedRef<TransactionErrors>
  readonly kind: ComputedRef<TransactionKind>
  readonly preview: ComputedRef<TypedTrade | null>
  readonly writes: RecordWrites
  /** Writes the record as typed, with its deposit for a holding already held, and gives it back, or null when it is not valid or the write failed. */
  save(): Promise<TransactionRecord | null>
  /** Deletes the record the form changes, and says whether it did. */
  remove(): Promise<boolean>
}

/**
 * A record of what happened as its page types it into `fields`: the kind first, then the fields it takes, with the rate following
 * the ECB's for the day and, for a trade, what it does to the account. Every write has Undo.
 */
export function useTransactionForm(book: () => InvestmentBook | null, fields: Ref<TransactionFormFields | null>, started: () => TransactionFormStart): TransactionForm {
  const store = useInvestmentsBooks()
  const writes = useRecordWrites(store)
  const { sources } = usePortfolio()
  const rates = computed(() => sources.value?.rates ?? null)
  const blank = textsOf(null, { happened: 'buy', instrument: null, today: today() }, { accounts: [], instruments: [] })

  const texts = computed(() => fields.value?.texts ?? blank)
  const rateTyped = computed({
    get: () => fields.value?.rateTyped ?? false,
    set: (typed: boolean) => {
      if (fields.value !== null) fields.value.rateTyped = typed
    },
  })

  const happenings = computed((): readonly Happening[] => {
    const how = started()
    return how.alreadyHeld === true ? ['buy'] : how.editing === null ? HAPPENINGS : happeningsOfKind(how.editing.kind)
  })
  const currencyOfRate = computed(() => {
    const current = book()
    return current === null ? null : rateCurrency(texts.value, current)
  })
  const ecbRate = computed(() => ecbRateText(rates.value, currencyOfRate.value, texts.value.date))

  watch(ecbRate, (rate) => {
    if (fields.value !== null && !fields.value.rateTyped) fields.value.texts.rate = rate
  })

  watch(
    () => texts.value.instrument,
    () => {
      const current = book()
      const currency = current === null ? null : incomeCurrency(texts.value, current)
      if (fields.value !== null && currency !== null) fields.value.texts.currency = currency
    },
  )

  const importKeys = computed(() => {
    const how = started()
    return how.editing !== null ? importKeysOf(how.editing) : how.importKey === undefined ? [] : [how.importKey]
  })
  const draft = computed(() => {
    const current = book()
    return current === null || fields.value === null ? null : transactionDraft(fields.value.texts, current, fields.value.key, importKeys.value)
  })
  const errors = computed(() => (draft.value === null ? {} : transactionErrors(draft.value.faults)))
  const kind = computed(() => kindOfHappening(texts.value.happened))

  const rateHelp = computed(() => {
    const day = parseCivilDate(texts.value.date)
    return !rateTyped.value && ecbRate.value !== '' && day !== null ? words.fields.rateFromEcb(dayLabel(day)) : words.fields.rateTyped
  })

  const preview = computed((): TypedTrade | null => {
    const current = book()
    const drafted = draft.value?.record ?? null
    const editing = started().editing
    const record = drafted === null || editing === null ? drafted : withImportFacts(editing, drafted)
    if (record?.kind !== 'trade' || current === null) return null
    const instrument = current.instruments.find((candidate) => candidate.id === record.record.instrument)
    const account = current.accounts.find((candidate) => candidate.id === record.record.account)
    if (instrument === undefined || account === undefined) return null
    return { trade: record.record, instrument, account: account.name, figures: tradePreview(current, rates.value ?? NO_RATES, instrument, record.record) }
  })

  const kindName = computed(() => words.form.happenings[texts.value.happened])

  async function save(): Promise<TransactionRecord | null> {
    const record = draft.value?.record ?? null
    const current = book()
    if (record === null || current === null) return null
    const how = started()
    const before = how.editing
    const instrument = current.instruments.find((candidate) => record.kind === 'trade' && candidate.id === record.record.instrument)
    const deposit =
      how.alreadyHeld === true && record.kind === 'trade' && instrument !== undefined
        ? matchingDeposit(record.record, instrument, recordIdOf(CASH_MOVEMENT_RECORDS, newRecordId()), words.form.alreadyHeldNote)
        : null
    const written = before === null ? record : withImportFacts(before, record)
    const saved = await writes.write(
      before === null ? words.form.added(kindName.value) : words.form.saved(kindName.value),
      (unit) => {
        writeTransaction(unit, before, written)
        if (deposit !== null) writeTransaction(unit, null, { kind: 'cash-movement', record: deposit })
      },
      { failedTitle: before === null ? words.form.notAdded : words.form.notSaved },
    )
    return saved ? written : null
  }

  async function remove(): Promise<boolean> {
    const before = started().editing
    if (before === null) return false
    return writes.write(words.form.deleted(kindName.value), (unit) => writeTransaction(unit, before, null), { key: 'delete', failedTitle: words.form.notDeleted })
  }

  return { texts, rateTyped, happenings, currencyOfRate, rateHelp, errors, kind, preview, writes, save, remove }
}
