import { SHARED_ID_REASON, idSharing, problemOf, refusedProblems } from '../../../../../../shared/storage/domain/recordsRead'
import type { ReadRecord, Reading, RecordProblem, RecordsRead } from '../../../../../../shared/storage/domain/recordsRead'
import { absMoney, negateMoney, subtractMoney, sumMoney } from '../../../../../../shared/money/money'
import type { Money } from '../../../../../../shared/money/money'
import { percentFromFraction, shareOfPercent } from '../../../../../../shared/money/percent'
import { withIdField } from '../../../../../../shared/storage/domain/recordCodec'
import type { RecordCodec } from '../../../../../../shared/storage/domain/recordCodec'
import { amountText, filledFields } from '../../../../../../shared/storage/domain/recordFields'
import { newRecordId, recordIdOf } from '../../../../../../shared/storage/domain/recordId'
import type { RecordId } from '../../../../../../shared/storage/domain/recordId'
import { sharedKeys } from '../../../../../../shared/storage/domain/sharedKeys'
import { ownId, refuse, requiredChoice, requiredYear, slugListOf, slugOf, textOf, wholeNumberOf } from '../../../../../../shared/storage/domain/storedFields'
import type { StoredField, StoredFields } from '../../../../../../shared/storage/domain/storedFields'
import { YEAR_END_RECORDS } from '../hrDooKinds'
import { YEAR_END_LINES, YEAR_END_STATEMENTS, yearEndLineDefinition } from './yearEnd'
import type { YearEndFigure, YearEndFigureKind, YearEndLine, YearEndLineDefinition } from './yearEnd'
import type { CompanyBookProblem } from '../../../../workbook/domain/companyBookProblem'
import { packProblem } from '../hrDooProblem'
import type { YearEndTieParts } from '../hrDooProblem'

/** A year-end line made from its fields as an editor makes one, keeping the id it was stored with, or with one of its own. */
export function yearEndLineOfFields(fields: StoredFields, storedId: RecordId | null): YearEndLine {
  return yearEndLineOf(fields, storedId ?? recordIdOf(YEAR_END_RECORDS, newRecordId()))
}

export function yearEndLineOf(fields: StoredFields, id: RecordId | null): YearEndLine {
  const year = requiredYear(fields, 'year')
  const statement = requiredChoice(fields, 'statement', YEAR_END_STATEMENTS)
  const line = statement === 'konto' ? textOf(fields.line) : slugOf(fields.line)
  if (line === '') refuse(packProblem({ kind: statement === 'konto' ? 'no-konto' : 'no-line' }))
  const definition = statement === 'konto' ? null : yearEndLineDefinition(statement, line)
  if (statement !== 'konto' && definition === null)
    refuse(
      packProblem({
        kind: 'not-a-line',
        line,
        statement,
        lines: YEAR_END_LINES.filter((definition) => definition.statement === statement).map((definition) => definition.line),
      }),
    )
  return {
    year,
    statement,
    line,
    label: textOf(fields.label),
    figure: figureOf(fields.amount, definition?.kind ?? 'money'),
    categories: statement === 'konto' ? slugListOf(fields.categories) : [],
    aop: textOf(fields.aop),
    source: textOf(fields.source),
    note: textOf(fields.note),
    id: ownId(id),
  }
}

/** A figure as its amount field: a date as its day and a rate as a fraction, such as 0.1 for 10%. */
function figureText(figure: YearEndFigure): string {
  switch (figure.kind) {
    case 'money':
      return amountText(figure.amount)
    case 'date':
      return figure.date
    case 'rate':
      return String(shareOfPercent(figure.basisPoints))
    case 'count':
      return String(figure.count)
  }
}

export const YEAR_END_CODEC: RecordCodec<YearEndLine, CompanyBookProblem> = withIdField(
  YEAR_END_RECORDS,
  (fields) => [
    [fields.year, fields.statement, fields.line]
      .map(textOf)
      .filter((text) => text !== '')
      .join(' '),
  ],
  yearEndLineOf,
  (line) =>
    filledFields({
      year: String(line.year),
      statement: line.statement,
      line: line.line,
      label: line.label,
      amount: figureText(line.figure),
      categories: line.categories.join(', '),
      aop: line.aop,
      source: line.source,
      note: line.note,
    }),
)

function figureOf(field: StoredField | undefined, kind: YearEndFigureKind): YearEndFigure {
  if (field === undefined) refuse(packProblem({ kind: 'no-amount' }))
  switch (kind) {
    case 'money': {
      const amount = field.money ?? refuse(packProblem({ kind: 'amount-not-a-number', text: field.text }))
      return { kind, amount }
    }
    case 'date': {
      const date = field.date ?? refuse(packProblem({ kind: 'amount-not-a-date', text: field.text }))
      return { kind, date }
    }
    case 'rate': {
      const rate = field.number
      if (rate === null || rate < 0) refuse(packProblem({ kind: 'amount-not-a-rate', text: field.text }))
      if (rate > 1) refuse(packProblem({ kind: 'rate-above-one', rate }))
      return { kind, basisPoints: percentFromFraction(rate) }
    }
    case 'count': {
      const count = wholeNumberOf(field)
      if (count === null || count < 0) refuse(packProblem({ kind: 'amount-not-whole', text: field.text }))
      return { kind, count }
    }
  }
}

/**
 * The accountant's figures, one record per year, statement and line. A key on more than one record
 * leaves out every record of it. A category a konto line names that the categories tab lacks is
 * reported and kept. Where the figures of a year do not add up, as income less expenses against
 * profit before tax or assets against equity and liabilities, the total's record is reported and
 * every line kept, since the package itself can be wrong.
 */
export function readYearEnd(read: RecordsRead<YearEndLine, CompanyBookProblem>, categorySlugs: ReadonlySet<string>): Reading<YearEndLine, CompanyBookProblem> {
  const lines = yearEndLines(read, categorySlugs)
  return { facts: lines.kept.map((stored) => stored.record), problems: [...lines.problems, ...tieProblems(lines.kept)] }
}

/** The lines and what is wrong with each on its own, without the checks of the totals, which a package being typed in fails until its last line. */
export function readYearEndLines(read: RecordsRead<YearEndLine, CompanyBookProblem>, categorySlugs: ReadonlySet<string>): Reading<YearEndLine, CompanyBookProblem> {
  const lines = yearEndLines(read, categorySlugs)
  return { facts: lines.kept.map((stored) => stored.record), problems: lines.problems }
}

function yearEndLines(
  read: RecordsRead<YearEndLine, CompanyBookProblem>,
  categorySlugs: ReadonlySet<string>,
): { readonly kept: readonly ReadRecord<YearEndLine>[]; readonly problems: readonly RecordProblem<CompanyBookProblem>[] } {
  const sharesId = idSharing(read)
  const problems: RecordProblem<CompanyBookProblem>[] = [...refusedProblems(read), ...read.records.filter(sharesId).map((stored) => problemOf(stored, SHARED_ID_REASON))]
  const unshared = read.records.filter((stored) => !sharesId(stored))
  const keyOf = (line: YearEndLine): string => `${line.year} ${line.statement} ${line.line}`
  const twice = sharedKeys(
    unshared.map((stored) => stored.record),
    keyOf,
  )
  const kept: ReadRecord<YearEndLine>[] = []
  for (const stored of unshared) {
    const line = stored.record
    if (twice.has(keyOf(line))) {
      problems.push(problemOf(stored, packProblem({ kind: 'key-listed-twice', key: keyOf(line) })))
      continue
    }
    if (line.statement !== 'konto' && stored.fields.categories !== undefined) {
      problems.push(problemOf(stored, packProblem({ kind: 'categories-on-konto-only' })))
    }
    const unknown = line.categories.filter((category) => !categorySlugs.has(category))
    if (unknown.length > 0) {
      problems.push(problemOf(stored, packProblem({ kind: 'not-on-categories-tab', categories: unknown })))
    }
    kept.push(stored)
  }
  return { kept, problems }
}

/** The checks the package's own figures should pass, as warnings on the total's record. */
function tieProblems(kept: readonly ReadRecord<YearEndLine>[]): RecordProblem<CompanyBookProblem>[] {
  const problems: RecordProblem<CompanyBookProblem>[] = []
  const lines = kept.map((stored) => stored.record)
  for (const year of [...new Set(lines.map((line) => line.year))]) {
    const ofYear = lines.filter((line) => line.year === year)
    const side = (tie: NonNullable<YearEndLineDefinition['tie']>): Money[] =>
      ofYear.flatMap((line) => (line.figure.kind === 'money' && yearEndLineDefinition(line.statement, line.line)?.tie === tie ? [line.figure.amount] : []))
    const check = (statement: YearEndLine['statement'], totalLine: string, parts: readonly Money[], partsOf: YearEndTieParts): void => {
      const total = ofYear.find((line) => line.statement === statement && line.line === totalLine)
      if (total?.figure.kind !== 'money' || parts.length === 0) return
      const computed = sumMoney(parts)
      const stated = total.figure.amount
      if (computed !== stated) {
        const apart = absMoney(subtractMoney(computed, stated))
        problems.push(
          problemOf(
            kept.find((stored) => stored.record === total)!,
            packProblem({ kind: 'tie', year, parts: partsOf, computed, line: totalLine, stated, apart }),
          ),
        )
      }
    }
    const expenses = side('expense')
    check('pl', 'profit-before-tax', [...side('income'), ...expenses.map(negateMoney)], 'income-less-expenses')
    check('balance', 'total-assets', side('asset'), 'asset-lines')
    check('balance', 'total-assets', side('equity-or-liability'), 'equity-and-liabilities')
  }
  return problems
}
