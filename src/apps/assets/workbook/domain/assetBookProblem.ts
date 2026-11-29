import type { CivilDate } from '../../../../shared/calendar/civilDate'
import type { BookFault } from '../../../../shared/storage/domain/storedFields'

/** Why the Assets file's reading leaves a record out or doubts it. An asset is named by its name as the file stores it. */
export type AssetBookProblem =
  | { readonly kind: 'price-without-bought' }
  | { readonly kind: 'region-not-home' }
  | { readonly kind: 'registration-not-car' }
  | { readonly kind: 'not-a-loan'; readonly loan: string }
  | { readonly kind: 'loan-shared' }
  | { readonly kind: 'value-below-zero' }
  | { readonly kind: 'no-asset' }
  | { readonly kind: 'valuation-before-bought'; readonly date: CivilDate; readonly asset: string; readonly bought: CivilDate }
  | { readonly kind: 'valuation-shares-day'; readonly asset: string; readonly date: CivilDate }
  | { readonly kind: 'share-before-bought'; readonly from: CivilDate; readonly asset: string; readonly bought: CivilDate }
  | { readonly kind: 'share-changes-same-day'; readonly asset: string; readonly from: CivilDate }
  | BookFault
