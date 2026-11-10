import { type AllotmentQty } from '../../data/schema'

/** Allotment input / icon colors used by the legacy Allotments grid. */
export const allotmentColumns: {
  code: keyof AllotmentQty
  name: string
  color: string
}[] = [
  { code: 'AAE', name: 'AA Express', color: '#FF99FF' },
  { code: 'AAC', name: 'AA Cargo', color: '#FF5779' },
  { code: 'MYI', name: 'MYIndo', color: '#FFFF00' },
  { code: 'MYJ', name: 'MYJet', color: '#ED7D31' },
]
