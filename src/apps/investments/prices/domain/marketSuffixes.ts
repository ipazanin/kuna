import { decimalOfText, decimalText, scaledDecimal } from '../../../../shared/money/decimal'

/** A market outside the US with the suffix each source writes after a symbol listed there, such as `VWCE.DE` on Yahoo and `VWCE.DEX` on Alpha Vantage. */
export interface MarketSuffixes {
  /** The market identifier code an instrument's exchange holds. */
  readonly mic: string
  /** The suffix of the Yahoo symbols the investments workbook names its instruments by. */
  readonly yahoo: string
  readonly alphaVantage: string
  /**
   * The currency whose listings on the market Alpha Vantage quotes in hundredths, and the code its search names them by,
   * such as pounds in pence under GBX on London. A listing there in another currency is quoted in that currency's units.
   */
  readonly alphaVantageHundredths: { readonly currency: string; readonly searchCode: string } | null
}

/** The markets whose listings the import proposes Alpha Vantage prices for, and whose code an Alpha Vantage search gives by suffix. */
export const MARKET_SUFFIXES: readonly MarketSuffixes[] = [
  { mic: 'XETR', yahoo: 'DE', alphaVantage: 'DEX', alphaVantageHundredths: null },
  { mic: 'XAMS', yahoo: 'AS', alphaVantage: 'AMS', alphaVantageHundredths: null },
  { mic: 'XLON', yahoo: 'L', alphaVantage: 'LON', alphaVantageHundredths: { currency: 'GBP', searchCode: 'GBX' } },
]

/** A symbol split at its first dot into the symbol and its suffix, both upper case, the suffix empty where there is none. */
export function symbolParts(symbol: string): { readonly base: string; readonly suffix: string } {
  const [base = '', suffix = ''] = symbol.toUpperCase().split('.')
  return { base, suffix }
}

/** The market a source's suffix names, or null where the table has none. */
export function marketOfSuffix(source: 'yahoo' | 'alphaVantage', suffix: string): MarketSuffixes | null {
  return MARKET_SUFFIXES.find((market) => market[source] === suffix.toUpperCase()) ?? null
}

/** The symbol Alpha Vantage writes for a listing on the market. */
export function alphaVantageSymbol(base: string, market: MarketSuffixes): string {
  return `${base}.${market.alphaVantage}`
}

function hundredthsOf(symbol: string): MarketSuffixes['alphaVantageHundredths'] {
  return marketOfSuffix('alphaVantage', symbolParts(symbol).suffix)?.alphaVantageHundredths ?? null
}

/**
 * A close or quote Alpha Vantage sent for a listing, in units of the currency the listing is priced in, such as 4.2
 * pounds for the 420 pence it sends for a London share traded in pounds. Any other close is kept as sent.
 */
export function alphaVantagePriceIn(symbol: string, currency: string, price: string): string {
  const pence = hundredthsOf(symbol)
  const sent = decimalOfText(price)
  return pence === null || pence.currency !== currency || sent === null ? price : decimalText(scaledDecimal(sent, 1n, 100n))
}

/** The currency of a listing an Alpha Vantage search found, with the code it gives hundredths under read as the currency they are hundredths of. */
export function alphaVantageListingCurrency(symbol: string, currency: string | null): string | null {
  const pence = hundredthsOf(symbol)
  return pence !== null && currency?.toUpperCase() === pence.searchCode ? pence.currency : currency
}
