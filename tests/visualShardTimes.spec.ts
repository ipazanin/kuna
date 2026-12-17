import { describe, expect, it } from 'vitest'

import { secondsByName } from '../scripts/visual-shard-times.mjs'

const LOG = [
  'visual check --shard 1/15\tCheck\t2026-12-15T13:33:31.3573233Z > kuna@0.0.0 check:visual',
  'visual check --shard 1/15\tCheck\t2026-12-15T13:33:41.1125934Z phone home dark                     360px  scroll=360 client=360  errors=0  foreign=0  icons=17  took=1.9s',
  'visual check --shard 1/15\tCheck\t2026-12-15T13:34:41.1125934Z small-tablet home light             640px  scroll=640 client=640  errors=0  foreign=0  icons=17  took=2.4s',
  'visual check --shard 1/15\tCheck\t2026-12-15T14:18:41.9929438Z desktop browser cut-sidebar light            1440px  errors=0  foreign=0  took=3.0s',
  'visual check --shard 1/15\tCheck\t2026-12-15T14:18:45.7509797Z desktop browser set-up-chat-home-investments light 1440px  errors=0  foreign=0  took=12.5s',
  'visual check --shard 1/15\tCheck\t2026-12-15T14:18:50.4355506Z desktop browser app-menu light               1440px  errors=0  foreign=0',
].join('\n')

describe('the visual shard times', () => {
  it('adds up the seconds of each screen and flow over its lines, and skips a line without a time', () => {
    expect(secondsByName(LOG)).toEqual({ home: expect.closeTo(4.3), 'cut-sidebar': 3, 'set-up-chat-home-investments': 12.5 })
  })
})
