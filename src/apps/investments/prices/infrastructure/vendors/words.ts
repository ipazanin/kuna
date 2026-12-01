import { language } from '../../../../../shared/text/language'
import type { Translation } from '../../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence. The app is Ulaganja.

export const en = {
  twelveData: { name: 'Twelve Data', covers: 'US shares and ETFs' },
  finnhub: { name: 'Finnhub', covers: 'Company profiles of US shares' },
  alphaVantage: { name: 'Alpha Vantage', covers: 'Xetra, Amsterdam, London and other European listings' },
  coinbase: { name: 'Coinbase Exchange', covers: 'Crypto in euros' },
  ecb: { name: 'European Central Bank', covers: 'Euro exchange rates' },
}

export const hr: Translation<typeof en> = {
  twelveData: { name: 'Twelve Data', covers: 'Američke dionice i ETF-ovi' },
  finnhub: { name: 'Finnhub', covers: 'Profili američkih dionica' },
  alphaVantage: { name: 'Alpha Vantage', covers: 'Xetra, Amsterdam, London i druge europske burze' },
  coinbase: { name: 'Coinbase Exchange', covers: 'Kriptovalute u eurima' },
  ecb: { name: 'Europska središnja banka', covers: 'Tečajevi eura' },
}

export const words = language === 'hr' ? hr : en
