import { answered, answersSince, lookup, proposedStep } from '../../../../../shared/ai/infrastructure/fake/fakeChatReply'
import type { FakeChatTurn } from '../../../../../shared/ai/infrastructure/fake/fakeChatReply'
import type { ModelReply } from '../../../../../shared/ai/application/modelPort'
import { fakeDayHere } from '../../../../../shared/calendar/infrastructure/fake/fakeDay'
import { language } from '../../../../../shared/text/language'
import { SPENDING_OPERATIONS } from '../../operations/spendingOperations'
import { findAccounts, recordsIn } from './fakeSpendingRecords'

/** What the person types for the fake chat to work out a remainder and a half, and book the half. */
export const WORKED_SUM = /^work out what is left|^izračunaj koliko mi ostaje/i

const ANSWERS = {
  en: {
    title: 'Book my half of the dinner',
    payee: 'Harbour bistro',
    proposed: (left: string, half: string) => `${left} is left of your 300 €. The card below books your half of the dinner, ${half}.`,
  },
  hr: {
    title: 'Knjiži moju polovinu večere',
    payee: 'Harbour bistro',
    proposed: (left: string, half: string) => `Od vaših 300 € ostaje ${left}. Kartica ispod knjiži vašu polovinu večere, ${half}.`,
  },
}

const says = ANSWERS[language]

const refOf = (text: string): string => (JSON.parse(text) as { readonly ref: string }).ref

/**
 * Works out what is left of the 300 € the person typed after half of the 180 € dinner, works out that half as money out,
 * reads the accounts and proposes the half as an entry on the first euro account, its amount the ref work_out gave.
 */
export function workedSumReply({ request, tokens }: FakeChatTurn): ModelReply {
  const answers = answersSince(request)
  if (answers.length === 0) {
    const terms = [
      { sign: '+', amount: '300.00', currency: 'EUR', times: null, over: null },
      { sign: '-', amount: '180.00', currency: 'EUR', times: null, over: 2 },
    ]
    return lookup(0, 'work_out', { terms }, tokens)
  }
  if (answers.length === 1) return lookup(1, 'work_out', { terms: [{ sign: '-', amount: '180.00', currency: 'EUR', times: null, over: 2 }] }, tokens)
  if (answers.length === 2) return lookup(2, 'find_records', findAccounts, tokens)
  if (answers.length === 3) {
    const account = recordsIn(answers[2]!.text).find((found) => found.currency === 'EUR' && found.closed !== true)?.ref ?? null
    const step = proposedStep(SPENDING_OPERATIONS, 'add-entry', { account, date: fakeDayHere(), amount: refOf(answers[1]!.text), payee: says.payee, category: null, note: '' })
    return lookup(3, 'propose_changes', { app: 'spending', title: says.title, steps: [step], next: false }, tokens)
  }
  return answered(request, says.proposed(`[${refOf(answers[0]!.text)}]`, `[${refOf(answers[1]!.text)}]`), tokens)
}
