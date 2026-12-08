import { ref, watch } from 'vue'
import type { Ref } from 'vue'

import { BUCKETS } from '../../workbook/domain/bucket'
import type { DefinedBucket } from '../../workbook/domain/bucket'
import { bucketLabel, bucketLabelsOf } from '../../workbook/presentation/bucketWords'
import { typedBucketLabel } from '../domain/settings'
import type { Settings } from '../domain/settings'

/**
 * The bucket labels as typed, beside a settings draft that holds each label as the file stores it. Typing Kuna's own name for a bucket
 * stores no label but keeps the text, so typing on past it does not turn the field into the name in the language on screen.
 */
export function useBucketLabelTexts(draft: Ref<Settings>): {
  readonly texts: Ref<Readonly<Record<DefinedBucket, string>>>
  readonly updateLabel: (bucket: DefinedBucket, text: string) => void
} {
  const texts = ref(bucketLabelsOf(draft.value))

  const labelOfText = (bucket: DefinedBucket, text: string) => (typedBucketLabel(bucket, text) === null ? null : text)

  watch(
    () => draft.value.bucketLabels,
    (labels) => {
      for (const bucket of BUCKETS) {
        if (labelOfText(bucket, texts.value[bucket]) !== labels[bucket]) {
          texts.value = { ...texts.value, [bucket]: bucketLabel(draft.value, bucket) }
        }
      }
    },
  )

  function updateLabel(bucket: DefinedBucket, text: string): void {
    texts.value = { ...texts.value, [bucket]: text }
    draft.value = { ...draft.value, bucketLabels: { ...draft.value.bucketLabels, [bucket]: labelOfText(bucket, text) } }
  }

  return { texts, updateLabel }
}
