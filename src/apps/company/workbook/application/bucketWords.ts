import { language } from '../../../../shared/text/language'
import type { Settings } from '../../settings/domain/settings'
import type { DefinedBucket } from '../domain/bucket'
import { CROATIAN_BUCKET_NAMES, ENGLISH_BUCKET_NAMES } from '../domain/bucketNames'

/** What a bucket is called on screen: the file's label, or Kuna's name for it in the language on screen. */
export function bucketLabel(settings: Pick<Settings, 'bucketLabels'>, bucket: DefinedBucket): string {
  return settings.bucketLabels[bucket] ?? (language === 'hr' ? CROATIAN_BUCKET_NAMES : ENGLISH_BUCKET_NAMES)[bucket]
}

/** What every bucket is called on screen. */
export function bucketLabelsOf(settings: Pick<Settings, 'bucketLabels'>): Readonly<Record<DefinedBucket, string>> {
  const labelOf = (bucket: DefinedBucket) => bucketLabel(settings, bucket)
  return {
    income: labelOf('income'),
    operating: labelOf('operating'),
    taxes: labelOf('taxes'),
    'owner-pay': labelOf('owner-pay'),
    financing: labelOf('financing'),
    neutral: labelOf('neutral'),
  }
}
