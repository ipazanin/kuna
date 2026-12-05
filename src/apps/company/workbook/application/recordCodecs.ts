import { installedPack } from '../../packs/packContribution'
import { RULE_CODEC } from '../../rules/domain/readRules'
import { companySettingLabel } from '../../settings/application/words'
import { companySettingCodec } from '../../settings/domain/settings'
import { ACCOUNT_CODEC } from '../domain/accountsReading'
import { BILLING_CODEC } from '../domain/billingPlanReading'
import { CATEGORY_CODEC } from '../domain/categoriesReading'
import { CLIENT_CODEC } from '../domain/clientsReading'
import { DISMISSAL_CODEC } from '../domain/dismissalsReading'
import { HELD_STATEMENT_CODEC } from '../domain/heldStatementsReading'
import { INVOICE_CODEC } from '../domain/invoicesReading'
import { LABEL_CODEC } from '../domain/labelReading'
import { LEDGER_CODEC } from '../domain/ledgerReading'
import { RECIPE_CODEC } from '../domain/recipesReading'
import { labelInWords } from '../../../../shared/storage/application/words'
import { codecsOfKinds } from '../../../../shared/storage/domain/recordCodec'
import type { CodecOfKind, RecordCodec } from '../../../../shared/storage/domain/recordCodec'
import type { RecordLabel } from '../../../../shared/storage/domain/recordLabel'
import { words } from '../domain/words'
import { ITEM_CODEC } from '../domain/splitsReading'
import { SPLIT_PART_CODEC } from '../domain/splitsReading'
import type { CompanyBookProblem } from '../domain/companyBookProblem'

const CORE_CODECS = [
  LEDGER_CODEC,
  CATEGORY_CODEC,
  ACCOUNT_CODEC,
  companySettingCodec(
    () => installedPack().workbook?.settings ?? null,
    (key) => companySettingLabel(key, installedPack().settingLabels),
  ),
  RULE_CODEC,
  INVOICE_CODEC,
  CLIENT_CODEC,
  BILLING_CODEC,
  SPLIT_PART_CODEC,
  ITEM_CODEC,
  LABEL_CODEC,
  DISMISSAL_CODEC,
  HELD_STATEMENT_CODEC,
  RECIPE_CODEC,
] as readonly RecordCodec<unknown, CompanyBookProblem>[]

/** A Company record's label in the language on screen, with a category named as the screens name it. */
function companyLabelInWords(label: RecordLabel): string {
  return labelInWords(label, { category: words.unlabelled })
}

/** How every kind is stored: core's kinds, then the installed pack's. */
function installedCodecs(): readonly RecordCodec<unknown, CompanyBookProblem>[] {
  return [...CORE_CODECS, ...(installedPack().workbook?.codecs ?? [])]
}

/** The codec of a kind, core's or the installed pack's, with its label in words. Throws for a kind nothing stores. */
export const codecOfKind: CodecOfKind = codecsOfKinds(installedCodecs, companyLabelInWords, (kind) => `Nothing stores ${kind.noun.en.many}.`)
