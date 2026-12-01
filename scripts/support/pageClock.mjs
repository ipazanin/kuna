import { civilDate } from '../../src/shared/calendar/civilDate.ts'

/**
 * The day the checks run the fake build on, whatever day the machine has. The checks open their pages on it and make their
 * sample files for it, so a screen reads the same on every run.
 */
export const SAMPLE_DAY = civilDate(2026, 11, 30)

/** Where a check's page clock starts: 09:00 UTC on the sample day, the same day in Zagreb. */
export const SAMPLE_INSTANT = `${SAMPLE_DAY}T09:00:00.000Z`

/** How far the checks move a page's clock, fixed once a run so the clock runs on across reloads and tabs. */
const SAMPLE_DAY_OFFSET = Date.parse(SAMPLE_INSTANT) - Date.now()

/**
 * Moves the clock of every document the page loads from now on by `offset` milliseconds from the machine's, and it runs on
 * from there. A later move replaces an earlier one rather than adding to it.
 */
export async function shiftPageClock(page, offset) {
  await page.evaluateOnNewDocument((by) => {
    const machine = Symbol.for('kuna.machineDate')
    const MachineDate = globalThis[machine] ?? Date
    globalThis[machine] = MachineDate
    globalThis.Date = class ShiftedDate extends MachineDate {
      constructor(...parts) {
        if (parts.length === 0) super(MachineDate.now() + by)
        else super(...parts)
      }

      static now() {
        return MachineDate.now() + by
      }
    }
  }, offset)
}

/** Runs the page on the sample day. */
export async function onSampleDay(page) {
  await shiftPageClock(page, SAMPLE_DAY_OFFSET)
}
