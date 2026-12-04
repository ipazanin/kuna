import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

// Croatian addresses the reader as vi, written lowercase inside a sentence.

export const en = {
  eksDiffers: (estimated: string, printed: string) =>
    `Kuna works the EKS out at ${estimated}, and the bank printed ${printed}. Check the amount, rate, term and costs against the offer before you accept.`,
}

export const hr: Translation<typeof en> = {
  eksDiffers: (estimated, printed) => `Kuna izračunava EKS od ${estimated}, a banka je navela ${printed}. Prije prihvaćanja provjerite iznos, stopu, rok i troškove prema ponudi.`,
}

export const words = language === 'hr' ? hr : en
