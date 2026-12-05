import { companyBooksTouchSteps, companyDrillTouchSteps, companyEditTouchSteps, companyRecordTouchSteps, companyScreenTouchSteps, newerFileTouchSteps } from './companyTouchSteps.mjs'
import { flowTableTouchSteps } from './flowTouchSteps.mjs'
import { investmentsTouchSteps } from './investmentsTouchSteps.mjs'
import { loansTouchSteps } from './loansTouchSteps.mjs'
import { googleReturnTouchSteps, openFileTouchSteps, shellOpeningTouchSteps, themeAndLanguageTouchSteps } from './shellTouchSteps.mjs'

/** The phone widths the touch check runs at, each as one session of every step. */
export const TOUCH_WIDTHS = [360, 430]

/** Steps that carry on from the page an earlier step left, so a run limited to one of them runs that one too. */
export const CARRIES_ON_FROM = { 'top-bar': 'overview', drawer: 'overview', 'drawer-footer': 'overview' }

/**
 * Every touch step in the order it runs. The steps share one page, and a later step may count on the page, the books or the device storage an
 * earlier one left, so a step moves only with the steps around it in mind. `touch` holds the page, the width, `shoot`, the shot index, the
 * browser context, the base address and the sample files. Building the list runs no step, so a list built without a page names the steps
 * before any width runs.
 */
export function touchSteps(touch) {
  return [
    ...shellOpeningTouchSteps(touch),
    ...companyDrillTouchSteps(touch),
    ...companyRecordTouchSteps(touch),
    ...companyBooksTouchSteps(touch),
    ...companyScreenTouchSteps(touch),
    ...themeAndLanguageTouchSteps(touch),
    ...companyEditTouchSteps(touch),
    ...googleReturnTouchSteps(touch),
    ...loansTouchSteps(touch),
    ...investmentsTouchSteps(touch),
    ...openFileTouchSteps(touch),
    ...flowTableTouchSteps(touch),
    ...newerFileTouchSteps(touch),
  ]
}
