import { language } from '../../../../../shared/text/language'
import type { Translation } from '../../../../../shared/text/translation'
import type { Transport, TripCostKind, TripCostPayer } from '../domain/trips/trip'

export const en = {
  costKinds: { ticket: 'Ticket', lodging: 'Lodging', fuel: 'Fuel', toll: 'Toll', parking: 'Parking', other: 'Other cost' } satisfies Readonly<Record<TripCostKind, string>>,
  transports: {
    'private-car': 'Private car',
    'company-car': 'Company car',
    plane: 'Plane',
    train: 'Train',
    bus: 'Bus',
    other: 'Other',
  } satisfies Readonly<Record<Transport, string>>,
  payers: { traveller: 'The traveller', company: 'The company' } satisfies Readonly<Record<TripCostPayer, string>>,
}

export const hr: Translation<typeof en> = {
  costKinds: { ticket: 'Karta', lodging: 'Smještaj', fuel: 'Gorivo', toll: 'Cestarina', parking: 'Parkiranje', other: 'Ostali trošak' },
  transports: {
    'private-car': 'Privatni automobil',
    'company-car': 'Službeni automobil',
    plane: 'Zrakoplov',
    train: 'Vlak',
    bus: 'Autobus',
    other: 'Drugo',
  },
  payers: { traveller: 'Putnik', company: 'Društvo' },
}

export const words = language === 'hr' ? hr : en
