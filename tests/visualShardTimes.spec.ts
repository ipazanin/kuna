import { describe, expect, it } from 'vitest'

import { assetsVisualFlows } from '../scripts/support/assetsVisualFlows.mjs'
import { companyVisualFlows } from '../scripts/support/companyVisualFlows.mjs'
import { investmentsVisualFlows } from '../scripts/support/investmentsVisualFlows.mjs'
import { loansVisualFlows } from '../scripts/support/loansVisualFlows.mjs'
import { runSelection } from '../scripts/support/runSelection.mjs'
import { shellVisualFlows } from '../scripts/support/shellVisualFlows.mjs'
import { spendingVisualFlows } from '../scripts/support/spendingVisualFlows.mjs'
import { flowViewports, runsAtTakenWidth, VIEWPORTS } from '../scripts/support/visualCommon.mjs'
import { secondsByName } from '../scripts/visual-shard-times.mjs'

const LOG = [
  'visual check --shard 1/15\tCheck\t2026-12-15T13:33:31.3573233Z > kuna@0.0.0 check:visual',
  'visual check --shard 1/15\tCheck\t2026-12-15T13:33:41.1125934Z phone home dark                     360px  scroll=360 client=360  errors=0  foreign=0  icons=17  took=1.9s',
  'visual check --shard 1/15\tCheck\t2026-12-15T13:34:41.1125934Z small-tablet home light             640px  scroll=640 client=640  errors=0  foreign=0  icons=17  took=2.4s',
  'visual check --shard 1/15\tCheck\t2026-12-15T14:18:41.9929438Z desktop browser cut-sidebar light            1440px  errors=0  foreign=0  took=3.0s',
  'visual check --shard 1/15\tCheck\t2026-12-15T14:18:45.7509797Z desktop browser set-up-chat-home-investments light 1440px  errors=0  foreign=0  took=12.5s',
  'visual check --shard 1/15\tCheck\t2026-12-15T14:18:50.4355506Z desktop browser app-menu light               1440px  errors=0  foreign=0',
].join('\n')

/** The files a flow drops on a page, which no flow reads while the list is built. */
const SAMPLES = {
  IMPORT_FILE: '',
  IMPORT_SAMPLES: {},
  SPENDING_IMPORT_SAMPLES: {},
  SPENDING_RECEIPT_SAMPLES: {},
  CHAT_ATTACHMENT_SAMPLES: {},
  WORKBOOK_SAMPLES: {},
  FLEX_REPORT_SAMPLES: {},
  CLOSES_SAMPLES: {},
}

const FLOWS: readonly { name: string; viewports?: readonly string[] }[] = [
  ...shellVisualFlows(SAMPLES),
  ...spendingVisualFlows(SAMPLES),
  ...companyVisualFlows(SAMPLES),
  ...investmentsVisualFlows(SAMPLES),
  ...loansVisualFlows(),
  ...assetsVisualFlows(),
]

describe('the visual shard times', () => {
  it('adds up the seconds of each screen and flow over its lines, and skips a line without a time', () => {
    expect(secondsByName(LOG)).toEqual({ home: expect.closeTo(4.3), 'cut-sidebar': 3, 'set-up-chat-home-investments': 12.5 })
  })

  it('leaves the flows that run only at wider screens out of a push run deal', () => {
    const pushWidths = [360, 640, 1024, 1440]
    const push = runSelection(
      VIEWPORTS.map((viewport) => viewport.width),
      ['--shard', '1/15', '--widths', pushWidths.join(',')],
    )
    const kept = FLOWS.filter((flow) => runsAtTakenWidth(flow, push.takesWidth))
    const leftOut = FLOWS.filter((flow) => !kept.includes(flow))

    expect(leftOut.map((flow) => flow.name)).toEqual(expect.arrayContaining(['chat-resize', 'shell-squeeze', 'sidebar-fit', 'sidebar-fit-croatian']))
    expect(kept.filter((flow) => !flowViewports(flow).some((viewport) => pushWidths.includes(viewport.width))).map((flow) => flow.name)).toEqual([])
  })
})
