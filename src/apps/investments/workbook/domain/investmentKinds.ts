import type { CashMovement } from './cashMovement'
import type { CheckSetting } from './checkSetting'
import type { Exchange } from './exchange'
import type { FundMixLine } from './fundMix'
import type { HandPrice } from './handPrice'
import type { Income } from './income'
import type { Instrument } from './instrument'
import type { InvestmentAccount } from './investmentAccount'
import type { InvestmentBookProblem } from './investmentBookProblem'
import type { MailReader } from './mailReader'
import type { SpinOff } from './spinOff'
import type { Split } from './split'
import type { Target } from './target'
import type { Trade } from './trade'
import type { Transfer } from './transfer'
import { recordKind } from '../../../../shared/storage/domain/recordKind'
import type { SettingRow } from '../../../../shared/storage/domain/settingRows'

export const INVESTMENT_ACCOUNT_RECORDS = recordKind<InvestmentAccount, InvestmentBookProblem>('investment-account', {
  en: { one: 'investment account', many: 'investment accounts', article: 'an' },
  hr: { one: 'investicijski račun', of: 'investicijskog računa', few: 'investicijska računa', other: 'investicijskih računa', gender: 'masculine' },
})
export const INSTRUMENT_RECORDS = recordKind<Instrument, InvestmentBookProblem>('instrument', {
  en: { one: 'instrument', many: 'instruments', article: 'an' },
  hr: { one: 'instrument', of: 'instrumenta', few: 'instrumenta', other: 'instrumenata', gender: 'masculine' },
})
export const TRADE_RECORDS = recordKind<Trade, InvestmentBookProblem>('trade', {
  en: { one: 'trade', many: 'trades', article: 'a' },
  hr: { one: 'transakcija', of: 'transakcije', few: 'transakcije', other: 'transakcija', gender: 'feminine' },
})
export const INCOME_RECORDS = recordKind<Income, InvestmentBookProblem>('income', {
  en: { one: 'income payment', many: 'income payments', article: 'an' },
  hr: { one: 'primitak', of: 'primitka', few: 'primitka', other: 'primitaka', gender: 'masculine' },
})
export const CASH_MOVEMENT_RECORDS = recordKind<CashMovement, InvestmentBookProblem>('cash-movement', {
  en: { one: 'cash movement', many: 'cash movements', article: 'a' },
  hr: { one: 'kretanje novca', of: 'kretanja novca', few: 'kretanja novca', other: 'kretanja novca', gender: 'neuter' },
})
export const EXCHANGE_RECORDS = recordKind<Exchange, InvestmentBookProblem>('exchange', {
  en: { one: 'exchange', many: 'exchanges', article: 'an' },
  hr: { one: 'konverzija valute', of: 'konverzije valute', few: 'konverzije valute', other: 'konverzija valute', gender: 'feminine' },
})
export const TRANSFER_RECORDS = recordKind<Transfer, InvestmentBookProblem>('transfer', {
  en: { one: 'transfer', many: 'transfers', article: 'a' },
  hr: { one: 'prijenos', of: 'prijenosa', few: 'prijenosa', other: 'prijenosa', gender: 'masculine' },
})
export const SPLIT_RECORDS = recordKind<Split, InvestmentBookProblem>('split', {
  en: { one: 'split', many: 'splits', article: 'a' },
  hr: { one: 'podjela dionica', of: 'podjele dionica', few: 'podjele dionica', other: 'podjela dionica', gender: 'feminine' },
})
export const SPIN_OFF_RECORDS = recordKind<SpinOff, InvestmentBookProblem>('spin-off', {
  en: { one: 'spin-off', many: 'spin-offs', article: 'a' },
  hr: { one: 'izdvajanje', of: 'izdvajanja', few: 'izdvajanja', other: 'izdvajanja', gender: 'neuter' },
})
export const PRICE_RECORDS = recordKind<HandPrice, InvestmentBookProblem>('price', {
  en: { one: 'price', many: 'prices', article: 'a' },
  hr: { one: 'cijena', of: 'cijene', few: 'cijene', other: 'cijena', gender: 'feminine' },
})
export const FUND_MIX_RECORDS = recordKind<FundMixLine, InvestmentBookProblem>('fund-mix', {
  en: { one: 'line of a fund mix', many: 'lines of a fund mix', article: 'a' },
  hr: { one: 'redak raspodjele fonda', of: 'retka raspodjele fonda', few: 'retka raspodjele fonda', other: 'redaka raspodjele fonda', gender: 'masculine' },
})
export const TARGET_RECORDS = recordKind<Target, InvestmentBookProblem>('target', {
  en: { one: 'target', many: 'targets', article: 'a' },
  hr: { one: 'cilj', of: 'cilja', few: 'cilja', other: 'ciljeva', gender: 'masculine' },
})
export const CHECK_RECORDS = recordKind<CheckSetting, InvestmentBookProblem>('check', {
  en: { one: 'portfolio check', many: 'portfolio checks', article: 'a' },
  hr: { one: 'provjera portfelja', of: 'provjere portfelja', few: 'provjere portfelja', other: 'provjera portfelja', gender: 'feminine' },
})
export const MAIL_READER_RECORDS = recordKind<MailReader, InvestmentBookProblem>('mail-reader', {
  en: { one: 'mail report', many: 'mail reports', article: 'a' },
  hr: { one: 'izvješće iz pošte', of: 'izvješća iz pošte', few: 'izvješća iz pošte', other: 'izvješća iz pošte', gender: 'neuter' },
})
export const SETTING_RECORDS = recordKind<SettingRow, InvestmentBookProblem>('setting', {
  en: { one: 'setting', many: 'settings', article: 'a' },
  hr: { one: 'postavka', of: 'postavke', few: 'postavke', other: 'postavki', gender: 'feminine' },
})
