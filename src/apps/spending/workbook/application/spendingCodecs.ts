import { ACCOUNT_CODEC } from '../domain/accountReading'
import { BUDGET_CODEC } from '../domain/budgetReading'
import { CATEGORY_CODEC } from '../domain/categoryReading'
import { EVENT_CODEC } from '../domain/eventReading'
import { LABEL_CODEC } from '../domain/labelReading'
import { PAYEE_CODEC } from '../domain/payeeReading'
import { SHARED_COST_CODEC } from '../domain/sharedCostReading'
import { ITEM_CODEC, LINE_CODEC } from '../domain/transactionItemReading'
import { RECEIPT_CODEC } from '../domain/receiptReading'
import { RULE_CODEC } from '../domain/ruleReading'
import { SHORTCUT_CODEC, SHORTCUT_PART_CODEC } from '../domain/shortcutReading'
import { RECIPE_RECORDS, SETTING_RECORDS } from '../domain/spendingKinds'
import {
  BANK_ACCOUNTS_KEEP_MINE_KEY,
  BANK_ACCOUNTS_NOT_IN_KUNA_KEY,
  BANK_SYNC_APPLICATION_KEY,
  INSTALMENTS_PUT_OFF_KEY,
  COMPANY_ROLES_PUT_OFF_KEY,
  COMPANY_PAYMENTS_PUT_OFF_KEY,
  PAYEES_NOT_SAME_KEY,
  PERSON_PAYEES_KEY,
} from '../domain/spendingSettings'
import { words } from '../domain/words'
import { BANK_LINK_CODEC, oldLinkEndKey, oldLinkFetchedKey } from '../domain/bankLinkReading'
import { OLD_BANK_KEYS } from '../../../../shared/bank-sync/domain/bankLink'
import { settingCodec } from '../../../../shared/storage/domain/settingRows'
import { DROPPED_ROW_CODEC, HELD_ROW_CODEC, TRANSACTION_CODEC } from '../domain/transactionReading'
import { savedRecipeCodec } from '../../../../shared/recipes/domain/savedRecipe'
import type { RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import type { RecordKind } from '../../../../shared/storage/domain/recordKind'

/** A setting's label in the language of the app, or the key of one Spending does not know. */
function settingLabel(key: string): string {
  const labels = words.settingLabels
  const named: Readonly<Record<string, string>> = {
    [BANK_SYNC_APPLICATION_KEY]: labels.application,
    [PERSON_PAYEES_KEY]: labels.personPayees,
    [BANK_ACCOUNTS_NOT_IN_KUNA_KEY]: labels.notInKuna,
    [BANK_ACCOUNTS_KEEP_MINE_KEY]: labels.keepMine,
    [INSTALMENTS_PUT_OFF_KEY]: labels.instalmentsPutOff,
    [COMPANY_ROLES_PUT_OFF_KEY]: labels.companyRolesPutOff,
    [COMPANY_PAYMENTS_PUT_OFF_KEY]: labels.companyPaymentsPutOff,
    [PAYEES_NOT_SAME_KEY]: labels.payeesNotSame,
    ...Object.fromEntries(
      Object.entries(OLD_BANK_KEYS).flatMap(([bank, oldKey]) => [
        [oldLinkEndKey(oldKey), labels.bankLink(bank)],
        [oldLinkFetchedKey(oldKey), labels.bankFetched(bank)],
      ]),
    ),
  }
  return named[key] ?? key
}

const SETTING_CODEC = settingCodec(SETTING_RECORDS, settingLabel)

const SPENDING_CODECS = [
  ACCOUNT_CODEC,
  CATEGORY_CODEC,
  LABEL_CODEC,
  EVENT_CODEC,
  TRANSACTION_CODEC,
  BUDGET_CODEC,
  RULE_CODEC,
  SHORTCUT_CODEC,
  SHORTCUT_PART_CODEC,
  RECEIPT_CODEC,
  LINE_CODEC,
  ITEM_CODEC,
  HELD_ROW_CODEC,
  DROPPED_ROW_CODEC,
  savedRecipeCodec(RECIPE_RECORDS),
  PAYEE_CODEC,
  BANK_LINK_CODEC,
  SHARED_COST_CODEC,
  SETTING_CODEC,
] as readonly RecordCodec<unknown>[]

/** The codec of a Spending kind. Throws for a kind the Spending file does not keep. */
export function codecOfSpendingKind<R, P>(kind: RecordKind<R, P>): RecordCodec<R, P> {
  const codec = SPENDING_CODECS.find((candidate) => candidate.kind.name === kind.name)
  if (codec === undefined) {
    throw new Error(`The Spending file keeps no ${kind.noun.en.many}.`)
  }
  return codec as RecordCodec<R, P>
}
