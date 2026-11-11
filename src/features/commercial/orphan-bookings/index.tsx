import { useMemo, useState } from 'react'
import { addDays, format, isValid, parse, startOfDay } from 'date-fns'
import { Pencil, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { rowActionsGrid } from '@/components/row-actions'
import { parseSkedDate } from '@/features/flight-sked/data/flight-segments'
import { CommercialPage, TableSkeleton } from '../components/commercial-page'
import { formatAwb } from '../data/awb'
import {
  bookingTypes,
  cargoAttributes,
  groupById,
  priorities,
} from '../data/constants'
import { currentUser, getFlightsByDate, staffById } from '../data/mock'
import { type Booking } from '../data/schema'
import { useCommercialStore } from '../data/store'

const DATE_FMT = 'dd-MMM-yy'
const PAGE_SIZE = 10
const RECENT_DAYS = 10

/** Published flight numbers per date (cached — the schedule is static). */
const publishedCache = new Map<string, Set<string>>()
function publishedFlights(fltDate: string) {
  let set = publishedCache.get(fltDate)
  if (!set) {
    const date = parseSkedDate(fltDate)
    set = new Set(
      isValid(date) ? getFlightsByDate(date).map((s) => s.fltNbr.trim()) : []
    )
    publishedCache.set(fltDate, set)
  }
  return set
}

/** Orphan = no published FlightSegment matches FltNbr1 + FltDate1. */
const isOrphan = (b: Booking) =>
  !publishedFlights(b.fltDate1.trim()).has(b.fltNbr1.trim())

/** Strict dd-MMM-yy check (legacy checkValidDate, without the 20-29 year cap). */
function isSkedDate(value: string) {
  const d = parse(value, DATE_FMT, new Date())
  return isValid(d) && format(d, DATE_FMT).toLowerCase() === value.toLowerCase()
}

const typeName = (id: number) =>
  bookingTypes.find((t) => t.id === id)?.name ?? '-'
const priorityName = (id: number) =>
  priorities.find((p) => p.id === id)?.name ?? '-'

export function OrphanBookings() {
  const loading = useSimulatedLoading('orphan-bookings', 600)
  const bookings = useCommercialStore((s) => s.bookings)
  const update = useCommercialStore((s) => s.update)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Booking | null>(null)
  const [deleting, setDeleting] = useState<Booking | null>(null)

  const orphans = useMemo(() => {
    const cutoff = addDays(startOfDay(new Date()), -RECENT_DAYS).getTime()
    const time = (b: Booking) => parseSkedDate(b.fltDate1).getTime() || 0
    const list = bookings.filter((b) => {
      if (b.deleted || !isOrphan(b)) return false
      if (currentUser.isSuperUser) return true
      return b.bookingGroup === currentUser.bookingGroup && time(b) >= cutoff
    })
    return list.sort((a, b) =>
      currentUser.isSuperUser ? time(b) - time(a) : time(a) - time(b)
    )
  }, [bookings])

  const rows = useMemo(() => {
    const q = query.trim().toUpperCase().replace(/[\s-]/g, '')
    if (!q) return orphans
    return orphans.filter((b) =>
      [
        String(b.id),
        b.customerName,
        b.fltNbr1,
        b.fltNbr2,
        b.itemDetails,
        ...b.awbNbrs,
      ].some((v) => v.toUpperCase().replace(/[\s-]/g, '').includes(q))
    )
  }, [orphans, query])

  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE))
  const current = Math.min(page, pageCount - 1)
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  const remove = () => {
    if (!deleting) return
    const id = deleting.id
    update((s) => ({
      bookings: s.bookings.map((b) =>
        b.id === id ? { ...b, deleted: true } : b
      ),
    }))
    toast.success(`Booking #${id} deleted.`)
    setDeleting(null)
  }

  return (
    <CommercialPage
      title='Orphan Bookings'
      description='Bookings whose flight number / date no longer matches a published flight. Re-assign them to a valid flight or delete them.'
    >
      <Card className='py-4'>
        <CardHeader className='px-4'>
          <CardTitle>Unassigned Bookings</CardTitle>
          <CardDescription>
            {currentUser.isSuperUser
              ? 'All booking groups, newest flight date first.'
              : `Your booking group, flight date from ${format(addDays(new Date(), -RECENT_DAYS), DATE_FMT)} onwards.`}
          </CardDescription>
        </CardHeader>
        <CardContent className='flex flex-col gap-4 px-4'>
          {loading ? (
            <TableSkeleton rows={6} />
          ) : (
            <>
              <div className='flex flex-wrap items-center justify-between gap-2'>
                <div className='relative w-full max-w-sm'>
                  <Search className='absolute start-2.5 top-2.5 size-4 text-muted-foreground' />
                  <Input
                    placeholder='Search ID, AWB, customer, flight…'
                    value={query}
                    onChange={(e) => {
                      setQuery(e.target.value)
                      setPage(0)
                    }}
                    className='ps-8'
                  />
                </div>
                <span className='text-sm text-muted-foreground'>
                  {rows.length} orphan booking(s)
                </span>
              </div>

              <div className='overflow-x-auto rounded-md border'>
                <Table className='text-xs'>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-px text-center'>Action</TableHead>
                      <TableHead>ID</TableHead>
                      <TableHead>Agent</TableHead>
                      <TableHead>AWB</TableHead>
                      <TableHead>Cargo Details</TableHead>
                      <TableHead>Cargo Desc</TableHead>
                      <TableHead>Flight Details</TableHead>
                      <TableHead>Stations</TableHead>
                      <TableHead>Sizing</TableHead>
                      <TableHead>Nbr PAG</TableHead>
                      <TableHead>Cargo Attributes</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {pageRows.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={11}
                          className='h-20 text-center text-muted-foreground'
                        >
                          No orphan bookings.
                        </TableCell>
                      </TableRow>
                    )}
                    {pageRows.map((b) => (
                      <OrphanRow
                        key={b.id}
                        booking={b}
                        onEdit={() => setEditing(b)}
                        onDelete={() => setDeleting(b)}
                      />
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className='flex items-center justify-end gap-2 text-sm'>
                <span className='text-muted-foreground'>
                  Page {current + 1} of {pageCount}
                </span>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={current === 0}
                  onClick={() => setPage(current - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant='outline'
                  size='sm'
                  disabled={current >= pageCount - 1}
                  onClick={() => setPage(current + 1)}
                >
                  Next
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      {editing && (
        <EditFlightDialog
          booking={editing}
          onClose={() => setEditing(null)}
          onSave={(patch) => {
            // legs are re-derived from the edited fltNbr/date/station columns
            const next = { ...editing, ...patch, legs: undefined }
            update((s) => ({
              bookings: s.bookings.map((b) => (b.id === editing.id ? next : b)),
            }))
            toast.success(
              isOrphan(next)
                ? `Booking #${editing.id} updated — still not on a published flight.`
                : `Booking #${editing.id} re-linked to ${next.fltNbr1} on ${next.fltDate1}.`
            )
            setEditing(null)
          }}
        />
      )}

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete booking'
        desc={
          deleting
            ? `You are about to DELETE booking #${deleting.id} (${deleting.customerName}). Double confirm?`
            : ''
        }
        confirmText='Delete'
        destructive
        handleConfirm={remove}
      />
    </CommercialPage>
  )
}

function OrphanRow({
  booking: b,
  onEdit,
  onDelete,
}: {
  booking: Booking
  onEdit: () => void
  onDelete: () => void
}) {
  const agent = staffById(b.agentId)
  const volWeight = b.dims.reduce(
    (s, d) => s + (d.l * d.w * d.h * d.qty) / 6000,
    0
  )
  return (
    <TableRow data-testid='orphan-row' className='align-top'>
      <TableCell className='w-px border-e'>
        <div className={rowActionsGrid}>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size='icon'
                variant='ghost'
                className='size-7 text-orange-500'
                aria-label={`Edit booking ${b.id}`}
                onClick={onEdit}
              >
                <Pencil />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Edit flight</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                size='icon'
                variant='ghost'
                className='size-7 text-destructive hover:text-destructive'
                aria-label={`Delete booking ${b.id}`}
                onClick={onDelete}
              >
                <Trash2 />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Delete booking</TooltipContent>
          </Tooltip>
        </div>
      </TableCell>
      <TableCell className='font-medium'>{b.id}</TableCell>
      <TableCell>
        {b.agentId}
        <br />
        <span className='text-muted-foreground'>{agent?.loginId ?? '-'}</span>
      </TableCell>
      <TableCell>
        <div className='min-w-28 rounded border bg-muted px-1.5 py-1 font-mono text-muted-foreground'>
          {b.awbNbrs.map((a) => (
            <div key={a}>{formatAwb(a)}</div>
          ))}
        </div>
      </TableCell>
      <TableCell className='min-w-40'>
        <b>Cust:</b> {b.customerName}
        <br />
        <b>Item:</b> {b.itemDetails}
      </TableCell>
      <TableCell className='whitespace-nowrap'>
        <b>Type:</b> {typeName(b.bookingTypeId)}
        <br />
        <b>Priority:</b> {priorityName(b.priorityId)}
      </TableCell>
      <TableCell className='whitespace-nowrap'>
        <span className='font-semibold text-red-600'>{b.fltNbr1}</span> ·{' '}
        {b.fltDate1}
        {(b.fltNbr2 || b.fltDate2) && (
          <>
            <br />
            {b.fltNbr2} · {b.fltDate2}
          </>
        )}
      </TableCell>
      <TableCell className='whitespace-nowrap'>
        {b.startStn}
        {b.viaStn && ` → ${b.viaStn}`} → {b.endStn}
      </TableCell>
      <TableCell className='min-w-44'>
        {b.dims.length > 0 && (
          <div className='mb-1 rounded-sm border'>
            <Table className='text-[10px]'>
              <TableHeader>
                <TableRow>
                  {['Qty', 'L', 'W', 'H'].map((h) => (
                    <TableHead key={h} className='h-6 px-1 text-center'>
                      {h}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {b.dims.map((d) => (
                  <TableRow key={d.id}>
                    {[d.qty, d.l, d.w, d.h].map((v, i) => (
                      <TableCell key={i} className='px-1 py-0.5 text-center'>
                        {v}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        TTL W(kg): {b.weight.toLocaleString('en-US')}
        <br />
        TTL Vol(cbm): {b.volume}
        {b.dims.length > 0 && (
          <>
            <br />
            TTL Vol Wgt: {volWeight.toFixed(2)}
          </>
        )}
      </TableCell>
      <TableCell className='font-semibold whitespace-nowrap'>
        <span className='inline-flex items-center gap-1.5'>
          <span
            className='inline-block size-2.5 rounded-full border border-black/20'
            style={{ backgroundColor: groupById(b.bookingGroup)?.color }}
            title={groupById(b.bookingGroup)?.name}
          />
          #PAG : {b.estPag}
        </span>
      </TableCell>
      <TableCell>
        <div className='grid min-w-56 grid-cols-3 gap-x-2 gap-y-0.5'>
          {cargoAttributes.map((a) => (
            <span
              key={a.key}
              title={a.label}
              className={cn(
                'flex items-center gap-1',
                !b.attributes[a.key] && 'text-muted-foreground'
              )}
            >
              <span
                className={cn(
                  'inline-block size-3 rounded-[2px] border',
                  b.attributes[a.key]
                    ? 'border-primary bg-primary'
                    : 'border-neutral-400 bg-background'
                )}
              />
              {a.short}
            </span>
          ))}
        </div>
      </TableCell>
    </TableRow>
  )
}

type FlightPatch = Pick<
  Booking,
  | 'fltNbr1'
  | 'fltDate1'
  | 'fltNbr2'
  | 'fltDate2'
  | 'startStn'
  | 'viaStn'
  | 'endStn'
>

function EditFlightDialog({
  booking,
  onClose,
  onSave,
}: {
  booking: Booking
  onClose: () => void
  onSave: (patch: FlightPatch) => void
}) {
  const [form, setForm] = useState<FlightPatch>({
    fltNbr1: booking.fltNbr1,
    fltDate1: booking.fltDate1,
    fltNbr2: booking.fltNbr2,
    fltDate2: booking.fltDate2,
    startStn: booking.startStn,
    viaStn: booking.viaStn,
    endStn: booking.endStn,
  })
  const [errors, setErrors] = useState<
    Partial<Record<keyof FlightPatch, string>>
  >({})

  const set = (k: keyof FlightPatch, v: string) =>
    setForm((f) => ({ ...f, [k]: v }))

  // legacy iNbrOfSegToFly: 2 when any second-leg field is filled
  const segments = form.fltNbr2 || form.fltDate2 || form.viaStn ? 2 : 1

  const submit = () => {
    const e: typeof errors = {}
    if (!form.fltDate1.trim()) e.fltDate1 = 'Flight date 1 is required.'
    else if (!isSkedDate(form.fltDate1.trim()))
      e.fltDate1 = 'Use dd-MMM-yy, e.g. 10-Nov-26.'
    if (form.fltDate2.trim() && !isSkedDate(form.fltDate2.trim()))
      e.fltDate2 = 'Use dd-MMM-yy, e.g. 10-Nov-26.'
    if (!form.fltNbr1.trim()) e.fltNbr1 = 'Flight number 1 is required.'
    setErrors(e)
    if (Object.keys(e).length) return
    const norm = (v: string) => v.trim().toUpperCase()
    const date = (v: string) => {
      const d = parse(v.trim(), DATE_FMT, new Date())
      return v.trim() ? format(d, DATE_FMT) : ''
    }
    onSave({
      fltNbr1: norm(form.fltNbr1),
      fltDate1: date(form.fltDate1),
      fltNbr2: norm(form.fltNbr2),
      fltDate2: date(form.fltDate2),
      startStn: norm(form.startStn),
      viaStn: norm(form.viaStn),
      endStn: norm(form.endStn),
    })
  }

  const field = (
    k: keyof FlightPatch,
    label: string,
    max: number,
    placeholder?: string
  ) => (
    <div className='grid gap-1.5'>
      <Label htmlFor={`of-${k}`}>{label}</Label>
      <Input
        id={`of-${k}`}
        value={form[k]}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => set(k, e.target.value)}
        aria-invalid={!!errors[k]}
        className={cn(errors[k] && 'border-red-600')}
      />
      {errors[k] && <p className='text-xs text-red-600'>{errors[k]}</p>}
    </div>
  )

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>Edit Booking #{booking.id}</DialogTitle>
          <DialogDescription>
            {booking.customerName} — assign the booking to a published flight.
          </DialogDescription>
        </DialogHeader>
        <form
          id='orphan-edit'
          className='grid grid-cols-2 gap-4'
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          {field('fltNbr1', 'Flight Nbr 1 *', 15, '2Y 101')}
          {field('fltDate1', 'Flight Date 1 *', 10, 'dd-MMM-yy')}
          {field('fltNbr2', 'Flight Nbr 2', 15)}
          {field('fltDate2', 'Flight Date 2', 10, 'dd-MMM-yy')}
          <div className='col-span-2 grid grid-cols-3 gap-4'>
            {field('startStn', 'Start Stn', 4)}
            {field('viaStn', 'Via Stn', 4)}
            {field('endStn', 'End Stn', 4)}
          </div>
          <p className='col-span-2 text-xs text-muted-foreground'>
            Segments to fly: <b>{segments}</b>
          </p>
        </form>
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='success' type='submit' form='orphan-edit'>
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
