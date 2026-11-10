import { type ShipmentRevenue } from '../data/schema'

/** Editable fields of a ShpRevenueDetails row. */
export type ShipmentFormValues = Pick<
  ShipmentRevenue,
  | 'awb'
  | 'startStn'
  | 'endStn'
  | 'customerName'
  | 'billingRemarks'
  | 'qty'
  | 'grossWgt'
  | 'chargeableWgt'
  | 'currencyId'
  | 'rate'
  | 'fsc'
  | 'awbFee'
  | 'dgFee'
  | 'otherFee'
  | 'priority'
  | 'amount'
>

export const emptyShipment = (
  startStn: string,
  endStn: string
): ShipmentFormValues => ({
  awb: '',
  startStn,
  endStn,
  customerName: '',
  billingRemarks: '',
  qty: 0,
  grossWgt: 0,
  chargeableWgt: 0,
  currencyId: 1,
  rate: 0,
  fsc: 0,
  awbFee: 0,
  dgFee: 0,
  otherFee: 0,
  priority: 0,
  amount: 0,
})
