import { useMemo, useState } from 'react'
import { format, isValid } from 'date-fns'
import { getRouteApi } from '@tanstack/react-router'
import { Plus, Printer, SquarePen } from 'lucide-react'
import { toast } from 'sonner'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  formatSkedDate,
  parseSkedDate,
} from '@/features/flight-sked/data/flight-segments'
import { type FlightSegment } from '@/features/flight-sked/data/schema'
import { CommercialPage, TableSkeleton } from '../components/commercial-page'
import { formatAwb } from '../data/awb'
import { fmt } from '../data/calc'
import { getFlightsByDate } from '../data/mock'
import { type Booking } from '../data/schema'
import { useCommercialStore } from '../data/store'
import { confirmBooking, deleteBooking } from './actions'
import { AwbSearch } from './awb-search'
import { BookingForm } from './booking-form'
import { BookingsGrid } from './bookings-grid'
import { AirlineLegend, FlightsGrid } from './flights-grid'
import {
  activeBookingsOn,
  canModify,
  flightKey,
  isSkedDate,
  isViewOnly,
} from './helpers'
import { PrintSlip } from './print-slip'

const route = getRouteApi('/_authenticated/commercial/bookings')

type Panel = 'new' | 'update'

/** Initial date / flight from the deep link (?fltNbr=&fltDate=). */
function initialSelection(fltNbr?: string, fltDate?: string) {
  const date =
    fltDate && isSkedDate(fltDate) && isValid(parseSkedDate(fltDate))
      ? parseSkedDate(fltDate)
      : new Date()
  const flight = fltNbr
    ? getFlightsByDate(date).find(
        (f) => f.fltNbr.replace(/\s/g, '') === fltNbr.replace(/\s/g, '')
      )
    : undefined
  return { date, key: flight ? flightKey(flight) : null }
}

export function Bookings() {
  const search = route.useSearch()
  const [init] = useState(() => initialSelection(search.fltNbr, search.fltDate))
  const [date, setDate] = useState<Date>(init.date)
  const [month, setMonth] = useState<Date>(init.date)
  const [selectedKey, setSelectedKey] = useState<string | null>(init.key)
  const [locked, setLocked] = useState(false)
  const [selectedBookingId, setSelectedBookingId] = useState<number | null>(
    null
  )
  const [panel, setPanel] = useState<Panel>('new')
  const [formNonce, setFormNonce] = useState(0)
  const [deleting, setDeleting] = useState<Booking | null>(null)
  const [printing, setPrinting] = useState(false)

  const allBookings = useCommercialStore((s) => s.bookings)
  const update = useCommercialStore((s) => s.update)

  const flights = useMemo(() => getFlightsByDate(date), [date])
  const flight = flights.find((f) => flightKey(f) === selectedKey) ?? null

  const flightsLoading = useSimulatedLoading(formatSkedDate(date))
  const bookingsLoading = useSimulatedLoading(selectedKey ?? 'none')
  const { ref: flightsRef, requestScroll: scrollToFlights } =
    useScrollAfterLoad(flightsLoading)
  const { ref: bookingsRef, requestScroll: scrollToBookings } =
    useScrollAfterLoad(bookingsLoading)
  const { ref: formRef, requestScroll: scrollToForm } =
    useScrollAfterLoad(false)

  const bookings = useMemo(
    () =>
      flight
        ? activeBookingsOn(allBookings, flight).sort(
            (a, b) => a.bookingGroup - b.bookingGroup || a.id - b.id
          )
        : [],
    [allBookings, flight]
  )
  const selectedBooking = bookings.find((b) => b.id === selectedBookingId)

  const totals = useMemo(
    () => ({
      weight: bookings.reduce((s, b) => s + b.weight, 0),
      volume: bookings.reduce((s, b) => s + b.volume, 0),
      pag: bookings.reduce((s, b) => s + b.estPag, 0),
    }),
    [bookings]
  )

  const resetBookingSelection = () => {
    setSelectedBookingId(null)
    setPanel('new')
    setFormNonce((n) => n + 1)
  }

  const pickDate = (d: Date) => {
    setDate(d)
    setSelectedKey(null)
    resetBookingSelection()
    scrollToFlights()
  }

  const pickFlight = (f: FlightSegment) => {
    setSelectedKey(flightKey(f))
    resetBookingSelection()
    scrollToBookings()
  }

  const pickFromAwb = (b: Booking) => {
    const d = parseSkedDate(b.fltDate1)
    const f = isValid(d)
      ? getFlightsByDate(d).find((x) => x.fltNbr === b.fltNbr1)
      : undefined
    if (!f) {
      toast.error(
        `${b.fltNbr1} ${b.fltDate1} is not in the published schedule — see Orphan Bookings.`
      )
      return
    }
    setDate(d)
    setMonth(d)
    setSelectedKey(flightKey(f))
    setLocked(true)
    setSelectedBookingId(b.id)
    setPanel(canModify(b) ? 'update' : 'new')
    setFormNonce((n) => n + 1)
    scrollToBookings()
  }

  const selectBooking = (b: Booking, scroll: boolean) => {
    setSelectedBookingId(b.id)
    setPanel('update')
    setFormNonce((n) => n + 1)
    if (scroll) scrollToForm()
  }

  const onSaved = (saved: Booking) => {
    if (panel === 'new') {
      setFormNonce((n) => n + 1)
      return
    }
    if (!flight || !activeBookingsOn([saved], flight).length) {
      toast.info(
        `Booking ${saved.id} moved to ${saved.fltNbr1} ${saved.fltDate1}`
      )
      resetBookingSelection()
    }
  }

  return (
    <CommercialPage title='Commercial - Bookings'>
      {/* Select Flight */}
      <div className='grid items-start gap-4 lg:grid-cols-[auto_minmax(0,1fr)]'>
        <div className='flex flex-col gap-4 lg:sticky lg:top-20 lg:self-start'>
          <Card className='gap-2 py-4'>
            <CardHeader className='px-4'>
              <CardTitle className='text-sm'>Select Flight Date</CardTitle>
            </CardHeader>
            <CardContent className='px-2'>
              <Calendar
                mode='single'
                weekStartsOn={1}
                selected={date}
                month={month}
                onMonthChange={(m) => !locked && setMonth(m)}
                disabled={locked}
                onSelect={(d) => d && pickDate(d)}
                className='mx-auto [--cell-size:--spacing(10)]'
              />
            </CardContent>
          </Card>

          <Card className='gap-2 py-4'>
            <CardHeader className='px-4'>
              <CardTitle className='text-sm'>Legend</CardTitle>
            </CardHeader>
            <CardContent className='px-4'>
              <AirlineLegend vertical />
            </CardContent>
          </Card>

          {flight && (
            <Card className='gap-2 py-4'>
              <CardHeader className='px-4'>
                <CardTitle className='text-sm'>
                  Current Selected Flight
                </CardTitle>
              </CardHeader>
              <CardContent className='grid gap-1 px-4 text-sm'>
                <div className='text-lg font-bold'>
                  {flight.fltNbr}{' '}
                  <span className='font-normal text-muted-foreground'>
                    {flight.startDate}
                  </span>
                </div>
                <div className='text-muted-foreground'>
                  {flight.stnStart} {flight.timeStart} → {flight.stnEnd}{' '}
                  {flight.timeEnd} · {flight.tailNbr}
                </div>
                <dl className='mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1'>
                  <dt>Total Weight</dt>
                  <dd
                    className='text-end font-semibold'
                    data-testid='total-weight'
                  >
                    {fmt(totals.weight)} kg
                  </dd>
                  <dt>Total Volume</dt>
                  <dd className='text-end font-semibold'>
                    {fmt(totals.volume)} cbm
                  </dd>
                  <dt>Total PAG</dt>
                  <dd className='text-end font-semibold'>{fmt(totals.pag)}</dd>
                </dl>
              </CardContent>
            </Card>
          )}
        </div>

        <div className='flex min-w-0 flex-col gap-4'>
          <AwbSearch
            locked={locked}
            onPick={pickFromAwb}
            onClear={() => setLocked(false)}
          />
          <Card ref={flightsRef} className='scroll-mt-20 gap-3 py-4'>
            <CardHeader className='flex flex-wrap items-center justify-between gap-2 px-4'>
              <CardTitle>
                Select Flight — {format(date, 'EEEE, dd MMM yyyy')}
              </CardTitle>
              {flight && (
                <Button
                  size='sm'
                  variant='outline'
                  onClick={() => setPrinting(true)}
                >
                  <Printer /> Print Booking Slip
                </Button>
              )}
            </CardHeader>
            <CardContent className='flex flex-col gap-3 px-4'>
              {flightsLoading ? (
                <TableSkeleton rows={6} withToolbar={false} />
              ) : (
                <FlightsGrid
                  flights={flights}
                  selectedKey={selectedKey}
                  locked={locked}
                  onSelect={pickFlight}
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      {flight && (
        <>
          <Card ref={bookingsRef} className='scroll-mt-20 gap-3 py-4'>
            <CardHeader className='px-4'>
              <CardTitle>
                Current Bookings — {flight.fltNbr} {flight.startDate}
              </CardTitle>
            </CardHeader>
            <CardContent className='px-4'>
              {bookingsLoading ? (
                <TableSkeleton rows={4} withToolbar={false} />
              ) : (
                <BookingsGrid
                  bookings={bookings}
                  selectedId={selectedBookingId}
                  onSelect={(b) => selectBooking(b, false)}
                  onEdit={(b) => selectBooking(b, true)}
                  onDelete={setDeleting}
                  onConfirm={(b) => {
                    update(confirmBooking(b.id))
                    toast.success(`Booking ${b.id} confirmed`)
                  }}
                />
              )}
            </CardContent>
          </Card>

          {!isViewOnly && (
            <div ref={formRef} className='flex scroll-mt-20 flex-col gap-3'>
              <div className='flex flex-wrap gap-2'>
                <Button
                  variant={panel === 'new' ? 'success' : 'outline'}
                  onClick={() => {
                    setPanel('new')
                    setFormNonce((n) => n + 1)
                  }}
                >
                  <Plus /> New Booking
                </Button>
                <Button
                  variant={panel === 'update' ? 'warning' : 'outline'}
                  disabled={!selectedBooking}
                  onClick={() => setPanel('update')}
                >
                  <SquarePen /> Selected Booking
                  {selectedBooking && ` #${selectedBooking.id}`}
                </Button>
              </div>
              {panel === 'update' && selectedBooking ? (
                <BookingForm
                  key={`upd|${selectedBooking.id}|${formNonce}`}
                  mode='update'
                  flight={flight}
                  booking={selectedBooking}
                  onSaved={onSaved}
                />
              ) : (
                <BookingForm
                  key={`new|${selectedKey}|${formNonce}`}
                  mode='new'
                  flight={flight}
                  onSaved={onSaved}
                />
              )}
            </div>
          )}

          <PrintSlip
            open={printing}
            onOpenChange={setPrinting}
            flight={flight}
            bookings={bookings}
          />
        </>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete booking'
        desc={
          deleting ? (
            <>
              You are about to DELETE this BOOKING ({deleting.id} ·{' '}
              {deleting.awbNbrs.map(formatAwb).join(', ') || 'no AWB'}). Double
              Confirm?
            </>
          ) : (
            ''
          )
        }
        destructive
        confirmText='Delete'
        handleConfirm={() => {
          if (!deleting) return
          update(deleteBooking(deleting.id))
          if (deleting.id === selectedBookingId) resetBookingSelection()
          toast.success(`Booking ${deleting.id} deleted, AWB released`)
          setDeleting(null)
        }}
      />
    </CommercialPage>
  )
}
