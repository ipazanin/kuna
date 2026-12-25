import type { AssistantOperation } from '../../src/shared/app/assistantOperations'
import { words } from '../../src/shared/app/words'
import type { ChatRefs } from '../../src/shared/ai/domain/chatRefs'
import { EURO, currencyCodeOf } from '../../src/shared/money/currencyCode'
import type { CurrencyCode } from '../../src/shared/money/currencyCode'
import { moneyFromCents } from '../../src/shared/money/money'

/** A currency no desk books an amount in. */
const OTHER_CURRENCY = currencyCodeOf('CHF')!

/** The paths of an amount field in a record, such as `parts[1].amount` for each item of a list on the way. */
function pathsIn(record: unknown, names: readonly string[], within: string): string[] {
  const [name, ...inner] = names
  if (name === undefined || record === null || typeof record !== 'object' || Array.isArray(record)) return []
  const path = `${within}${name}`
  if (inner.length === 0) return [path]
  const held = (record as Readonly<Record<string, unknown>>)[name]
  if (Array.isArray(held)) return held.flatMap((item: unknown, index) => pathsIn(item, inner, `${path}[${index}].`))
  return pathsIn(held, inner, `${path}.`)
}

/** Every amount field of each operation's example, with its operation's name, by a path that names a list's index, such as `parts[1].amount`. */
export function exampleAmountPaths(operations: readonly AssistantOperation[]): (readonly [string, string, AssistantOperation])[] {
  return operations.flatMap((operation) => (operation.amounts ?? []).flatMap((amount) => pathsIn(operation.example, amount.split('.'), '').map((path) => [operation.name, path, operation] as const)))
}

/** The input with `ref` at a path `exampleAmountPaths` gave, whatever the example holds there, a null included. */
export function withRefAt(input: Readonly<Record<string, unknown>>, path: string, ref: string): Record<string, unknown> {
  const copy = structuredClone(input) as Record<string, unknown>
  const segments = path.split('.')
  let record = copy
  for (const [at, segment] of segments.entries()) {
    const [, name, index] = /^([^[]+)(?:\[(\d+)\])?$/.exec(segment)!
    if (at === segments.length - 1) {
      record[name!] = ref
      break
    }
    const held = record[name!]
    record = (index === undefined ? held : (held as unknown[])[Number(index)]) as Record<string, unknown>
  }
  return copy
}

/** The ref of 30.00 in a currency no desk books, as the chat hands it out. */
export function otherCurrencyFigure(refs: Pick<ChatRefs, 'figureRef'>): string {
  return refs.figureRef('spec/other-currency', { of: 'app', cents: moneyFromCents(3000), currency: OTHER_CURRENCY })
}

/** What the chat hears when a step puts that figure in an amount booked in `booked`. */
export function otherCurrencyRefusal(ref: string, booked: CurrencyCode = EURO): string {
  return words.stepRefusals.otherCurrency(ref, OTHER_CURRENCY, booked)
}
