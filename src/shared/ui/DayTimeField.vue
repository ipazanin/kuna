<script setup lang="ts">
import { computed, inject, shallowRef, useId, watch } from 'vue'
import { Time } from '@internationalized/date'
import UInputTime from '@nuxt/ui/components/InputTime.vue'
import { formFieldInjectionKey } from '@nuxt/ui/composables/useFormField'

import { intlLocale } from '../text/language'
import DayField from './DayField.vue'
import { words } from './words'

/**
 * A day and a time on a 24-hour clock, the day typed or picked as in a DayField and the time typed as hours and minutes, both
 * in the language on screen whatever the browser's. Its value is `YYYY-MM-DD HH:MM`, blank while both parts are blank, and
 * the one part typed while the other is still blank, which no moment reads, so the caller shows its error.
 */
const props = defineProps<{ modelValue: string }>()

const emit = defineEmits<{ 'update:modelValue': [moment: string] }>()

const MOMENT_PARTS = /^(\d{4}-\d{2}-\d{2})? ?(?:(\d{1,2}):(\d{2}))?$/

function partsOf(moment: string): { day: string; time: Time | undefined } {
  const match = MOMENT_PARTS.exec(moment.trim())
  if (match === null) return { day: '', time: undefined }
  const [, day = '', hours, minutes] = match
  return { day, time: hours === undefined || Number(hours) > 23 || Number(minutes) > 59 ? undefined : new Time(Number(hours), Number(minutes)) }
}

function timeText(time: Time | undefined): string {
  return time === undefined ? '' : time.toString().slice(0, 5)
}

function momentOf(day: string, time: Time | undefined): string {
  return [day, timeText(time)].filter((part) => part !== '').join(' ')
}

/** The parts the field shows, which take the caller's value only when it differs, so a value handed back never restarts the typing. */
const day = shallowRef('')
const time = shallowRef<Time | undefined>()
function takeValue(): void {
  if (props.modelValue === momentOf(day.value, time.value)) return
  const parts = partsOf(props.modelValue)
  day.value = parts.day
  time.value = parts.time
}
watch(() => props.modelValue, takeValue, { immediate: true })

function typeDay(typed: string): void {
  day.value = typed
  emit('update:modelValue', momentOf(day.value, time.value))
}

/** The field also speaks of a time with a date, which a field of one time never holds. */
function typeTime(typed: unknown): void {
  time.value = typed instanceof Time ? typed : undefined
  emit('update:modelValue', momentOf(day.value, time.value))
}

const timeId = useId()
/** The field's label names the time part too, so a screen reader hears which time it is, such as Left at, Time. */
const formField = inject(formFieldInjectionKey, undefined)
const timeLabelledBy = computed(() => {
  const labelId = formField?.value?.labelId
  return labelId === undefined ? undefined : `${labelId} ${timeId}`
})
/** The hours start where a text field's text does and each part is as wide as its digits, as the day's parts are. */
const TIME_LOOK = { base: 'min-w-max ps-2', segment: 'px-0.5 tabular-nums not-data-[segment=literal]:w-auto' }
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <DayField :model-value="day" class="grow basis-52" @update:model-value="typeDay" />
    <UInputTime :id="timeId" :model-value="time" :hour-cycle="24" :locale="intlLocale" :aria-label="words.time" :aria-labelledby="timeLabelledBy" :ui="TIME_LOOK" @update:model-value="typeTime" />
  </div>
</template>
