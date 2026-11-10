import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { currencyName } from '../data/constants'
import { type ShipmentRevenue } from '../data/schema'

/** Legacy "Export" button: BS_{date}_{flt}.csv. Commas in values become ";". */
export function exportShipmentCsv(
  flight: FlightSegment,
  rows: ShipmentRevenue[]
) {
  const clean = (v: string | number) =>
    String(v).replace(/,/g, ';').replace(/\r?\n/g, ' ')
  const header = [
    'FltDate',
    'FltNbr',
    'StartStn',
    'EndStn',
    'CustomerName',
    'AWBNbr',
    'Qty',
    'G_Wt',
    'C_Wt',
    'Rates',
    'FSC',
    'DG',
    'AWB',
    'PRIORTY',
    'Others',
    'Amount',
    'Currency',
    'AmountinUSD',
    'Remarks',
  ]
  const lines = rows.map((r) => {
    const cur = currencyName(r.currencyId)
    // legacy prefixed every money cell with "$"; use the row's real currency
    const money = (n: number) => `${cur} ${n.toFixed(2)}`
    return [
      r.fltDate,
      r.fltNbr,
      r.startStn,
      r.endStn,
      r.customerName,
      r.awb,
      r.qty,
      r.grossWgt,
      r.chargeableWgt,
      money(r.rate),
      money(r.fsc),
      money(r.dgFee),
      money(r.awbFee),
      money(r.priority),
      money(r.otherFee),
      money(r.amount),
      cur,
      // no FX conversion yet: only USD rows have a USD amount
      cur === 'USD' ? r.amount.toFixed(2) : '',
      r.billingRemarks,
    ]
      .map(clean)
      .join(',')
  })
  const csv = [header.join(','), ...lines].join('\r\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `BS_${flight.startDate}_${flight.fltNbr.replace(/\s+/g, '')}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
