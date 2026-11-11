import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { formatAwb } from '../data/awb'
import { fmt } from '../data/calc'
import { bookingStatuses, groupById } from '../data/constants'
import { type Booking } from '../data/schema'

type PrintSlipProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  flight: FlightSegment
  bookings: Booking[]
}

const esc = (s: string | number) =>
  String(s).replace(
    /[&<>"]/g,
    (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`
  )

/** One row per AWB; the customer is repeated on every row (Jan-19 request). */
function rowsOf(bookings: Booking[]) {
  return bookings.flatMap((b) =>
    (b.awbNbrs.length ? b.awbNbrs : ['']).map((awb) => ({ b, awb }))
  )
}

/** Booking Slip (legacy WebForm1.aspx) — preview + browser print. */
export function PrintSlip({
  open,
  onOpenChange,
  flight,
  bookings,
}: PrintSlipProps) {
  const rows = rowsOf(bookings)
  const totalWgt = bookings.reduce((s, b) => s + b.weight, 0)
  const totalPag = bookings.reduce((s, b) => s + b.estPag, 0)

  const print = () => {
    const html = `<!doctype html><html><head><title>Booking Slip ${esc(flight.fltNbr)} ${esc(flight.startDate)}</title>
<style>body{font-family:Arial,sans-serif;font-size:12px;margin:24px}h2{margin:0 0 4px}table{border-collapse:collapse;width:100%;margin-top:12px}th,td{border:1px solid #444;padding:4px;text-align:left}th{background:#d9d9d9;color:#000;font-weight:bold}tbody tr:nth-child(even){background:#f2f2f2}</style>
</head><body><h2>BOOKING SLIP</h2>
<div>Flight <b>${esc(flight.fltNbr)}</b> &nbsp; Date <b>${esc(flight.startDate)}</b> &nbsp; ${esc(flight.stnStart)} ${esc(flight.timeStart)} → ${esc(flight.stnEnd)} ${esc(flight.timeEnd)} &nbsp; Tail ${esc(flight.tailNbr)}</div>
<table><thead><tr><th>#</th><th>Customer</th><th>AWB</th><th>Item</th><th>Route</th><th>Pcs</th><th>Wgt (kg)</th><th>Vol (cbm)</th><th>PAG</th><th>Group</th><th>Status</th></tr></thead><tbody>
${rows
  .map(
    ({ b, awb }, i) =>
      `<tr><td>${i + 1}</td><td>${esc(b.customerName)}</td><td>${esc(formatAwb(awb))}</td><td>${esc(b.itemDetails)}</td><td>${esc([b.startStn, b.viaStn, b.endStn].filter(Boolean).join('-'))}</td><td>${b.qty}</td><td>${fmt(b.weight)}</td><td>${fmt(b.volume)}</td><td>${b.estPag}</td><td>${esc(groupById(b.bookingGroup)?.name ?? '')}</td><td>${esc(bookingStatuses.find((s) => s.id === b.statusId)?.name ?? '')}</td></tr>`
  )
  .join('')}
</tbody><tfoot><tr><th colspan="6">Total</th><th>${fmt(totalWgt)}</th><th></th><th>${fmt(totalPag)}</th><th colspan="2"></th></tr></tfoot></table>
<script>window.onload=function(){window.print()}</script></body></html>`
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(html)
    w.document.close()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-4xl'>
        <DialogHeader>
          <DialogTitle>Booking Slip</DialogTitle>
          <DialogDescription>
            {flight.fltNbr} · {flight.startDate} · {flight.stnStart}{' '}
            {flight.timeStart} → {flight.stnEnd} {flight.timeEnd} ·{' '}
            {flight.tailNbr}
          </DialogDescription>
        </DialogHeader>
        <div className='max-h-[60vh] overflow-auto rounded-md border'>
          <Table className='text-xs'>
            <TableHeader>
              <TableRow>
                <TableHead>#</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>AWB</TableHead>
                <TableHead>Item</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Pcs</TableHead>
                <TableHead>Wgt (kg)</TableHead>
                <TableHead>PAG</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className='text-center text-muted-foreground'
                  >
                    No bookings.
                  </TableCell>
                </TableRow>
              )}
              {rows.map(({ b, awb }, i) => (
                <TableRow key={`${b.id}-${awb}`}>
                  <TableCell>{i + 1}</TableCell>
                  <TableCell>{b.customerName}</TableCell>
                  <TableCell className='font-mono'>{formatAwb(awb)}</TableCell>
                  <TableCell>{b.itemDetails}</TableCell>
                  <TableCell>
                    {[b.startStn, b.viaStn, b.endStn].filter(Boolean).join('-')}
                  </TableCell>
                  <TableCell>{b.qty}</TableCell>
                  <TableCell>{fmt(b.weight)}</TableCell>
                  <TableCell>{b.estPag}</TableCell>
                  <TableCell>
                    {bookingStatuses.find((s) => s.id === b.statusId)?.name}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <DialogFooter>
          <Button variant='info' onClick={print}>
            <Printer /> Print
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
