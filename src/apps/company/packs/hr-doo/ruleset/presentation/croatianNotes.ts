import { ACCOUNTING_NOTES } from './croatianNotes/accounting'
import { COMPANY_LAW_NOTES } from './croatianNotes/company-law'
import { OWNER_PAY_NOTES } from './croatianNotes/owner-pay'
import { PROFIT_TAX_NOTES } from './croatianNotes/profit-tax'
import { STATE_PAYMENT_NOTES } from './croatianNotes/state-payments'
import { VAT_NOTES } from './croatianNotes/vat'

/**
 * Each note of a rule version or a watched matter as a Croatian screen writes it, by the English text the ruleset holds.
 * The ruleset keeps its notes in English, since a figure's rule lookup carries its version and the figure digest reads it.
 */
export const CROATIAN_NOTES: Readonly<Record<string, string>> = {
  ...PROFIT_TAX_NOTES,
  ...OWNER_PAY_NOTES,
  ...ACCOUNTING_NOTES,
  ...VAT_NOTES,
  ...COMPANY_LAW_NOTES,
  ...STATE_PAYMENT_NOTES,
}
