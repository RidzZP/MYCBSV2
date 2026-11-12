import { useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Check, RotateCcw, TriangleAlert, X } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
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
import { Textarea } from '@/components/ui/textarea'
import { ErrorList, Pill } from '../components/shared'
import { durationText, shortDateTime, timePart, toLocal } from '../data/logic'
import { currentDispatcher } from '../data/mock'
import {
  type DayState,
  dayStateLabel,
  type MonitorDay,
  type MonitorRow,
  tripCost,
  tripKm,
} from '../data/monitor'
import { useDispatcherStore } from '../data/store'

const stateTone: Record<
  DayState,
  'success' | 'warning' | 'danger' | 'info' | 'muted'
> = {
  APPROVED: 'success',
  COMPLETE: 'info',
  REJECTED: 'danger',
  DRAFT: 'warning',
  MISSING: 'danger',
  UPCOMING: 'muted',
  CANCELLED: 'muted',
}

const rupiah = (n: number) => `Rp ${n.toLocaleString('id-ID')}`

type Review = { mode: 'reject' | 'unapprove'; day: MonitorDay }

/** Detail modal of one driver: alerts and one card per schedule day. */
export function DriverDetailDialog({
  row,
  onClose,
}: {
  row: MonitorRow
  onClose: () => void
}) {
  const update = useDispatcherStore((s) => s.update)
  const [review, setReview] = useState<Review | null>(null)
  const d = row.driver

  const approve = (day: MonitorDay) => {
    if (!day.report || day.report.status !== 'SUBMITTED') {
      toast.error(
        'Only a submitted report can be approved. Refresh the page and try again.'
      )
      return
    }
    const id = day.report.id
    update((s) => ({
      reports: s.reports.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'APPROVED',
              reviewedAt: toLocal(new Date()),
              reviewedBy: currentDispatcher.name,
              reviewNotes: '',
            }
          : r
      ),
    }))
    toast.success('Daily report approved.')
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-5xl'>
        <DialogHeader>
          <DialogTitle>{d.driverName}</DialogTitle>
          <DialogDescription>
            {d.driverCode} · WA {d.whatsAppNumber || '-'} ·{' '}
            {row.units
              .map((u) => `${u.unitCode} (${u.plateNumber})`)
              .join(', ') || 'No unit'}{' '}
            · License {d.licenseType || '-'} {d.licenseNumber}
          </DialogDescription>
        </DialogHeader>

        {row.alerts.length > 0 && (
          <ul className='grid gap-1'>
            {row.alerts.map((a) => (
              <li
                key={a.text}
                className={cn(
                  'flex items-center gap-2 rounded-md border px-3 py-1.5 text-sm',
                  a.level === 'danger'
                    ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/40 dark:text-red-300'
                    : 'border-amber-300 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                )}
              >
                <TriangleAlert className='size-4 shrink-0' /> {a.text}
              </li>
            ))}
          </ul>
        )}

        {row.days.length === 0 && (
          <p className='py-6 text-center text-sm text-muted-foreground'>
            No pickup in this period.
          </p>
        )}

        <div className='grid gap-3'>
          {row.days.map((day) => (
            <DayCard
              key={day.scheduleId}
              day={day}
              onApprove={() => approve(day)}
              onReject={() => setReview({ mode: 'reject', day })}
              onUnapprove={() => setReview({ mode: 'unapprove', day })}
            />
          ))}
        </div>

        {review && (
          <ReviewDialog
            review={review}
            onClose={() => setReview(null)}
            onConfirm={(reason) => {
              const id = review.day.report!.id
              update((s) => ({
                reports: s.reports.map((r) =>
                  r.id === id
                    ? {
                        ...r,
                        status: 'REJECTED',
                        reviewedAt: toLocal(new Date()),
                        reviewedBy: currentDispatcher.name,
                        reviewNotes: reason,
                      }
                    : r
                ),
              }))
              toast.success(
                review.mode === 'reject'
                  ? 'Daily report rejected.'
                  : 'Approval taken back.',
                {
                  description:
                    'The reason and a new report link will be sent to the driver on WhatsApp once the backend is connected.',
                }
              )
              setReview(null)
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function DayCard({
  day,
  onApprove,
  onReject,
  onUnapprove,
}: {
  day: MonitorDay
  onApprove: () => void
  onReject: () => void
  onUnapprove: () => void
}) {
  const r = day.report
  return (
    <div
      className={cn(
        'rounded-md border p-3',
        (day.notCheckedOutSince || day.incomplete) && 'border-amber-400'
      )}
      data-testid='monitor-day'
    >
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <div className='flex flex-wrap items-center gap-2'>
          <span className='font-semibold'>
            {format(parseISO(day.date), 'EEE, dd MMM yyyy')}
          </span>
          <Pill tone={stateTone[day.state]}>{dayStateLabel[day.state]}</Pill>
          {day.notCheckedOutSince && (
            <span className='text-xs font-medium text-amber-600'>
              Not checked out since {day.notCheckedOutSince}
            </span>
          )}
        </div>
        <div className='flex gap-2'>
          {r?.status === 'SUBMITTED' && (
            <>
              <Button variant='success' size='sm' onClick={onApprove}>
                <Check /> Approve
              </Button>
              <Button size='sm' variant='outline' onClick={onReject}>
                <X /> Reject
              </Button>
            </>
          )}
          {r?.status === 'APPROVED' && (
            <Button size='sm' variant='outline' onClick={onUnapprove}>
              <RotateCcw /> Unapprove
            </Button>
          )}
        </div>
      </div>

      <ul className='mt-2 grid gap-0.5 text-sm'>
        {day.tasks.map((t) => (
          <li key={t.pickup.id}>
            <b>
              {timePart(t.pickup.pickupAt)} - {timePart(t.pickup.finishAt)}
            </b>{' '}
            · {t.flights || '-'} · {t.crewCount} crew ·{' '}
            <span className='text-muted-foreground'>
              {t.pickup.pickupAddress} → {t.pickup.destinationAddress}
            </span>
          </li>
        ))}
      </ul>

      <dl className='mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs sm:grid-cols-4 lg:grid-cols-8'>
        {(
          [
            ['Check in', r?.inAt ? timePart(r.inAt) : '-'],
            ['Departed', day.departedAt ? timePart(day.departedAt) : '-'],
            ['Check out', r?.outAt ? timePart(r.outAt) : '-'],
            ['Est. finish', timePart(day.estimatedFinish)],
            ['Working', day.minutes != null ? durationText(day.minutes) : '-'],
            ['KM', day.km != null ? String(day.km) : '-'],
            ['Cost', day.cost != null ? rupiah(day.cost) : '-'],
            [
              'Overtime',
              day.overtimeMinutes ? durationText(day.overtimeMinutes) : '-',
            ],
          ] as const
        ).map(([k, v]) => (
          <div key={k}>
            <dt className='text-muted-foreground'>{k}</dt>
            <dd className='font-medium'>{v}</dd>
          </div>
        ))}
      </dl>
      {day.overtimeMinutes > 0 && r?.overtimeReason && (
        <p className='mt-1 text-xs text-amber-600'>
          Overtime reason: {r.overtimeReason}
        </p>
      )}
      {day.restMinutes > 0 && (
        <p className='mt-1 text-xs font-medium text-red-600'>
          {durationText(day.restMinutes)} on duty within 24h up to this
          check-out.
        </p>
      )}
      {r?.reviewedAt && (
        <p className='mt-1 text-xs text-muted-foreground'>
          Reviewed {shortDateTime(r.reviewedAt)} by {r.reviewedBy}
          {r.reviewNotes ? ` — ${r.reviewNotes}` : ''}
        </p>
      )}

      {r && r.trips.length > 0 && (
        <div className='mt-2 overflow-x-auto rounded-md border'>
          <Table className='text-xs'>
            <TableHeader>
              <TableRow>
                <TableHead>Crew / Destination</TableHead>
                <TableHead>Departed</TableHead>
                <TableHead>Arrived</TableHead>
                <TableHead className='text-end'>KM Start</TableHead>
                <TableHead className='text-end'>KM End</TableHead>
                <TableHead className='text-end'>Distance</TableHead>
                <TableHead className='text-end'>Cost</TableHead>
                <TableHead>Address</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {r.trips.map((t, i) => (
                <TableRow key={i}>
                  <TableCell>{t.tripName}</TableCell>
                  <TableCell>{timePart(t.departedAt)}</TableCell>
                  <TableCell>{timePart(t.arrivedAt)}</TableCell>
                  <TableCell className='text-end'>{t.kmStart}</TableCell>
                  <TableCell className='text-end'>{t.kmEnd}</TableCell>
                  <TableCell className='text-end'>{tripKm(t)}</TableCell>
                  <TableCell className='text-end'>
                    {tripCost(t) ? rupiah(tripCost(t)) : '-'}
                  </TableCell>
                  <TableCell className='max-w-64 truncate'>
                    {t.address}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}

function ReviewDialog({
  review,
  onClose,
  onConfirm,
}: {
  review: Review
  onClose: () => void
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const action = review.mode === 'reject' ? 'Reject' : 'Unapprove'
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{action} Daily Report</DialogTitle>
          <DialogDescription>
            {format(parseISO(review.day.date), 'EEE, dd MMM yyyy')} · The reason
            and a new daily report link are sent to the driver on WhatsApp. The
            driver corrects the report and checks out again.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          rows={4}
          maxLength={1000}
          value={reason}
          placeholder='Example: Route 2 end KM does not match, fuel not filled in'
          aria-label='Reason'
          onChange={(e) => setReason(e.target.value)}
        />
        <ErrorList errors={errors} />
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant='destructive'
            onClick={() => {
              if (!reason.trim()) {
                setErrors([`${action} reason is required.`])
                return
              }
              onConfirm(reason.trim())
            }}
          >
            {action}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
