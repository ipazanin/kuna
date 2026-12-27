import { language } from '../../../../../../shared/text/language'
import type { Translation } from '../../../../../../shared/text/translation'

// Corporate income tax is porez na dobit.

export const en = {
  route: {
    corporateTax: (rate: string) => `Corporate tax at ${rate}`,
    afterCorporateTax: 'Profit after corporate tax',
    dividendTax: (rate: string) => `Dividend tax at ${rate}`,
    net: 'A dividend, after corporate and dividend tax',
  },
}

export const hr: Translation<typeof en> = {
  route: {
    corporateTax: (rate) => `Porez na dobit po stopi ${rate}`,
    afterCorporateTax: 'Dobit nakon poreza na dobit',
    dividendTax: (rate) => `Porez na dividendu po stopi ${rate}`,
    net: 'Dividenda, nakon poreza na dobit i poreza na dividendu',
  },
}

export const words = language === 'hr' ? hr : en
