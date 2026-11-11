import { useMemo, useState } from 'react'
import {
  ArrowRight,
  CalendarDays,
  Eye,
  Pencil,
  Plus,
  Trash2,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ConfirmDialog } from '@/components/confirm-dialog'
import {
  CommercialPage as Page,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { FormField, Pager, Pill, SearchInput } from '../components/shared'
import { clampPage, useDebounced } from '../components/utils'
import { longDay, toLocal } from '../data/logic'
import { currentDispatcher } from '../data/mock'
import { useDispatcherStore } from '../data/store'
import {
  crewKeyOf,
  itemTypeLabel,
  itemTypeTabLabel,
  type Schedule,
  type ScheduleItemType,
  scheduleItemTypes,
} from '../data/types'
import { ScheduleFormDialog } from './schedule-form'
import { StatusPill } from './status'
import { ScheduleViewDialog } from './view-dialog'

const PAGE_SIZE = 10
const ALL = 'ALL'

/** Flights with crew that nobody picks up. */
const flightsWithoutDriver = (s: Schedule) =>
  s.flights.filter((f) => {
    const crews = s.crews.filter((c) => c.flightKey === f.key)
    return (
      crews.length > 0 &&
      !s.pickups.some(
        (p) =>
          p.status !== 'CANCELLED' &&
          crews.some((c) => p.crewKeys.includes(crewKeyOf(c)))
      )
    )
  }).length

/** A driver already checked out: the schedule can no longer be edited. */
const editBlockedReason = (s: Schedule) =>
  s.status === 'COMPLETED'
    ? 'This schedule is completed.'
    : s.pickups.some((p) => p.mode === 'COMPANY' && p.status === 'COMPLETED')
      ? 'A driver has already checked out on this schedule; create a new revision instead.'
      : ''

/** Event legs (PICKUP + RETURN of the same type) are listed once. */
const listedFlights = (s: Schedule) =>
  s.flights.filter((f, i) => {
    const prev = s.flights[i - 1]
    return !(
      f.legType === 'RETURN' &&
      prev?.legType === 'PICKUP' &&
      prev.flightType === f.flightType
    )
  })

const searchText = (s: Schedule) =>
  [
    s.status,
    s.id,
    ...s.flights.flatMap((f) => [
      f.flightNumber,
      f.aircraftReg,
      f.depStn,
      f.arrStn,
      `${f.depStn}-${f.arrStn}`,
      f.legLocation,
      itemTypeLabel[f.flightType],
    ]),
  ]
    .join(' ')
    .toLowerCase()

/** DispatcherSchedule.aspx — Transport Schedule list. */
export function DispatcherSchedule() {
  const { schedules, update } = useDispatcherStore()
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [type, setType] = useState<string>(ALL)
  const [status, setStatus] = useState<string>(ALL)
  const [query, setQuery] = useState('')
  const term = useDebounced(query).trim().toLowerCase()
  const [page, setPage] = useState(0)
  const [editing, setEditing] = useState<Schedule | 'new' | null>(null)
  const [viewing, setViewing] = useState<Schedule | null>(null)
  const [deleting, setDeleting] = useState<Schedule | null>(null)

  const rangeError =
    start && end && end < start
      ? 'End Date must be on or after Start Date.'
      : ''
  const loading = useSimulatedLoading(`${start}|${end}|${type}|${status}`)
  const { ref: listRef, requestScroll } = useScrollAfterLoad(loading)

  const rows = useMemo(
    () =>
      rangeError
        ? []
        : schedules
            .filter(
              (s) =>
                !s.deleted &&
                (!start || s.scheduleDate >= start) &&
                (!end || s.scheduleDate <= end) &&
                (type === ALL ||
                  s.flights.some((f) => f.flightType === type)) &&
                (status === ALL || s.status === status) &&
                (!term || searchText(s).includes(term))
            )
            .sort(
              (a, b) =>
                Number(a.status !== 'DRAFT') - Number(b.status !== 'DRAFT') ||
                b.createdAt.localeCompare(a.createdAt) ||
                b.scheduleDate.localeCompare(a.scheduleDate) ||
                b.revisionNumber - a.revisionNumber
            ),
    [schedules, start, end, type, status, term, rangeError]
  )
  const current = clampPage(page, rows.length, PAGE_SIZE)
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  const ready = rows.filter((s) => s.status === 'READY').length
  const driverNames = new Set(
    rows.flatMap((s) =>
      s.pickups
        .filter((p) => p.mode === 'COMPANY' && p.status !== 'CANCELLED')
        .map((p) => p.driverId)
    )
  )
  const stats = [
    ['Schedules', rows.length],
    ['Flights', rows.reduce((n, s) => n + s.flights.length, 0)],
    ['Drivers', driverNames.size],
    ['Ready', ready],
    ['Draft / Other', rows.length - ready],
  ] as const

  const filterChange = (fn: () => void) => {
    fn()
    setPage(0)
    requestScroll()
  }

  return (
    <Page title='Dispatcher - Schedule'>
      <Card className='gap-4 py-4'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 px-4'>
          <CardTitle className='flex items-center gap-2'>
            <CalendarDays className='size-5 text-primary' /> Transport Schedule
          </CardTitle>
          <Button variant='success' onClick={() => setEditing('new')}>
            <Plus /> Add Schedule
          </Button>
        </CardHeader>
        <CardContent className='flex flex-col gap-4 px-4'>
          <div className='flex flex-wrap items-end gap-3'>
            <FormField label='Start Date' htmlFor='sc-start'>
              <Input
                id='sc-start'
                type='date'
                value={start}
                onChange={(e) => filterChange(() => setStart(e.target.value))}
              />
            </FormField>
            <FormField label='End Date' htmlFor='sc-end'>
              <Input
                id='sc-end'
                type='date'
                value={end}
                onChange={(e) => filterChange(() => setEnd(e.target.value))}
              />
            </FormField>
            <FormField label='Schedule Type' htmlFor='sc-type'>
              <Select
                value={type}
                onValueChange={(v) => filterChange(() => setType(v))}
              >
                <SelectTrigger id='sc-type' className='w-44'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All Types</SelectItem>
                  {scheduleItemTypes.map((t) => (
                    <SelectItem key={t} value={t}>
                      {itemTypeTabLabel[t as ScheduleItemType]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label='Status' htmlFor='sc-status'>
              <Select
                value={status}
                onValueChange={(v) => filterChange(() => setStatus(v))}
              >
                <SelectTrigger id='sc-status' className='w-36'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={ALL}>All Status</SelectItem>
                  <SelectItem value='DRAFT'>DRAFT</SelectItem>
                  <SelectItem value='READY'>READY</SelectItem>
                  <SelectItem value='COMPLETED'>COMPLETED</SelectItem>
                </SelectContent>
              </Select>
            </FormField>
            <SearchInput
              className='min-w-64 flex-1'
              value={query}
              onChange={(v) => {
                setQuery(v)
                setPage(0)
              }}
              placeholder='Search flight, aircraft, route, status, or source ID...'
            />
          </div>
          {rangeError && (
            <p className='text-sm text-destructive'>{rangeError}</p>
          )}

          <div className='grid grid-cols-2 gap-2 sm:grid-cols-5'>
            {stats.map(([label, value]) => (
              <div key={label} className='rounded-md border px-3 py-2'>
                <div className='text-xl font-bold'>{value}</div>
                <div className='text-xs text-muted-foreground'>{label}</div>
              </div>
            ))}
          </div>

          <div ref={listRef} className='flex scroll-mt-20 flex-col gap-3'>
            {loading ? (
              <TableSkeleton rows={8} withToolbar={false} />
            ) : (
              <>
                <div className='overflow-hidden rounded-md border'>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className='w-px text-center'>
                          Action
                        </TableHead>
                        <TableHead className='w-12'>No.</TableHead>
                        <TableHead>Schedule Date</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>AcReg</TableHead>
                        <TableHead>Flight No.</TableHead>
                        <TableHead>Route</TableHead>
                        <TableHead className='text-end'>Crew</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pageRows.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={9}
                            className='h-20 text-center text-muted-foreground'
                          >
                            No schedule found.
                          </TableCell>
                        </TableRow>
                      )}
                      {pageRows.map((s, i) => {
                        const listed = listedFlights(s)
                        const types = scheduleItemTypes.filter((t) =>
                          s.flights.some((f) => f.flightType === t)
                        )
                        const regs = Array.from(
                          new Set(
                            s.flights.map((f) => f.aircraftReg).filter(Boolean)
                          )
                        )
                        const noDriver = flightsWithoutDriver(s)
                        const locked = s.status === 'COMPLETED'
                        return (
                          <TableRow
                            key={s.id}
                            className='align-top'
                            data-testid='schedule-row'
                          >
                            <TableCell className='w-px border-e'>
                              <div className='flex gap-1'>
                                <Button
                                  size='icon'
                                  variant='ghost'
                                  className='size-8 text-sky-600 dark:text-sky-400'
                                  aria-label='View Detail'
                                  onClick={() => setViewing(s)}
                                >
                                  <Eye />
                                </Button>
                                {!locked && (
                                  <>
                                    <Button
                                      size='icon'
                                      variant='ghost'
                                      className='size-8 text-orange-500'
                                      aria-label='Edit Schedule'
                                      onClick={() => {
                                        const reason = editBlockedReason(s)
                                        if (reason) toast.error(reason)
                                        else setEditing(s)
                                      }}
                                    >
                                      <Pencil />
                                    </Button>
                                    <Button
                                      size='icon'
                                      variant='ghost'
                                      className='size-8 text-destructive'
                                      aria-label='Delete Schedule'
                                      onClick={() => setDeleting(s)}
                                    >
                                      <Trash2 />
                                    </Button>
                                  </>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>{current * PAGE_SIZE + i + 1}</TableCell>
                            <TableCell>
                              <div className='font-semibold'>
                                {longDay(s.scheduleDate)}
                              </div>
                              <div className='text-xs text-muted-foreground'>
                                Rev. {s.revisionNumber}
                              </div>
                            </TableCell>
                            <TableCell>
                              <div className='flex flex-wrap gap-1'>
                                {types.map((t) => (
                                  <Pill
                                    key={t}
                                    tone={t === 'FLIGHT' ? 'info' : 'muted'}
                                  >
                                    {itemTypeLabel[t]}
                                  </Pill>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell>
                              {regs.join(', ') || (
                                <span className='text-muted-foreground'>-</span>
                              )}
                            </TableCell>
                            <TableCell>
                              {listed.map((f) => (
                                <div key={f.key} className='font-semibold'>
                                  {f.legType
                                    ? itemTypeLabel[f.flightType]
                                    : f.flightNumber}
                                </div>
                              ))}
                            </TableCell>
                            <TableCell>
                              {listed.map((f) => (
                                <div
                                  key={f.key}
                                  className='flex items-center gap-1'
                                >
                                  {f.legType ? (
                                    f.legLocation
                                  ) : (
                                    <>
                                      {f.depStn}{' '}
                                      <ArrowRight className='size-3' />{' '}
                                      {f.arrStn}
                                    </>
                                  )}
                                </div>
                              ))}
                            </TableCell>
                            <TableCell className='text-end'>
                              {s.crews.length}
                            </TableCell>
                            <TableCell>
                              <StatusPill status={s.status} />
                              {noDriver > 0 && (
                                <div className='mt-1 flex items-center gap-1 text-xs font-medium text-amber-600'>
                                  <TriangleAlert className='size-3.5' />{' '}
                                  {noDriver} flight
                                  {noDriver > 1 ? 's' : ''} without driver
                                </div>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
                <Pager
                  page={current}
                  pageSize={PAGE_SIZE}
                  total={rows.length}
                  onPageChange={setPage}
                />
              </>
            )}
          </div>
        </CardContent>
      </Card>

      {editing && (
        <ScheduleFormDialog
          editing={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {viewing && (
        <ScheduleViewDialog
          schedule={viewing}
          onClose={() => setViewing(null)}
        />
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title='Delete this schedule?'
        desc={
          deleting
            ? `${longDay(deleting.scheduleDate)} · Rev. ${deleting.revisionNumber}. ${
                deleting.status === 'READY'
                  ? 'Drivers already notified will get a cancellation on WhatsApp once the backend is connected.'
                  : ''
              }`
            : ''
        }
        destructive
        confirmText='Delete'
        handleConfirm={() => {
          if (!deleting) return
          const now = toLocal(new Date())
          update((st) => ({
            schedules: st.schedules.map((x) =>
              x.id === deleting.id
                ? {
                    ...x,
                    deleted: true,
                    deletedAt: now,
                    deletedBy: currentDispatcher.name,
                    pickups: x.pickups.map((p) =>
                      p.status === 'PLANNED' ? { ...p, status: 'CANCELLED' } : p
                    ),
                    history: [
                      {
                        at: now,
                        by: currentDispatcher.name,
                        action: 'DELETED',
                        summary: 'Schedule deleted',
                      },
                      ...x.history,
                    ],
                  }
                : x
            ),
          }))
          toast.success('Schedule deleted.')
          setDeleting(null)
        }}
      />
    </Page>
  )
}
