import { words as invoicingWords } from '../../invoicing/presentation/words'
import { words as mailWords } from '../../mail/presentation/words'
import { DEFAULT_BUCKET_LABELS, INVOICING_SETTING_KEYS, bucketLabelKey } from '../../settings/domain/settings'
import type { InvoicingField } from '../../settings/domain/settings'
import { words as settingsWords } from '../../settings/presentation/words'
import { BUCKETS } from '../../workbook/domain/bucket'

/** Each core setting by the name its form shows, so a card names a setting as the screen does. */
function coreSettingNames(): Readonly<Record<string, string>> {
  const { general } = settingsWords
  const { terms } = invoicingWords
  return {
    company_name: general.companyName,
    currency: general.currency,
    number_locale: general.numberLocale,
    owner_pay_module: general.ownerPay,
    review_label: general.reviewLabel,
    card_settlement_ibans: general.cardIbans,
    statements_mail: mailWords.card.on,
    statements_mail_from: mailWords.card.senders,
    statements_mail_subject: mailWords.card.subject,
    billing_monthly_amount: terms.monthlyFee,
    billing_monthly_item: terms.item(terms.monthlyFee),
    billing_subscription_amount: terms.subscriptions,
    billing_subscription_item: terms.item(terms.subscriptions),
    billing_bonus_amount: terms.bonus,
    billing_bonus_item: terms.item(terms.bonus),
    billing_client: terms.client,
    ...Object.fromEntries(Object.entries(INVOICING_SETTING_KEYS).map(([field, key]) => [key, terms.fields[field as InvoicingField].label])),
    ...Object.fromEntries(BUCKETS.map((bucket) => [bucketLabelKey(bucket), `${general.bucketLabels}, ${DEFAULT_BUCKET_LABELS[bucket]}`])),
  }
}

/**
 * A setting by the name its screen shows, core's or the pack's. A key no screen names, such as one nothing in Kuna reads, stays as the settings tab writes it, as Settings, General lists it.
 */
export function settingName(key: string, packNames: Readonly<Record<string, string>>): string {
  return coreSettingNames()[key] ?? packNames[key] ?? key
}
