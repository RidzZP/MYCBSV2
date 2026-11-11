import { useEffect, useMemo, useState } from 'react'
import { format, isValid } from 'date-fns'
import { getRouteApi } from '@tanstack/react-router'
import { Download, Info, Pencil, Plus, ShieldAlert, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { rowActionsGrid } from '@/components/row-actions'
import { parseSkedDate } from '@/features/flight-sked/data/flight-segments'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { CommercialPage, TableSkeleton } from '../components/commercial-page'
import { calculateShipmentAmount, fmt } from '../data/calc'
import { currencyName, groupById } from '../data/constants'
import {
  currentUser,
  formatSkedDate,
  getFlightsByDate,
  staffById,
} from '../data/mock'
import {
  type Booking,
  type ShipmentRevenue as ShipmentRow,
} from '../data/schema'
import { useCommercialStore } from '../data/store'
import { exportShipmentCsv } from './export-csv'
import { ShipmentDialog } from './shipment-dialog'
import { emptyShipment, type ShipmentFormValues } from './shipment-form'

const route = getRouteApi('/_authenticated/commercial/shipment-revenue')

const flightKey = (s: Pick<FlightSegment, 'fltNbr' | 'stnStart'>) =>
  `${s.fltNbr}|${s.stnStart}`

/** Bookings whose leg 1 or leg 2 is this flight. */
const onFlight = (b: Booking, f: FlightSegment) =>
  !b.deleted &&
  ((b.fltNbr1 === f.fltNbr && b.fltDate1 === f.startDate) ||
    (b.fltNbr2 === f.fltNbr && b.fltDate2 === f.startDate))

function fromBooking(b: Booking, f: FlightSegment, id: number): ShipmentRow {
  const r = b.rates
  const base = {
    grossWgt: b.weight,
    chargeableWgt: r.chargeableWgt,
    rate: r.rate,
    fsc: r.fsc,
    priority: r.priority,
    awbFee: r.awbFee,
    dgFee: r.dgFee,
    otherFee: r.otherFee,
  }
  return {
    id,
    bookingId: b.id,
    awb: b.awbNbrs.join('\n'),
    startStn: b.startStn,
    endStn: b.endStn,
    agentId: b.agentId,
    customerName: b.customerName,
    billingRemarks: r.chargesRemarks,
    qty: b.qty,
    currencyId: r.currencyId,
    amount: calculateShipmentAmount(base),
    bookingGroup: b.bookingGroup,
    fltNbr: f.fltNbr,
    fltDate: f.startDate,
    deleted: false,
    ...base,
  }
}

const nextId = (rows: ShipmentRow[]) =>
  rows.reduce((m, r) => Math.max(m, r.id), 0) + 1

export function ShipmentRevenue() {
  const search = route.useSearch()

  // deep link ?fltNbr=&fltDate= pre-selects the date + flight
  const [date, setDate] = useState<Date>(() => {
    const d = search.fltDate ? parseSkedDate(search.fltDate) : null
    return d && isValid(d) ? d : new Date()
  })
  const [selectedKey, setSelectedKey] = useState<string | null>(() => {
    if (!search.fltNbr || !search.fltDate) return null
    const d = parseSkedDate(search.fltDate)
    if (!isValid(d)) return null
    const f = getFlightsByDate(d).find((s) => s.fltNbr === search.fltNbr)
    return f ? flightKey(f) : null
  })

  const dateKey = formatSkedDate(date)
  const flights = useMemo(
    () =>
      getFlightsByDate(date)
        .filter((s) => s.fltNbr.startsWith('2Y'))
        .sort(
          (a, b) =>
            a.timeStart.localeCompare(b.timeStart) ||
            a.tailNbr.localeCompare(b.tailNbr)
        ),
    [date]
  )
  const flight = flights.find((f) => flightKey(f) === selectedKey) ?? null

  const flightsLoading = useSimulatedLoading(dateKey)
  const revenueLoading = useSimulatedLoading(`${dateKey}|${selectedKey}`)
  const { ref: flightsRef, requestScroll: scrollToFlights } =
    useScrollAfterLoad(flightsLoading)
  const { ref: revenueRef, requestScroll: scrollToRevenue } =
    useScrollAfterLoad(revenueLoading)

  const bookings = useCommercialStore((s) => s.bookings)
  const shipmentRevenues = useCommercialStore((s) => s.shipmentRevenues)
  const update = useCommercialStore((s) => s.update)

  // Pre-fill ShpRevenueDetails from the flight's bookings. Unlike the legacy
  // page (which only copied when the flight had zero rows) this also picks up
  // bookings added later — matched by booking id, deleted rows included so a
  // removed shipment is not re-created.
  useEffect(() => {
    if (!flight) return
    const copied = new Set(
      shipmentRevenues
        .filter(
          (r) => r.fltNbr === flight.fltNbr && r.fltDate === flight.startDate
        )
        .map((r) => r.bookingId)
    )
    const missing = bookings.filter(
      (b) => onFlight(b, flight) && !copied.has(b.id)
    )
    if (!missing.length) return
    update((s) => {
      let id = nextId(s.shipmentRevenues)
      return {
        shipmentRevenues: [
          ...s.shipmentRevenues,
          ...missing.map((b) => fromBooking(b, flight, id++)),
        ],
      }
    })
  }, [flight, bookings, shipmentRevenues, update])

  const rows = useMemo(
    () =>
      flight
        ? shipmentRevenues
            .filter(
              (r) =>
                !r.deleted &&
                r.fltNbr === flight.fltNbr &&
                r.fltDate === flight.startDate
            )
            .sort(
              (a, b) =>
                a.bookingGroup - b.bookingGroup ||
                a.customerName.localeCompare(b.customerName)
            )
        : [],
    [shipmentRevenues, flight]
  )

  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<ShipmentRow | null>(null)
  const [deleting, setDeleting] = useState<ShipmentRow | null>(null)

  if (!currentUser.fCommercialRevenue) {
    return (
      <CommercialPage title='Shipment Revenue Details'>
        <Card>
          <CardContent className='flex items-center gap-2 text-muted-foreground'>
            <ShieldAlert className='size-5' /> You do not have access to
            commercial revenue.
          </CardContent>
        </Card>
      </CommercialPage>
    )
  }

  const saveNew = (v: ShipmentFormValues) => {
    if (!flight) return
    update((s) => ({
      shipmentRevenues: [
        ...s.shipmentRevenues,
        {
          ...v,
          id: nextId(s.shipmentRevenues),
          bookingId: null,
          agentId: currentUser.agentId,
          bookingGroup: currentUser.bookingGroup,
          fltNbr: flight.fltNbr,
          fltDate: flight.startDate,
          deleted: false,
        },
      ],
    }))
    setAdding(false)
    toast.success('Shipment added.')
  }

  const saveEdit = (v: ShipmentFormValues) => {
    if (!editing) return
    update((s) => ({
      shipmentRevenues: s.shipmentRevenues.map((r) =>
        r.id === editing.id ? { ...r, ...v } : r
      ),
    }))
    setEditing(null)
    toast.success('Shipment updated.')
  }

  const confirmDelete = () => {
    if (!deleting) return
    update((s) => ({
      shipmentRevenues: s.shipmentRevenues.map((r) =>
        r.id === deleting.id ? { ...r, deleted: true } : r
      ),
    }))
    setDeleting(null)
    toast.success('Shipment deleted.')
  }

  const totals = rows.reduce(
    (t, r) => ({
      qty: t.qty + r.qty,
      gross: t.gross + r.grossWgt,
      chargeable: t.chargeable + r.chargeableWgt,
    }),
    { qty: 0, gross: 0, chargeable: 0 }
  )
  const amountByCurrency = rows.reduce<Record<string, number>>((acc, r) => {
    const c = currencyName(r.currencyId)
    acc[c] = (acc[c] ?? 0) + r.amount
    return acc
  }, {})

  return (
    <CommercialPage
      title='Shipment Revenue Details'
      description='Commercial — revenue per shipment for each flight.'
    >
      <div className='grid items-start gap-4 lg:grid-cols-[auto_1fr]'>
        <Card className='gap-2 py-4'>
          <CardHeader className='px-4'>
            <CardTitle className='text-sm'>Select Flight Date</CardTitle>
          </CardHeader>
          <CardContent className='px-2'>
            <Calendar
              mode='single'
              weekStartsOn={1}
              selected={date}
              defaultMonth={date}
              className='mx-auto [--cell-size:--spacing(10)]'
              onSelect={(d) => {
                if (!d) return
                setDate(d)
                setSelectedKey(null)
                scrollToFlights()
              }}
            />
          </CardContent>
        </Card>

        <Card ref={flightsRef} className='scroll-mt-20 gap-3 py-4'>
          <CardHeader className='px-4'>
            <CardTitle className='text-sm'>
              Flights — {format(date, 'EEEE, dd MMM yyyy')}
            </CardTitle>
            <CardDescription>
              Published schedule. Select a flight to view its shipments.
            </CardDescription>
          </CardHeader>
          <CardContent className='px-4'>
            {flightsLoading ? (
              <TableSkeleton rows={6} withToolbar={false} />
            ) : (
              <div className='max-h-[360px] overflow-auto rounded-md border'>
                <Table>
                  <TableHeader className='sticky top-0 z-10'>
                    <TableRow>
                      <TableHead className='w-px text-center'>Action</TableHead>
                      <TableHead>Tail</TableHead>
                      <TableHead>Flight</TableHead>
                      <TableHead>Start</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>End</TableHead>
                      <TableHead>Time</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {flights.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className='h-20 text-center text-muted-foreground'
                        >
                          No published flights on this date.
                        </TableCell>
                      </TableRow>
                    )}
                    {flights.map((f) => {
                      const selected = flightKey(f) === selectedKey
                      return (
                        <TableRow
                          key={flightKey(f)}
                          data-state={selected ? 'selected' : undefined}
                          className={cn(selected && 'font-semibold')}
                        >
                          <TableCell className='w-px border-e'>
                            <div className={rowActionsGrid}>
                              <Button
                                size='sm'
                                variant={selected ? 'secondary' : 'outline'}
                                className='h-7'
                                onClick={() => {
                                  setSelectedKey(flightKey(f))
                                  scrollToRevenue()
                                }}
                              >
                                Select
                              </Button>
                            </div>
                          </TableCell>
                          <TableCell>{f.tailNbr}</TableCell>
                          <TableCell className='font-medium'>
                            {f.fltNbr}
                          </TableCell>
                          <TableCell>{f.stnStart}</TableCell>
                          <TableCell>{f.timeStart}</TableCell>
                          <TableCell>{f.stnEnd}</TableCell>
                          <TableCell>{f.timeEnd}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div ref={revenueRef} className='flex scroll-mt-20 flex-col gap-4'>
        <Card className='gap-3 py-4'>
          <CardHeader className='px-4'>
            <div className='flex flex-wrap items-start justify-between gap-2'>
              <div className='grid gap-1'>
                <CardTitle>Current Selected Flight</CardTitle>
                <CardDescription>
                  {flight ? (
                    <span className='text-base font-semibold text-foreground'>
                      {flight.fltNbr} · {flight.startDate} · {flight.stnStart}{' '}
                      {flight.timeStart} → {flight.stnEnd} {flight.timeEnd} ·{' '}
                      {flight.tailNbr}
                    </span>
                  ) : (
                    'No flight selected.'
                  )}
                </CardDescription>
              </div>
              <div className='flex gap-2'>
                <Button
                  variant='outline'
                  disabled={!flight || revenueLoading || rows.length === 0}
                  onClick={() => flight && exportShipmentCsv(flight, rows)}
                >
                  <Download /> Export
                </Button>
                <Button
                  variant='success'
                  disabled={!flight || revenueLoading}
                  onClick={() => setAdding(true)}
                >
                  <Plus /> Add Shipment
                </Button>
              </div>
            </div>
          </CardHeader>
          {flight && !revenueLoading && rows.length > 0 && (
            <CardContent className='flex flex-wrap gap-x-6 gap-y-1 px-4 text-sm'>
              <span>
                Shipments: <b>{rows.length}</b>
              </span>
              <span>
                Pcs: <b>{totals.qty}</b>
              </span>
              <span>
                Gross: <b>{fmt(totals.gross)} kg</b>
              </span>
              <span>
                Chargeable: <b>{fmt(totals.chargeable)} kg</b>
              </span>
              {Object.entries(amountByCurrency).map(([c, v]) => (
                <span key={c}>
                  Amount {c}: <b>{fmt(v)}</b>
                </span>
              ))}
            </CardContent>
          )}
        </Card>

        {flight && (
          <Card className='gap-3 py-4'>
            <CardHeader className='px-4'>
              <CardTitle>SHIPMENT REVENUE DETAILS</CardTitle>
            </CardHeader>
            <CardContent className='px-4'>
              {revenueLoading ? (
                <TableSkeleton rows={5} withToolbar={false} />
              ) : rows.length === 0 ? (
                <div className='flex items-center gap-2 rounded-md border border-dashed p-6 text-sm text-muted-foreground'>
                  <Info className='size-4' /> There is no shipment on the
                  selected flight. Use “Add Shipment” to enter one manually.
                </div>
              ) : (
                <div className='overflow-auto rounded-md border'>
                  <Table data-testid='shipment-table'>
                    <TableHeader>
                      <TableRow>
                        <TableHead className='w-px text-center'>
                          Action
                        </TableHead>
                        <TableHead>ID</TableHead>
                        <TableHead>Booking</TableHead>
                        <TableHead>AWB Number</TableHead>
                        <TableHead>Customer</TableHead>
                        <TableHead>Weight</TableHead>
                        <TableHead>Revenue Details</TableHead>
                        <TableHead className='text-right'>Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {rows.map((r) => {
                        const group = groupById(r.bookingGroup)
                        const cur = currencyName(r.currencyId)
                        return (
                          <TableRow key={r.id} className='align-top'>
                            <TableCell className='w-px border-e'>
                              <div className={rowActionsGrid}>
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-orange-500'
                                  aria-label='Edit'
                                  onClick={() => setEditing(r)}
                                >
                                  <Pencil />
                                </Button>
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-7 text-destructive'
                                  aria-label='Delete'
                                  onClick={() => setDeleting(r)}
                                >
                                  <Trash2 />
                                </Button>
                              </div>
                            </TableCell>
                            <TableCell className='text-xs'>{r.id}</TableCell>
                            <TableCell className='text-xs'>
                              {r.bookingId ?? (
                                <Badge variant='outline'>Manual</Badge>
                              )}
                            </TableCell>
                            <TableCell className='text-xs'>
                              <div className='font-mono font-semibold whitespace-pre-line'>
                                {r.awb}
                              </div>
                              <div>
                                {r.startStn} → {r.endStn}
                              </div>
                              <div className='text-muted-foreground'>
                                PIC: {staffById(r.agentId)?.loginId ?? '-'}
                              </div>
                            </TableCell>
                            <TableCell className='max-w-56 text-xs whitespace-normal'>
                              <div className='flex items-center gap-1.5 font-medium'>
                                {group && (
                                  <span
                                    className='inline-block size-2.5 shrink-0 rounded-full border'
                                    style={{ backgroundColor: group.color }}
                                    title={group.name}
                                  />
                                )}
                                {r.customerName}
                              </div>
                              {r.billingRemarks && (
                                <div className='text-muted-foreground'>
                                  {r.billingRemarks}
                                </div>
                              )}
                            </TableCell>
                            <TableCell className='text-xs whitespace-nowrap'>
                              <div>Pcs: {r.qty}</div>
                              <div>Gross: {fmt(r.grossWgt)} kg</div>
                              <div>Chargeable: {fmt(r.chargeableWgt)} kg</div>
                            </TableCell>
                            <TableCell className='text-xs whitespace-nowrap'>
                              <div className='grid grid-cols-[auto_auto] gap-x-3'>
                                <span className='text-muted-foreground'>
                                  Currency
                                </span>
                                <span>{cur}</span>
                                <span className='text-muted-foreground'>
                                  AirFreight /kg
                                </span>
                                <span>{fmt(r.rate)}</span>
                                <span className='text-muted-foreground'>
                                  FSC /kg
                                </span>
                                <span>{fmt(r.fsc)}</span>
                                <span className='text-muted-foreground'>
                                  Priority /kg
                                </span>
                                <span>{fmt(r.priority)}</span>
                                <span className='text-muted-foreground'>
                                  AWB / DG / Other
                                </span>
                                <span>
                                  {fmt(r.awbFee)} / {fmt(r.dgFee)} /{' '}
                                  {fmt(r.otherFee)}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell
                              className='text-right font-semibold whitespace-nowrap tabular-nums'
                              data-testid='row-amount'
                            >
                              {cur} {fmt(r.amount)}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>

      {flight && adding && (
        <ShipmentDialog
          open
          onOpenChange={setAdding}
          title='Add Shipment'
          description={`${flight.fltNbr} · ${flight.startDate}`}
          initial={emptyShipment(flight.stnStart, flight.stnEnd)}
          onSave={saveNew}
        />
      )}
      {editing && (
        <ShipmentDialog
          key={editing.id}
          open
          onOpenChange={(o) => !o && setEditing(null)}
          title='Edit Shipment'
          description={`Shipment #${editing.id}${editing.bookingId ? ` · Booking ${editing.bookingId}` : ''}`}
          meta={
            <p className='text-xs text-muted-foreground'>
              PIC: {staffById(editing.agentId)?.loginId ?? '-'}
            </p>
          }
          initial={editing}
          onSave={saveEdit}
        />
      )}
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete shipment?'
        desc={
          <>
            You are about to delete the shipment{' '}
            <b className='whitespace-pre-line'>{deleting?.awb}</b> (
            {deleting?.customerName}). Continue?
          </>
        }
        confirmText='Delete'
        destructive
        handleConfirm={confirmDelete}
      />
    </CommercialPage>
  )
}
