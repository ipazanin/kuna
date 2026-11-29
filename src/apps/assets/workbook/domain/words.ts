import { dayLabel } from '../../../../shared/calendar/dayLabel'
import { formatMoney } from '../../../../shared/money/moneyFormat'
import { dayText, labelWords, numberText } from '../../../../shared/storage/domain/recordCodec'
import { textOf } from '../../../../shared/storage/domain/storedFields'
import type { StoredFields } from '../../../../shared/storage/domain/storedFields'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// English keeps the file's dates, and Croatian writes them its own way.

/** A valuation as Croatian names it: its day and its value as Croatian writes them, or the fields' text where they hold neither. */
function croatianValuationLabel(fields: StoredFields): string {
  const day = fields.date?.date ?? null
  const value = fields.value?.money ?? null
  return labelWords([day === null ? textOf(fields.date) : dayLabel(day), value === null ? textOf(fields.value) : formatMoney(value)])
}

export const en = {
  /** The words that name a valuation, as its stored fields read. */
  valuationLabel: (fields: StoredFields) => labelWords([dayText(fields.date), numberText(fields.value)]),
}

export const hr: Translation<typeof en> = {
  valuationLabel: croatianValuationLabel,
}

export const words = language === 'hr' ? hr : en
