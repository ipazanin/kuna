import { language } from '../../../../shared/text/language'
import type { Translation } from '../../../../shared/text/translation'

export const en = {
  kinds: { borrowed: 'Borrowed', 'borrowed-in-kind': 'Borrowed in kind', repaid: 'Repaid', 'repaid-in-kind': 'Repaid in kind', forgiven: 'Forgiven' },
  changeKinds: { 'extra-payment': 'Extra payment', 'regular-extra-payment': 'Regular extra payment', 'rate-change': 'Rate change', move: 'Move to another bank', 'term-change': 'Term change' },
}

export const hr: Translation<typeof en> = {
  kinds: { borrowed: 'Posuđeno', 'borrowed-in-kind': 'Posuđeno u naravi', repaid: 'Vraćeno', 'repaid-in-kind': 'Vraćeno u naravi', forgiven: 'Oprošteno' },
  changeKinds: {
    'extra-payment': 'Prijevremena otplata',
    'regular-extra-payment': 'Redovita prijevremena otplata',
    'rate-change': 'Promjena kamatne stope',
    move: 'Prelazak u drugu banku',
    'term-change': 'Promjena roka',
  },
}

export const words = language === 'hr' ? hr : en
