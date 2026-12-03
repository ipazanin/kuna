import { keyOfPayee } from './payeeDetails'
import type { Payee } from '../../workbook/domain/payee'
import { fold } from '../../../../shared/text/fold'

/** Words a bank writes around a firm's name that do not tell one firm from another: legal forms, card processors and kinds of shop. */
const NOISE_WORDS: ReadonlySet<string> = new Set([
  'DD',
  'DOO',
  'JDOO',
  'OBRT',
  'UGOSTITELJSKI',
  'TRGOVACKI',
  'TRGOVINA',
  'CAFFE',
  'CAFE',
  'BAR',
  'RESTORAN',
  'PEKARNA',
  'PEKARNICA',
  'LJEKARNA',
  'PAYPAL',
  'SUMUP',
  'SQ',
  'ZETTLE',
  'IZETTLE',
  'MYPOS',
  'POS',
  'WWW',
])

/** A word with two digits or more, such as a station number or a card terminal's id. */
const NUMBERED = /\d.*\d/

/**
 * The first word of the name that tells the firm, folded, once the bank's noise is cut: dots, words with two digits or more and
 * the words of `NOISE_WORDS`, so "INA BS 1234 ZAGREB" and "INA d.d." both read INA. Null for a name of noise alone.
 */
export function brandOf(name: string): string | null {
  const words = fold(name)
    .replace(/\./g, '')
    .split(/[^A-Z0-9]+/)
    .filter((word) => word.length >= 2 && !NUMBERED.test(word) && !NOISE_WORDS.has(word))
  return words[0] ?? null
}

/** A payee as the suggestions read them: by their key, the name they show under and the IBANs their entries carry. */
export interface LookalikeCandidate {
  readonly key: string
  readonly name: string
  readonly ibans: readonly string[]
}

/**
 * The payees that look like one firm, as groups of keys in the order the candidates come. Two payees look alike when a name of
 * each has the same brand, as `brandOf` reads it, or they share an IBAN. A person is matched by IBAN only, since people share
 * first names. Two payees a line of `notSame` holds together are never matched to each other, so a dismissed pair is not
 * suggested again, although each may still join a group through a third payee.
 */
export function lookalikePayees(
  candidates: readonly LookalikeCandidate[],
  payees: readonly Pick<Payee, 'names'>[],
  people: ReadonlySet<string>,
  notSame: readonly (readonly string[])[],
): readonly (readonly string[])[] {
  const records = new Map(payees.map((payee) => [keyOfPayee(payee), payee]))
  const marked = new Map<string, string[]>()
  for (const candidate of candidates) {
    const names = people.has(candidate.key) ? [] : (records.get(candidate.key)?.names ?? [candidate.name])
    const marks = new Set([...names.flatMap((name) => brandOf(name) ?? []).map((brand) => `name ${brand}`), ...candidate.ibans.map((iban) => `iban ${iban}`)])
    marks.forEach((mark) => marked.set(mark, [...(marked.get(mark) ?? []), candidate.key]))
  }

  const dismissed = notSame.map((line) => new Set(line))
  const parent = new Map(candidates.map((candidate) => [candidate.key, candidate.key]))
  const rootOf = (key: string): string => {
    const above = parent.get(key) ?? key
    return above === key ? key : rootOf(above)
  }
  for (const keys of marked.values()) {
    keys.forEach((one, place) =>
      keys.slice(place + 1).forEach((other) => {
        if (!dismissed.some((line) => line.has(one) && line.has(other))) parent.set(rootOf(one), rootOf(other))
      }),
    )
  }

  const groups = new Map<string, string[]>()
  candidates.forEach(({ key }) => groups.set(rootOf(key), [...(groups.get(rootOf(key)) ?? []), key]))
  return [...groups.values()].filter((keys) => keys.length > 1)
}
