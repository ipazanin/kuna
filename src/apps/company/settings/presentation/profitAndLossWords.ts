import { listInWords } from '../../../../shared/text/listInWords'
import type { ProfitAndLossLine } from '../../workbook/domain/bucketTotals'
import { bucketLabel } from '../../workbook/presentation/bucketWords'
import { BUCKET_LINES, shownBucketLines } from '../domain/profitAndLossLabels'
import type { Settings } from '../domain/settings'
import { words } from '../domain/words'

/** A profit and loss line by its name on screen: a bucket's line by the bucket's label, the others by Kuna's name for them. */
export function lineLabel(settings: Settings, line: ProfitAndLossLine): string {
  const single = BUCKET_LINES.find((candidate) => candidate.line === line)
  if (single !== undefined) return bucketLabel(settings, single.bucket)
  return words.lines[line as keyof typeof words.lines]
}

/** "operating cost, taxes and owner pay", for running text about what the costs are. */
export function costLabelsInSentence(settings: Settings): string {
  const labels = shownBucketLines(settings)
    .filter((entry) => entry.line !== 'income')
    .map((entry) => inSentence(bucketLabel(settings, entry.bucket)))
  return listInWords(labels)
}

/** A label inside a sentence: "Operating cost" becomes "operating cost", while "VAT" stays "VAT". */
export function inSentence(label: string): string {
  const [first = '', second = ''] = label
  return second !== '' && second === second.toUpperCase() && second !== second.toLowerCase() ? label : first.toLowerCase() + label.slice(1)
}
