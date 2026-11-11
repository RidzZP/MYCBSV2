import { useMemo, useState } from 'react'
import {
  addDays,
  endOfMonth,
  format,
  parseISO,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { Bed, Gauge, RotateCw, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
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
import {
  CommercialPage as Page,
  TableSkeleton,
} from '@/features/commercial/components/commercial-page'
import { FormField, Pill, SearchInput } from '../components/shared'
import { useDebounced } from '../components/utils'
import {
  durationText,
  ISO_DATE,
  MONITOR_MAX_RANGE_DAYS,
  shortDateTime,
} from '../data/logic'
import {
  buildMonitor,
  type DriverStatus,
  driverStatusLabel,
  type MonitorRow,
  taskStateLabel,
} from '../data/monitor'
import { useDispatcherStore } from '../data/store'
import { DriverDetailDialog } from './detail-dialog'

type Preset = 'today' | 'week' | 'month'

function presetRange(preset: Preset) {
  const today = new Date()
  if (preset === 'week') {
    const start = startOfWeek(today, { weekStartsOn: 1 })
    return {
      start: format(start, ISO_DATE),
      end: format(addDays(start, 6), ISO_DATE),
    }
  }
  if (preset === 'month')
    return {
      start: format(startOfMonth(today), ISO_DATE),
      end: format(endOfMonth(today), ISO_DATE),
    }
  return { start: format(today, ISO_DATE), end: format(today, ISO_DATE) }
}

const statusTone: Record<DriverStatus, 'info' | 'success' | 'muted'> = {
  ON_DUTY: 'info',
  AVAILABLE: 'success',
  INACTIVE: 'muted',
}

/** DispatcherDriverMonitor.aspx — duty status, tasks and daily reports per driver. */
export function DriverMonitor() {
  const store = useDispatcherStore()
  const [preset, setPreset] = useState<Preset | null>('month')
  const [range, setRange] = useState(() => presetRange('month'))
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [query, setQuery] = useState('')
  const term = useDebounced(query).trim().toLowerCase()
  const [refreshKey, setRefreshKey] = useState(0)
  const [updatedAt, setUpdatedAt] = useState(() =>
    format(new Date(), 'yyyy-MM-dd HH:mm')
  )
  const [detailId, setDetailId] = useState<string | null>(null)

  const rangeError =
    range.end < range.start
      ? 'End Date must be on or after Start Date.'
      : (parseISO(range.end).getTime() - parseISO(range.start).getTime()) /
            86400000 >
          MONITOR_MAX_RANGE_DAYS
        ? `Period is limited to ${MONITOR_MAX_RANGE_DAYS} days.`
        : ''

  const loading = useSimulatedLoading(
    `${range.start}|${range.end}|${refreshKey}`
  )
  const { ref: listRef, requestScroll } = useScrollAfterLoad(loading)

  const rows = useMemo(
    () =>
      rangeError
        ? []
        : buildMonitor({
            ...range,
            drivers: store.drivers,
            units: store.units,
            assignments: store.assignments,
            schedules: store.schedules,
            reports: store.reports,
            maxDutyHours: store.settings.maxDutyHours,
          }),
    [range, rangeError, store]
  )
  const visible = rows.filter((r) => {
    if (statusFilter === 'ATTENTION' && !r.alerts.length) return false
    if (
      statusFilter !== 'ALL' &&
      statusFilter !== 'ATTENTION' &&
      r.status !== statusFilter
    )
      return false
    return (
      !term ||
      [
        r.driver.driverName,
        r.driver.driverCode,
        ...r.units.map((u) => `${u.unitCode} ${u.plateNumber}`),
      ]
        .join(' ')
        .toLowerCase()
        .includes(term)
    )
  })
  const detail = rows.find((r) => r.driver.id === detailId) ?? null

  const applyPreset = (p: Preset) => {
    setPreset(p)
    setRange(presetRange(p))
    requestScroll()
  }

  return (
    <Page title='Dispatcher - Driver Monitor'>
      <Card className='gap-4 py-4'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 px-4'>
          <CardTitle className='flex items-center gap-2'>
            <Gauge className='size-5 text-primary' /> Driver Monitor
          </CardTitle>
          <span className='text-xs text-muted-foreground'>
            Updated {updatedAt} WIB
          </span>
        </CardHeader>
        <CardContent className='flex flex-col gap-4 px-4'>
          <div className='flex flex-wrap items-end gap-3'>
            <FormField label='Period'>
              <div className='flex gap-1'>
                {(
                  [
                    ['today', 'Today'],
                    ['week', 'This week'],
                    ['month', 'This month'],
                  ] as const
                ).map(([p, label]) => (
                  <Button
                    key={p}
                    size='sm'
                    variant={preset === p ? 'default' : 'outline'}
                    onClick={() => applyPreset(p)}
                  >
                    {label}
                  </Button>
                ))}
              </div>
            </FormField>
            <FormField label='From' htmlFor='dm-from'>
              <Input
                id='dm-from'
                type='date'
                value={range.start}
                onChange={(e) => {
                  setPreset(null)
                  setRange((r) => ({ ...r, start: e.target.value }))
                  requestScroll()
                }}
              />
            </FormField>
            <FormField label='To' htmlFor='dm-to'>
              <Input
                id='dm-to'
                type='date'
                value={range.end}
                onChange={(e) => {
                  setPreset(null)
                  setRange((r) => ({ ...r, end: e.target.value }))
                  requestScroll()
                }}
              />
            </FormField>
            <FormField label='Status' htmlFor='dm-status'>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger id='dm-status' className='w-48'>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='ALL'>All statuses</SelectItem>
                  <SelectItem value='ATTENTION'>Needs attention</SelectItem>
                  {(Object.keys(driverStatusLabel) as DriverStatus[]).map(
                    (s) => (
                      <SelectItem key={s} value={s}>
                        {driverStatusLabel[s]}
                      </SelectItem>
                    )
                  )}
                </SelectContent>
              </Select>
            </FormField>
            <FormField label='Search' className='min-w-56 flex-1'>
              <SearchInput
                value={query}
                onChange={setQuery}
                placeholder='Driver name, unit, or plate number...'
              />
            </FormField>
            <Button
              variant='outline'
              onClick={() => {
                setRefreshKey((k) => k + 1)
                setUpdatedAt(format(new Date(), 'yyyy-MM-dd HH:mm'))
              }}
            >
              <RotateCw /> Refresh
            </Button>
          </div>
          {rangeError && (
            <p className='text-sm text-destructive'>{rangeError}</p>
          )}

          <div ref={listRef} className='scroll-mt-20'>
            {loading ? (
              <TableSkeleton rows={8} withToolbar={false} />
            ) : (
              <div className='overflow-hidden rounded-md border'>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className='w-12'>No.</TableHead>
                      <TableHead>Driver</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Current / Next Task</TableHead>
                      <TableHead>Departed</TableHead>
                      <TableHead>Check Out</TableHead>
                      <TableHead className='text-end'>Working Hours</TableHead>
                      <TableHead className='text-end'>Pickups</TableHead>
                      <TableHead className='text-end'>KM</TableHead>
                      <TableHead>Report</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visible.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={10}
                          className='h-20 text-center text-muted-foreground'
                        >
                          No driver found.
                        </TableCell>
                      </TableRow>
                    )}
                    {visible.map((r, i) => (
                      <DriverRow
                        key={r.driver.id}
                        row={r}
                        no={i + 1}
                        onOpen={() => setDetailId(r.driver.id)}
                      />
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {detail && (
        <DriverDetailDialog row={detail} onClose={() => setDetailId(null)} />
      )}
    </Page>
  )
}

function Warn({
  level,
  children,
}: {
  level: 'danger' | 'warning'
  children: React.ReactNode
}) {
  return (
    <div
      className={cn(
        'mt-1 flex items-center gap-1 text-xs font-medium',
        level === 'danger' ? 'text-red-600' : 'text-amber-600'
      )}
    >
      {children}
    </div>
  )
}

function DriverRow({
  row: r,
  no,
  onOpen,
}: {
  row: MonitorRow
  no: number
  onOpen: () => void
}) {
  const due = r.expected - r.upcoming
  return (
    <TableRow
      className='cursor-pointer align-top'
      onClick={onOpen}
      data-testid='monitor-row'
    >
      <TableCell>{no}</TableCell>
      <TableCell>
        <div className='font-semibold'>{r.driver.driverName}</div>
        <div className='text-xs text-muted-foreground'>
          {r.units.map((u) => `${u.unitCode} · ${u.plateNumber}`).join(', ') ||
            r.driver.driverCode}
        </div>
      </TableCell>
      <TableCell>
        <Pill tone={statusTone[r.status]}>{driverStatusLabel[r.status]}</Pill>
        {r.needsRest && (
          <Warn level='danger'>
            <Bed className='size-3.5' /> Needs rest: {r.restDuty} in 24h
          </Warn>
        )}
      </TableCell>
      <TableCell>
        {r.task ? (
          <>
            <div className='font-semibold'>
              {format(parseISO(r.task.pickup.pickupAt), 'dd MMM')},{' '}
              {r.task.pickup.pickupAt.slice(11, 16)} -{' '}
              {r.task.pickup.finishAt.slice(11, 16)}
            </div>
            <div className='text-xs text-muted-foreground'>
              {r.taskState ? taskStateLabel[r.taskState] : ''}
              {r.openTasks > 1 ? ` (+${r.openTasks - 1} more)` : ''} ·{' '}
              {r.task.flights || '-'}
            </div>
          </>
        ) : (
          <span className='text-muted-foreground'>-</span>
        )}
      </TableCell>
      <TableCell>{shortDateTime(r.lastDeparted)}</TableCell>
      <TableCell>
        {shortDateTime(r.lastCheckout)}
        {r.pendingCheckout && (
          <Warn level='warning'>
            <TriangleAlert className='size-3.5' /> Not checked out since{' '}
            {r.checkoutOverdueSince}
          </Warn>
        )}
      </TableCell>
      <TableCell className='text-end'>
        {r.workingMinutes ? durationText(r.workingMinutes) : '-'}
      </TableCell>
      <TableCell className='text-end'>{r.pickups}</TableCell>
      <TableCell className='text-end'>
        {r.km ? r.km.toLocaleString('en-US') : '-'}
      </TableCell>
      <TableCell>
        {due <= 0 ? (
          <span className='text-muted-foreground'>-</span>
        ) : r.missing + r.draft === 0 ? (
          <Pill tone='success'>Complete</Pill>
        ) : (
          <Pill tone='danger'>Incomplete</Pill>
        )}
      </TableCell>
    </TableRow>
  )
}
