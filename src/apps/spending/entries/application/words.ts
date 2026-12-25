import { en as partsEn, hr as partsHr } from '../../../../shared/money/partsOfWholeWords'
import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'
import type { SplitRefusal } from '../domain/entrySplit'
import type { FeeWords } from '../domain/transfer'

// Croatian addresses the reader as vi, written lowercase inside a sentence. A transfer is prijenos.

export const en = {
  transferFee: { description: 'Fee on a transfer' } satisfies FeeWords,
  notPaidForYou: 'Only money out you typed, with no receipt and no link and not a transfer, can be what someone else paid for you.',
  split: {
    /** Why a split cannot go, for the person on the screen and, in English, for the chat's model. */
    refusals: {
      ...partsEn,
      'transfer-leg': 'A move between your accounts stays whole.',
      receipt: 'A receipt split this entry, so its lines follow the receipt.',
      'too-few': 'A split has at least two parts.',
      'unknown-category': 'Pick a category',
      'group-with-children': 'Pick a category inside the group',
      'between-accounts': 'A part never goes under Between my accounts.',
      'linked-member': 'A part linked to a record in another app counts there, so it joins no shared cost. Unlink it first.',
    } satisfies Record<SplitRefusal, string>,
  },
}

export const hr: Translation<typeof en> = {
  transferFee: { description: 'Naknada za prijenos' },
  notPaidForYou: 'Samo isplata koju ste upisali, bez fiskalnog računa i veze i koja nije prijenos, može biti ono što je netko drugi platio za vas.',
  split: {
    refusals: {
      ...partsHr,
      'transfer-leg': 'Prijenos između vaših računa ostaje cijeli.',
      receipt: 'Fiskalni račun podijelio je ovaj unos, pa njegove stavke slijede račun.',
      'too-few': 'Podjela ima barem dva dijela.',
      'unknown-category': 'Odaberi kategoriju',
      'group-with-children': 'Odaberi kategoriju unutar skupine',
      'between-accounts': 'Dio nikad ne ide pod Između mojih računa.',
      'linked-member': 'Dio povezan sa zapisom u drugoj aplikaciji broji se tamo, pa ne ide u zajednički trošak. Prvo ga odvežite.',
    },
  },
}

export const words = language === 'hr' ? hr : en
