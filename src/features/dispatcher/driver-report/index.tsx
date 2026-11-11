import { useMemo, useState } from 'react'
import { format, parseISO } from 'date-fns'
import { Bed, Download, FileSpreadsheet, FileText } from 'lucide-react'
import { toast } from 'sonner'
import { useScrollAfterLoad } from '@/hooks/use-scroll-after-load'
import { useSimulatedLoading } from '@/hooks/use-simulated-loading'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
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
import {
  ErrorList,
  FormField,
  Pager,
  Pill,
  SearchInput,
} from '../components/shared'
import { clampPage } from '../components/utils'
import {
  buildControlRows,
  controlSheetCsv,
  downloadText,
  rangeTag,
  restDriverCsv,
} from '../data/report'
import { useDispatcherStore } from '../data/store'
import { printDailyReports } from './daily-report-print'

const PAGE_SIZE = 25

type ExportKind = 'driver' | 'rest' | 'daily'

const exportTitle: Record<ExportKind, string> = {
  driver: 'Export Driver',
  rest: 'Export Rest Driver',
  daily: 'Driver Daily Report',
}

/** DispatcherDriverReport.aspx — Transport Control Sheet + exports. */
export function DriverReport() {
  const { schedules, drivers, units, reports, settings } = useDispatcherStore()
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')
  const [page, setPage] = useState(0)
  const [exporting, setExporting] = useState<ExportKind | null>(null)
  const rangeError =
    start && end && end < start
      ? 'End Date must be on or after Start Date.'
      : ''

  const loading = useSimulatedLoading(`${start}|${end}`)
  const { ref: listRef, requestScroll } = useScrollAfterLoad(loading)

  const rows = useMemo(
    () =>
      rangeError ? [] : buildControlRows(schedules, drivers, units, start, end),
    [schedules, drivers, units, start, end, rangeError]
  )
  const current = clampPage(page, rows.length, PAGE_SIZE)
  const pageRows = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  const runExport = (
    kind: ExportKind,
    s: string,
    e: string,
    driverIds: string[] | null
  ) => {
    const chosen = driverIds
      ? drivers.filter((d) => driverIds.includes(d.id))
      : drivers
    if (kind === 'driver') {
      const data = buildControlRows(schedules, drivers, units, s, e).filter(
        (r) => !driverIds || (r.driverId && driverIds.includes(r.driverId))
      )
      if (!data.length) {
        toast.error('No transport schedule found in this date range.')
        return false
      }
      downloadText(`DriverReport_${rangeTag(s, e)}.csv`, controlSheetCsv(data))
    } else if (kind === 'rest') {
      const inRange = reports.filter(
        (r) => r.reportDate >= s && r.reportDate <= e
      )
      const list = driverIds
        ? chosen
        : chosen.filter((d) => inRange.some((r) => r.driverId === d.id))
      if (!list.length) {
        toast.error('No driver daily report in this date range.')
        return false
      }
      downloadText(
        `RestDriver_${rangeTag(s, e)}.csv`,
        restDriverCsv(reports, list, s, e, settings.maxDutyHours)
      )
    } else {
      const list = reports
        .filter(
          (r) =>
            r.reportDate >= s &&
            r.reportDate <= e &&
            (!driverIds || driverIds.includes(r.driverId))
        )
        .sort((a, b) => a.reportDate.localeCompare(b.reportDate))
      if (!list.length) {
        toast.error(
          driverIds
            ? 'Tidak ada laporan harian driver terpilih pada rentang tanggal ini.'
            : 'Tidak ada laporan harian driver pada rentang tanggal ini.'
        )
        return false
      }
      if (!printDailyReports(list, drivers, units, s, e)) {
        toast.error('Pop-up was blocked — allow pop-ups to print the report.')
        return false
      }
    }
    toast.success(`${exportTitle[kind]} ready.`)
    return true
  }

  return (
    <Page title='Dispatcher - Driver Report'>
      <Card className='gap-4 py-4'>
        <CardHeader className='flex flex-row flex-wrap items-center justify-between gap-2 px-4'>
          <CardTitle className='flex items-center gap-2'>
            <FileSpreadsheet className='size-5 text-primary' /> Transport
            Control Sheet
          </CardTitle>
        </CardHeader>
        <CardContent className='flex flex-col gap-4 px-4'>
          <div className='flex flex-wrap items-end gap-3'>
            <FormField label='Start Date' htmlFor='rp-start'>
              <Input
                id='rp-start'
                type='date'
                value={start}
                onChange={(e) => {
                  setStart(e.target.value)
                  setPage(0)
                  requestScroll()
                }}
              />
            </FormField>
            <FormField label='End Date' htmlFor='rp-end'>
              <Input
                id='rp-end'
                type='date'
                value={end}
                onChange={(e) => {
                  setEnd(e.target.value)
                  setPage(0)
                  requestScroll()
                }}
              />
            </FormField>
            <div className='flex flex-wrap gap-2'>
              <Button variant='info' onClick={() => setExporting('driver')}>
                <FileSpreadsheet /> Export Driver
              </Button>
              <Button variant='outline' onClick={() => setExporting('rest')}>
                <Bed /> Export Rest Driver
              </Button>
              <Button variant='outline' onClick={() => setExporting('daily')}>
                <FileText /> Driver Daily Report
              </Button>
            </div>
          </div>
          {rangeError && (
            <p className='text-sm text-destructive'>{rangeError}</p>
          )}

          <div ref={listRef} className='flex scroll-mt-20 flex-col gap-3'>
            {loading ? (
              <TableSkeleton rows={10} withToolbar={false} />
            ) : (
              <>
                <div className='overflow-hidden rounded-md border'>
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className='w-12'>No.</TableHead>
                        <TableHead>Date</TableHead>
                        <TableHead>Aircraft / Block</TableHead>
                        <TableHead>Route</TableHead>
                        <TableHead>Timing</TableHead>
                        <TableHead>Direction</TableHead>
                        <TableHead>Position</TableHead>
                        <TableHead>Crew</TableHead>
                        <TableHead>Driver / Transport</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pageRows.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={9}
                            className='h-20 text-center text-muted-foreground'
                          >
                            {start || end
                              ? 'No transport schedule found in this date range.'
                              : 'No transport schedule found.'}
                          </TableCell>
                        </TableRow>
                      )}
                      {pageRows.map((r, i) => (
                        <TableRow
                          key={`${r.date}-${r.block}-${r.route}-${r.position}-${i}`}
                          data-testid='report-row'
                        >
                          <TableCell>{current * PAGE_SIZE + i + 1}</TableCell>
                          <TableCell>
                            {format(parseISO(r.date), 'dd MMM yyyy')}
                          </TableCell>
                          <TableCell className='font-semibold'>
                            {r.block}
                          </TableCell>
                          <TableCell>{r.route}</TableCell>
                          <TableCell>{r.timing}</TableCell>
                          <TableCell>
                            <Pill
                              tone={
                                r.direction === 'PENJEMPUTAN'
                                  ? 'info'
                                  : 'success'
                              }
                            >
                              {r.direction}
                            </Pill>
                          </TableCell>
                          <TableCell>
                            <span className='font-semibold'>{r.position}</span>
                            {r.isExtra && (
                              <Pill tone='warning' className='ms-1'>
                                EXTRA
                              </Pill>
                            )}
                          </TableCell>
                          <TableCell>{r.crewName}</TableCell>
                          <TableCell>{r.driver || '-'}</TableCell>
                        </TableRow>
                      ))}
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

      {exporting && (
        <ExportDialog
          kind={exporting}
          initialStart={start}
          initialEnd={end}
          onClose={() => setExporting(null)}
          onExport={(s, e, ids) => {
            if (runExport(exporting, s, e, ids)) setExporting(null)
          }}
        />
      )}
    </Page>
  )
}

function ExportDialog({
  kind,
  initialStart,
  initialEnd,
  onClose,
  onExport,
}: {
  kind: ExportKind
  initialStart: string
  initialEnd: string
  onClose: () => void
  onExport: (start: string, end: string, driverIds: string[] | null) => void
}) {
  const drivers = useDispatcherStore((s) => s.drivers)
  const [start, setStart] = useState(initialStart)
  const [end, setEnd] = useState(initialEnd)
  const [mode, setMode] = useState<'all' | 'selected'>('all')
  const [selected, setSelected] = useState<string[]>([])
  const [query, setQuery] = useState('')
  const [errors, setErrors] = useState<string[]>([])
  const list = [...drivers]
    .sort(
      (a, b) =>
        Number(b.isActive) - Number(a.isActive) ||
        a.driverName.localeCompare(b.driverName)
    )
    .filter(
      (d) =>
        !query.trim() ||
        d.driverName.toLowerCase().includes(query.trim().toLowerCase())
    )

  const submit = () => {
    const errs: string[] = []
    if (!start || !end) errs.push('Start Date and End Date are required.')
    else if (end < start) errs.push('End Date must be on or after Start Date.')
    if (mode === 'selected' && !selected.length)
      errs.push('Select at least one driver, or choose All drivers.')
    setErrors(errs)
    if (!errs.length)
      onExport(start, end, mode === 'selected' ? selected : null)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader>
          <DialogTitle>{exportTitle[kind]}</DialogTitle>
          <DialogDescription>
            {kind === 'daily'
              ? 'Opens a printable daily report form per driver per day.'
              : 'Downloads a CSV file for the selected range.'}
          </DialogDescription>
        </DialogHeader>
        <div className='grid grid-cols-2 gap-3'>
          <FormField label='Start Date' htmlFor='ex-start' required>
            <Input
              id='ex-start'
              type='date'
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </FormField>
          <FormField label='End Date' htmlFor='ex-end' required>
            <Input
              id='ex-end'
              type='date'
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </FormField>
        </div>
        <RadioGroup
          value={mode}
          onValueChange={(v) => setMode(v as 'all' | 'selected')}
          className='gap-2'
        >
          <label className='flex items-center gap-2 text-sm'>
            <RadioGroupItem value='all' /> All drivers in the date range
          </label>
          <label className='flex items-center gap-2 text-sm'>
            <RadioGroupItem value='selected' /> Specific drivers
          </label>
        </RadioGroup>
        {mode === 'selected' && (
          <div className='grid gap-2'>
            <SearchInput
              value={query}
              onChange={setQuery}
              placeholder='Search driver...'
            />
            <div className='max-h-48 overflow-y-auto rounded-md border p-2'>
              {list.map((d) => (
                <label
                  key={d.id}
                  className='flex items-center gap-2 py-1 text-sm'
                >
                  <Checkbox
                    checked={selected.includes(d.id)}
                    onCheckedChange={(v) =>
                      setSelected((s) =>
                        v === true ? [...s, d.id] : s.filter((x) => x !== d.id)
                      )
                    }
                  />
                  <span
                    className={
                      d.isActive
                        ? undefined
                        : 'text-muted-foreground line-through'
                    }
                  >
                    {d.driverName}
                  </span>
                </label>
              ))}
            </div>
            <span className='text-xs text-muted-foreground'>
              {selected.length} selected
            </span>
          </div>
        )}
        <ErrorList errors={errors} />
        <DialogFooter>
          <Button variant='outline' onClick={onClose}>
            Cancel
          </Button>
          <Button variant='info' onClick={submit}>
            <Download /> Download
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
