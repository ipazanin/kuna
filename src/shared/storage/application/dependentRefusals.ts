import type { RecordId } from '../domain/recordId'
import type { RecordKind } from '../domain/recordKind'
import { readingLookup, storedOf } from '../domain/recordsRead'
import type { Reading } from '../domain/recordsRead'
import type { DependentRefusal, FreshRecords } from '../domain/writeRules'

function outcomeOf<P>(reading: Reading<{ readonly id: RecordId }, P>, id: RecordId): { readonly kept: boolean; readonly reasons: readonly P[] } {
  const { kept, problems } = readingLookup(reading)
  return { kept: kept.has(id), reasons: (problems.get(id) ?? []).map((problem) => problem.reason) }
}

/**
 * Builds an app's dependent-refusal rule from how it reads its book. The rule says why a write would harm records of the
 * parts whose reading reads the written kind, which the write leaves in the file: one that counts would be left out or
 * read with a new problem. Records the write removes are gone after it, so they are no reason. Problems compare in words.
 */
export function dependentRefusalsOf<Part extends string, P>(
  readBook: (records: FreshRecords) => { readonly readings: Readonly<Record<Part, Reading<{ readonly id: RecordId }, P>>> },
  kinds: Readonly<Record<Part, RecordKind<unknown>>>,
  problemInWords: (problem: P) => string,
): (parts: readonly Part[], fresh: FreshRecords, after: FreshRecords) => DependentRefusal<P>[] {
  return (parts, fresh, after) => {
    const before = readBook(fresh)
    const later = readBook(after)
    return parts.flatMap((part) => {
      const kind = kinds[part]
      return storedOf(after.of(kind)).flatMap((stored): DependentRefusal<P>[] => {
        if (stored.id === null || !outcomeOf(before.readings[part], stored.id).kept) return []
        const known = outcomeOf(before.readings[part], stored.id).reasons.map(problemInWords)
        const { kept, reasons } = outcomeOf(later.readings[part], stored.id)
        if (!kept) return [{ kind: 'dependent-left-out', noun: kind.noun, label: stored.label, reasons }]
        const introduced = reasons.filter((reason) => !known.includes(problemInWords(reason)))
        return introduced.length === 0 ? [] : [{ kind: 'dependent-problem', noun: kind.noun, label: stored.label, reasons: introduced }]
      })
    })
  }
}
