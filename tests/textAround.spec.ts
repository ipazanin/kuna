import { describe, expect, it } from 'vitest'

import { textAround } from '../src/shared/text/textAround'

describe('textAround', () => {
  it('gives the words before and after the part a sentence names', () => {
    expect(textAround((account) => `The ledger has no rows of ${account} yet.`)).toEqual({ before: 'The ledger has no rows of ', after: ' yet.' })
  })

  it('gives an empty side when the part opens or closes the sentence', () => {
    expect(textAround((account) => `${account}, 3 rows`)).toEqual({ before: '', after: ', 3 rows' })
    expect(textAround((account) => `Saldo računa „${account}”`)).toEqual({ before: 'Saldo računa „', after: '”' })
  })

  it('keeps the whole sentence before when it leaves the part out', () => {
    expect(textAround(() => 'No account here')).toEqual({ before: 'No account here', after: '' })
  })
})
